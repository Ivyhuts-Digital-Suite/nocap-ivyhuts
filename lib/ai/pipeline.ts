import "server-only";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import type { Article, Claim, FactStatus } from "@/lib/types";
import type { Db } from "@/lib/db/client";
import { claims as claimsTbl, drafts, settings, sources as sourcesTbl, stories } from "@/lib/db/schema";
import { aiConfig, aiEnabled, type AiConfig } from "@/lib/ai/config";
import { anthropicClient, callResearch, callWriter, extractJson, toAiError, AiError } from "@/lib/ai/client";
import { assertNoGuardianText, toModelInput } from "@/lib/ai/guard";
import { postPackage, researchNotes, type PostPackage, type ResearchNotes } from "@/lib/ai/schemas";
import { RESEARCH_SYSTEM, researchUser } from "@/lib/ai/prompts/research";
import { WRITER_SYSTEM, writerUser } from "@/lib/ai/prompts/writer";
import { addUsage, getUsage, limitReason } from "@/lib/ai/usage";
import { rank } from "@/lib/news/rank";
import { passes, scoreNotes, type Scored } from "@/lib/verify/score";
import { selectStories } from "@/lib/verify/select";
import { APPROVED_MESSAGE, claimsAllowed, type ClaimFlags } from "@/lib/verify/claims-guard";
import { lintCaption, type LintIssue } from "@/lib/verify/lint";
import { composeCaption } from "@/lib/post/caption";

export interface Analysis { notes: ResearchNotes; scored: Scored; pass: boolean; exception: boolean; why: string }
export interface DraftResult { storyId: string; pkg: PostPackage; caption: string; lint: LintIssue[] }
export interface PipelineResult { articles: Article[]; analyses: Map<string, Analysis>; drafts: DraftResult[]; notes: string[]; skipped: { title: string; reason: string }[] }

export async function loadClaimFlags(db: Db): Promise<ClaimFlags> {
  const r = (await db.select().from(settings).where(eq(settings.key, "company_claims")).limit(1))[0];
  try { return r ? (JSON.parse(r.valueJson) as ClaimFlags) : {}; } catch { return {}; }
}

const statusOf = (n: ResearchNotes): FactStatus => {
  if (!n.usable || n.facts.length === 0) return "unverified";
  const verified = n.facts.filter((f) => f.status !== "unverified").length;
  return verified === n.facts.length && n.sources.some((s) => s.tier === 1) ? "verified" : "partly-verified";
};

/** Verify, score, select and write. Each stage is reported so a failed run shows where it stopped. */
export async function analyse(db: Db, articles: Article[], o: { today: string; now?: Date; onStage?: (s: string) => Promise<void>; cfg?: AiConfig }): Promise<PipelineResult> {
  const cfg = o.cfg ?? aiConfig(); const now = o.now ?? new Date();
  const res: PipelineResult = { articles, analyses: new Map(), drafts: [], notes: [], skipped: [] };
  const client = aiEnabled(cfg) ? anthropicClient(cfg) : null;
  if (!client) { res.notes.push("AI analysis is off: no ANTHROPIC_API_KEY. Guardian news is shown as is, and each story offers an empty caption template."); return res; }

  const short = rank(articles, now).slice(0, cfg.shortlist);
  await o.onStage?.("verify");
  for (const a of short) {
    const input = toModelInput(a, cfg.guardianAiProcessing);
    const prompt = researchUser(input, o.today);
    try {
      if (!cfg.guardianAiProcessing) assertNoGuardianText(RESEARCH_SYSTEM + prompt, [a]);
      const why = limitReason(await getUsage(db, o.today), cfg);
      if (why) { res.notes.push(`${why} Remaining stories were not analysed.`); break; }
      const r = await callResearch(client, cfg, RESEARCH_SYSTEM, prompt);
      await addUsage(db, o.today, cfg, r);
      const notes = researchNotes.parse(extractJson(r.text));
      const scored = scoreNotes(notes, a.publishedAt, now);
      const p = notes.usable ? passes(scored, cfg.threshold) : { pass: false, exception: false, why: notes.unusableReason || "No usable source found." };
      res.analyses.set(a.id, { notes, scored, pass: p.pass, exception: p.exception, why: p.why });
      if (!p.pass) res.skipped.push({ title: a.title, reason: p.why });
    } catch (e) {
      const err = e instanceof AiError ? e : toAiError(e);
      res.skipped.push({ title: a.title, reason: `Could not verify: ${err.message}` });
      if (err.kind === "auth" || err.kind === "limit") { res.notes.push(err.message); break; }
    }
  }

  // The SOP score replaces the editorial weight in ranking.
  res.articles = articles.map((a) => {
    const an = res.analyses.get(a.id); if (!an) return a;
    const cl: Claim[] = an.notes.facts.map((f) => ({ text: f.text, status: f.status, sourceUrl: f.sourceUrl || undefined }));
    return { ...a, score: an.scored.breakdown, claims: cl, factStatus: statusOf(an.notes), corroborating: Math.max(a.corroborating, an.notes.sources.length) };
  });

  await o.onStage?.("select");
  const passing = [...res.analyses].filter(([, v]) => v.pass).map(([id, v]) => { const a = res.articles.find((x) => x.id === id)!; return { id, market: a.market, total: v.scored.breakdown.total, publishedAt: a.publishedAt, exception: v.exception }; });
  const chosen = selectStories(passing, cfg.maxSelected);
  if (chosen.length < cfg.maxSelected) res.notes.push(`${chosen.length} of up to ${cfg.maxSelected} stories met the threshold of ${cfg.threshold}/10. Nothing below it was added.`);

  await o.onStage?.("write");
  const flags = await loadClaimFlags(db);
  for (const c of chosen) {
    const a = res.articles.find((x) => x.id === c.id)!; const an = res.analyses.get(c.id)!;
    const allow = claimsAllowed(flags, a.market);
    try {
      const why = limitReason(await getUsage(db, o.today), cfg);
      if (why) { res.notes.push(`${why} Some drafts were not written.`); break; }
      // Saved verified notes only: no Guardian text, no raw research transcript.
      const user = writerUser({ today: o.today, market: a.market, pillar: a.pillar, allowCompanyClaim: allow, approvedMessage: APPROVED_MESSAGE, notes: { sources: an.notes.sources, facts: an.notes.facts, conflicts: an.notes.conflicts } });
      const r = await callWriter(client, cfg, WRITER_SYSTEM, user, postPackage);
      await addUsage(db, o.today, cfg, r);
      const pkg = postPackage.parse(extractJson(r.text));
      const caption = composeCaption(pkg, allow);
      const lint = lintCaption({ caption, sourceUrl: pkg.sourceLine.url, sourceDate: pkg.sourceLine.date, claims: an.notes.facts, sourceTexts: an.notes.facts.map((f) => f.evidence), companyClaimsAllowed: allow });
      res.drafts.push({ storyId: c.id, pkg, caption, lint });
    } catch (e) { res.skipped.push({ title: a.title, reason: `Draft not written: ${toAiError(e).message}` }); }
  }
  return res;
}

/** Stories must already be stored (foreign keys). Writes sources, claims and drafts for this run. */
export async function persistAnalysis(db: Db, r: PipelineResult): Promise<void> {
  for (const [id, an] of r.analyses) {
    await db.update(stories).set({ scoreJson: JSON.stringify(an.scored.breakdown), factStatus: statusOf(an.notes) }).where(eq(stories.id, id));
    await db.delete(sourcesTbl).where(eq(sourcesTbl.storyId, id)); await db.delete(claimsTbl).where(eq(claimsTbl.storyId, id));
    for (const s of an.notes.sources) await db.insert(sourcesTbl).values({ storyId: id, publisher: s.publisher, title: s.title, url: s.url, publishedAt: s.publishedAt || null, eventDate: s.eventDate || null, tier: s.tier, confirms: s.confirms });
    for (const f of an.notes.facts) await db.insert(claimsTbl).values({ storyId: id, text: f.text, url: f.sourceUrl || null, evidence: f.evidence, status: f.status });
  }
  for (const d of r.drafts) {
    const a = r.articles.find((x) => x.id === d.storyId)!;
    await db.insert(drafts).values({
      id: crypto.randomUUID(), storyId: d.storyId, workingTitle: d.pkg.workingTitle, pillar: a.pillar, market: a.market, audience: d.pkg.audience, objective: d.pkg.objective, format: d.pkg.format,
      sourcePublisher: d.pkg.sourceLine.publisher, sourceUrl: d.pkg.sourceLine.url, sourcePublishedAt: d.pkg.sourceLine.date,
      verificationNotes: JSON.stringify({ notes: d.pkg.verificationNotes, lint: d.lint }), keyFacts: JSON.stringify(d.pkg.keyFacts), caveats: JSON.stringify(d.pkg.caveats),
      caption: d.caption, hashtags: JSON.stringify(d.pkg.hashtags), creativeDirection: d.pkg.creativeDirection, altText: d.pkg.altText, cta: d.pkg.cta,
      status: "draft", scoreJson: JSON.stringify(r.analyses.get(d.storyId)?.scored.breakdown),
    });
  }
}

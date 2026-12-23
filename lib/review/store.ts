import "server-only";
import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { auditLog, claims as claimsTbl, draftRevisions, drafts, reviews, stories } from "@/lib/db/schema";
import { lintCaption, type LintIssue } from "@/lib/verify/lint";
import { claimsAllowed } from "@/lib/verify/claims-guard";
import { loadClaimFlags } from "@/lib/ai/pipeline";
import { emptyCaptionTemplate } from "@/lib/post/caption";
import { contentHash, editEffect, transition, type Action, type DraftStatus } from "@/lib/review/workflow";
import type { Market } from "@/lib/types";
import type { Role } from "@/lib/db/schema";

type Draft = typeof drafts.$inferSelect;
const now = () => new Date().toISOString();

export async function relint(db: Db, d: Draft): Promise<LintIssue[]> {
  const cl = d.storyId ? await db.select().from(claimsTbl).where(eq(claimsTbl.storyId, d.storyId)) : [];
  const flags = await loadClaimFlags(db);
  return lintCaption({
    caption: d.caption, sourceUrl: d.sourceUrl ?? undefined, sourceDate: d.sourcePublishedAt ?? undefined,
    claims: cl.map((c) => ({ text: c.text, status: (["actual", "forecast", "under-construction"].includes(c.status) ? c.status : "unverified") as "actual" }) ),
    sourceTexts: cl.map((c) => c.evidence ?? "").filter(Boolean), companyClaimsAllowed: claimsAllowed(flags, (d.market ?? "GLOBAL") as Market),
  });
}

const packNotes = (prev: string | null, lint: LintIssue[]) => { let n = ""; try { n = JSON.parse(prev ?? "{}").notes ?? ""; } catch { /* keep empty */ } return JSON.stringify({ notes: n, lint }); };
export const lintOf = (d: Draft): LintIssue[] => { try { return JSON.parse(d.verificationNotes ?? "{}").lint ?? []; } catch { return []; } };

export const listDrafts = (db: Db) => db.select().from(drafts).orderBy(desc(drafts.updatedAt));
export async function getDraft(db: Db, id: string) {
  const d = (await db.select().from(drafts).where(eq(drafts.id, id)).limit(1))[0]; if (!d) return null;
  return { draft: d, revisions: await db.select().from(draftRevisions).where(eq(draftRevisions.draftId, id)).orderBy(desc(draftRevisions.id)), reviews: await db.select().from(reviews).where(eq(reviews.draftId, id)).orderBy(desc(reviews.id)) };
}

/** Blank draft from a stored story: the empty caption template. No analysis, no drafted words. */
export async function createBlankDraft(db: Db, storyId: string, userId: string) {
  const s = (await db.select().from(stories).where(eq(stories.id, storyId)).limit(1))[0]; if (!s) return null;
  const id = crypto.randomUUID();
  await db.insert(drafts).values({ id, storyId, workingTitle: s.title, pillar: s.pillar, market: s.market, sourcePublisher: s.source, sourceUrl: s.url, sourcePublishedAt: s.publishedAt.slice(0, 10),
    caption: emptyCaptionTemplate(s.title, s.url ?? undefined, s.source, s.publishedAt.slice(0, 10)), writerId: userId, status: "draft" });
  const d = (await db.select().from(drafts).where(eq(drafts.id, id)))[0];
  await db.update(drafts).set({ verificationNotes: packNotes(null, await relint(db, d)) }).where(eq(drafts.id, id));
  return id;
}

export interface EditFields { caption?: string; workingTitle?: string; creativeDirection?: string; altText?: string; cta?: string; creativeFile?: string; plannedDate?: string }
export async function editDraft(db: Db, id: string, f: EditFields, actor: { id: string }, note?: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const d = (await db.select().from(drafts).where(eq(drafts.id, id)).limit(1))[0]; if (!d) return { ok: false, error: "Draft not found." };
  const eff = editEffect(d.status as DraftStatus); if (!eff.allowed) return { ok: false, error: `A ${d.status} draft is locked.` };
  const next = { ...d, ...Object.fromEntries(Object.entries(f).filter(([, v]) => typeof v === "string")) } as Draft;
  if (next.caption !== d.caption) await db.insert(draftRevisions).values({ draftId: id, caption: d.caption, editorId: actor.id, note: note ?? null });
  const lint = await relint(db, next);
  await db.update(drafts).set({ ...f, verificationNotes: packNotes(d.verificationNotes, lint), updatedAt: now(), ...(eff.clearApproval ? { status: eff.to, approvedHash: null } : {}), writerId: d.writerId ?? actor.id }).where(eq(drafts.id, id));
  if (eff.clearApproval) await db.insert(auditLog).values({ userId: actor.id, action: "approval_withdrawn", detail: id });
  return { ok: true };
}

export async function act(db: Db, id: string, action: Action, actor: { id: string; role: Role; extra?: string[] }, o: { checklist?: Record<string, boolean>; comment?: string; liveUrl?: string }) {
  const d = (await db.select().from(drafts).where(eq(drafts.id, id)).limit(1))[0]; if (!d) return { ok: false as const, error: "Draft not found." };
  const lint = await relint(db, d);
  const r = transition({ action, actor, draft: { ...d, status: d.status as DraftStatus }, checklist: o.checklist, comment: o.comment, liveUrl: o.liveUrl, lintErrors: lint.filter((x) => x.severity === "error").length });
  if (!r.ok) return r;
  await db.update(drafts).set({
    status: r.to, updatedAt: now(), verificationNotes: packNotes(d.verificationNotes, lint),
    ...(action === "approve" ? { approvedHash: r.hash, approverId: actor.id } : {}),
    ...(action === "publish" ? { liveUrl: o.liveUrl, actualDate: now().slice(0, 10) } : {}),
    ...(action === "reopen" ? { approvedHash: null } : {}),
    ...(action === "reject" || action === "hold" || action === "request_changes" ? { correctionsOrReason: o.comment } : {}),
    ...(action === "submit" ? { reviewerId: null } : { reviewerId: actor.id }),
  }).where(eq(drafts.id, id));
  await db.insert(reviews).values({ draftId: id, reviewerId: actor.id, decision: action, checklistJson: JSON.stringify(o.checklist ?? {}), comment: o.comment ?? null });
  await db.insert(auditLog).values({ userId: actor.id, action: `draft_${action}`, detail: `${id} -> ${r.to}` });
  return { ok: true as const, status: r.to };
}

export async function addComment(db: Db, id: string, userId: string, comment: string) {
  await db.insert(reviews).values({ draftId: id, reviewerId: userId, decision: "comment", comment });
}
export { contentHash };

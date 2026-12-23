import "server-only";
import { and, eq, gte, lt } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { drafts, editions, metrics, settings, stories } from "@/lib/db/schema";
import { getUsage } from "@/lib/ai/usage";

/** Monday (UTC date) of the week containing `d`. */
export function weekStart(d: string | Date): string {
  const t = typeof d === "string" ? new Date(`${d}T00:00:00Z`) : new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const back = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - back); return t.toISOString().slice(0, 10);
}
export const addDays = (ymd: string, n: number) => { const t = new Date(`${ymd}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };

export interface WeeklyReport {
  weekStart: string; weekEnd: string; generatedAt: string;
  editions: number; storiesScanned: number; rejectedByFilter: number; avgScore: number | null; scored: number;
  drafts: { created: number; byStatus: Record<string, number> };
  published: { id: string; title: string; market: string; pillar: string; liveUrl: string; date: string }[];
  byMarket: Record<string, number>; byPillar: Record<string, number>;
  engagement: { posts: number; impressions: number; reactions: number; comments: number; reposts: number; linkClicks: number; enquiries: number };
  ai: { calls: number; searches: number; costUsd: number };
  notes: string[];
}

const n = (v: number | null | undefined) => v ?? 0;
const inc = (o: Record<string, number>, k: string | null) => { const key = k || "n/a"; o[key] = (o[key] ?? 0) + 1; };

export async function weeklyReport(db: Db, anyDayInWeek: string, now = new Date()): Promise<WeeklyReport> {
  const start = weekStart(anyDayInWeek); const end = addDays(start, 6); const next = addDays(start, 7);
  const eds = await db.select().from(editions).where(and(gte(editions.date, start), lt(editions.date, next)));
  let rejected = 0; for (const e of eds) { try { rejected += (JSON.parse(e.rejectedJson) as unknown[]).length; } catch { /* ignore */ } }
  const st = await db.select().from(stories).where(and(gte(stories.publishedAt, start), lt(stories.publishedAt, next)));
  const scores = st.map((s) => { try { return s.scoreJson ? (JSON.parse(s.scoreJson) as { total: number }).total : null; } catch { return null; } }).filter((x): x is number => typeof x === "number");
  const ds = await db.select().from(drafts);
  const created = ds.filter((d) => d.createdAt >= start && d.createdAt < next);
  const byStatus: Record<string, number> = {}; for (const d of created) inc(byStatus, d.status);
  const pub = ds.filter((d) => d.status === "published" && d.actualDate && d.actualDate >= start && d.actualDate <= end);
  const byMarket: Record<string, number> = {}; const byPillar: Record<string, number> = {}; for (const d of pub) { inc(byMarket, d.market); inc(byPillar, d.pillar); }
  const eng = { posts: 0, impressions: 0, reactions: 0, comments: 0, reposts: 0, linkClicks: 0, enquiries: 0 };
  for (const d of pub) {
    const rows = (await db.select().from(metrics).where(eq(metrics.draftId, d.id))).sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
    const m = rows[0]; if (!m) continue; // latest reading only: readings are cumulative
    eng.posts++; eng.impressions += n(m.impressions); eng.reactions += n(m.reactions); eng.comments += n(m.comments); eng.reposts += n(m.reposts); eng.linkClicks += n(m.linkClicks); eng.enquiries += n(m.enquiries);
  }
  const ai = { calls: 0, searches: 0, costUsd: 0 };
  for (let i = 0; i < 7; i++) { const u = await getUsage(db, addDays(start, i)); ai.calls += u.calls; ai.searches += u.searches; ai.costUsd = +(ai.costUsd + u.costUsd).toFixed(4); }
  const notes: string[] = [];
  if (eds.length === 0) notes.push("No stored editions this week.");
  if (pub.length > 0 && eng.posts < pub.length) notes.push(`${pub.length - eng.posts} published post(s) have no engagement figures yet. Enter them from LinkedIn on the tracker.`);
  if (scores.length === 0 && st.length > 0) notes.push("Stories were stored but none were scored (no Anthropic key, or analysis did not run).");
  return {
    weekStart: start, weekEnd: end, generatedAt: now.toISOString(), editions: eds.length, storiesScanned: st.length, rejectedByFilter: rejected,
    avgScore: scores.length ? +(scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : null, scored: scores.length,
    drafts: { created: created.length, byStatus },
    published: pub.map((d) => ({ id: d.id, title: d.workingTitle, market: d.market ?? "", pillar: d.pillar ?? "", liveUrl: d.liveUrl ?? "", date: d.actualDate ?? "" })),
    byMarket, byPillar, engagement: eng, ai, notes,
  };
}

export function reportMarkdown(r: WeeklyReport): string {
  const list = (o: Record<string, number>) => Object.entries(o).map(([k, v]) => `${k} ${v}`).join(", ") || "none";
  return [
    `# IVY HUTS weekly report: ${r.weekStart} to ${r.weekEnd}`, "",
    `- Editions stored: ${r.editions}; stories stored: ${r.storiesScanned}; removed by relevance filter: ${r.rejectedByFilter}`,
    `- Average SOP score: ${r.avgScore ?? "n/a"} (${r.scored} scored)`,
    `- Drafts created: ${r.drafts.created} (${list(r.drafts.byStatus)})`,
    `- Posts published: ${r.published.length} (markets: ${list(r.byMarket)}; pillars: ${list(r.byPillar)})`,
    `- Engagement on those posts (latest reading): ${r.engagement.impressions} impressions, ${r.engagement.reactions} reactions, ${r.engagement.comments} comments, ${r.engagement.reposts} reposts, ${r.engagement.linkClicks} link clicks, ${r.engagement.enquiries} enquiries (${r.engagement.posts} post(s) with figures)`,
    `- AI use: ${r.ai.calls} calls, ${r.ai.searches} searches, about $${r.ai.costUsd} (estimate)`, "",
    ...(r.published.length ? ["## Published", ...r.published.map((p) => `- ${p.date} ${p.market} ${p.title}${p.liveUrl ? ` — ${p.liveUrl}` : ""}`), ""] : []),
    ...(r.notes.length ? ["## Notes", ...r.notes.map((x) => `- ${x}`), ""] : []),
    `Generated ${r.generatedAt}. Figures are what was entered in this app; nothing is pulled from LinkedIn.`,
  ].join("\n");
}

const snapKey = (start: string) => `weekly_report:${start}`;
export async function saveSnapshot(db: Db, r: WeeklyReport) {
  const v = JSON.stringify(r); await db.insert(settings).values({ key: snapKey(r.weekStart), valueJson: v }).onConflictDoUpdate({ target: settings.key, set: { valueJson: v } });
}
export async function loadSnapshot(db: Db, start: string): Promise<WeeklyReport | null> {
  const r = (await db.select().from(settings).where(eq(settings.key, snapKey(start))).limit(1))[0];
  try { return r ? (JSON.parse(r.valueJson) as WeeklyReport) : null; } catch { return null; }
}

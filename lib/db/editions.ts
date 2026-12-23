import "server-only";
import { and, desc, eq, inArray, like, lt, or, sql } from "drizzle-orm";
import type { Db } from "./client";
import { editionStories, editions, stories, storyContent } from "./schema";
import type { Article, ArticleImage, Block, Edition } from "@/lib/types";
import { buildEdition } from "@/lib/edition/build";
import { stripExpired } from "@/lib/news/expiry";

type Meta = Pick<Article, "author" | "readingTime" | "corroborating" | "tags" | "related" | "claims" | "attribution" | "updatedAt" | "contentExpiresAt">;

const json = <T,>(s: string | null | undefined, d: T): T => { try { return s ? (JSON.parse(s) as T) : d; } catch { return d; } };

/** Saves an edition. Demo editions are never stored, so the archive only holds real news. */
export async function persistEdition(db: Db, e: Edition, runId?: string): Promise<void> {
  if (e.demo) return;
  const arts = Object.values(e.articles);
  const rank = new Map<string, number>(); arts.forEach((a, i) => rank.set(a.id, i));
  await db.transaction(async (tx) => {
    for (const a of arts) {
      const meta: Meta = { author: a.author, readingTime: a.readingTime, corroborating: a.corroborating, tags: a.tags, related: a.related, claims: a.claims, attribution: a.attribution, updatedAt: a.updatedAt, contentExpiresAt: a.contentExpiresAt };
      const row = { id: a.id, title: a.title, url: a.sourceUrl ?? null, source: a.source, publishedAt: a.publishedAt, pillar: a.pillar, market: a.market, kind: a.kind, summary: a.summary, weight: a.weight, scoreJson: a.score ? JSON.stringify(a.score) : null, factStatus: a.factStatus, metaJson: JSON.stringify(meta) };
      await tx.insert(stories).values(row).onConflictDoUpdate({ target: stories.id, set: { title: row.title, summary: row.summary, weight: row.weight, metaJson: row.metaJson, scoreJson: row.scoreJson, kind: row.kind } });
      if (a.contentExpiresAt && (a.blocks.length || a.dek || a.image)) {
        const c = { storyId: a.id, dek: a.dek, blocksJson: JSON.stringify(a.blocks), imageJson: a.image ? JSON.stringify(a.image) : null, expiresAt: a.contentExpiresAt };
        await tx.insert(storyContent).values(c).onConflictDoUpdate({ target: storyContent.storyId, set: c });
      }
    }
    await tx.insert(editions).values({ date: e.date, variant: e.variant, timezone: e.timezone, demo: false, notesJson: JSON.stringify(e.notes), rejectedJson: JSON.stringify(e.rejected), runId: runId ?? null })
      .onConflictDoUpdate({ target: editions.date, set: { variant: e.variant, notesJson: JSON.stringify(e.notes), rejectedJson: JSON.stringify(e.rejected), runId: runId ?? null } });
    await tx.delete(editionStories).where(eq(editionStories.editionDate, e.date));
    if (arts.length) await tx.insert(editionStories).values(arts.map((a) => ({ editionDate: e.date, storyId: a.id, rank: rank.get(a.id)! })));
  });
}

/** Rebuilds an archived edition. Expired Guardian text and images are gone; our summaries and links remain. */
export async function loadStoredEdition(db: Db, date: string, now = new Date()): Promise<Edition | null> {
  const ed = (await db.select().from(editions).where(eq(editions.date, date)).limit(1))[0];
  if (!ed) return null;
  const rows = await db.select({ s: stories, c: storyContent, rank: editionStories.rank }).from(editionStories)
    .innerJoin(stories, eq(stories.id, editionStories.storyId)).leftJoin(storyContent, eq(storyContent.storyId, stories.id))
    .where(eq(editionStories.editionDate, date)).orderBy(editionStories.rank);
  const arts: Article[] = rows.map(({ s, c }) => {
    const m = json<Partial<Meta>>(s.metaJson, {});
    const a: Article = {
      id: s.id, title: s.title, dek: c?.dek ?? "", summary: s.summary, blocks: json<Block[]>(c?.blocksJson, []), author: m.author, source: s.source, sourceUrl: s.url ?? undefined,
      pillar: s.pillar as Article["pillar"], market: s.market as Article["market"], publishedAt: s.publishedAt, updatedAt: m.updatedAt,
      image: c?.imageJson ? json<ArticleImage | undefined>(c.imageJson, undefined) : undefined, readingTime: m.readingTime ?? 3, weight: s.weight,
      corroborating: m.corroborating ?? 0, score: json(s.scoreJson, undefined), claims: m.claims ?? [], factStatus: s.factStatus as Article["factStatus"], tags: m.tags ?? [], related: m.related ?? [],
      kind: s.kind as Article["kind"], contentExpiresAt: c?.expiresAt ?? m.contentExpiresAt, attribution: m.attribution,
    };
    return stripExpired(c ? a : { ...a, contentExpiresAt: m.contentExpiresAt ?? new Date(0).toISOString() }, now);
  });
  // A stable clock keeps the archived layout and ranking the same on every visit.
  const built = buildEdition({ date, articles: arts, now: new Date(`${date}T12:00:00Z`), demo: false, timezone: ed.timezone, rejected: json(ed.rejectedJson, []), notes: json(ed.notesJson, []) });
  return { ...built, notes: [...built.notes, ...(arts.some((a) => a.blocks.length === 0) ? ["Archive: Guardian text and images expire after the licence period. Summaries and links to the original remain."] : [])] };
}

export async function listEditions(db: Db, limit = 90) {
  const eds = await db.select().from(editions).orderBy(desc(editions.date)).limit(limit);
  if (!eds.length) return [];
  const counts = await db.select({ d: editionStories.editionDate, n: sql<number>`count(*)` }).from(editionStories).where(inArray(editionStories.editionDate, eds.map((e) => e.date))).groupBy(editionStories.editionDate);
  const m = new Map(counts.map((c) => [c.d, Number(c.n)]));
  return eds.map((e) => ({ date: e.date, stories: m.get(e.date) ?? 0 }));
}

/** Titles used in earlier editions, so stories are not repeated. */
export async function priorTitles(db: Db, beforeDate: string, days = 7): Promise<string[]> {
  const rows = await db.select({ t: stories.title }).from(editionStories).innerJoin(stories, eq(stories.id, editionStories.storyId))
    .where(and(lt(editionStories.editionDate, beforeDate), sql`${editionStories.editionDate} >= date(${beforeDate}, ${`-${days} day`})`));
  return rows.map((r) => r.t);
}

const esc = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
export async function searchArchive(db: Db, q: string, limit = 20) {
  const pat = `%${esc(q.trim().toLowerCase())}%`;
  const rows = await db.select({ id: stories.id, title: stories.title, url: stories.url, source: stories.source, date: editionStories.editionDate }).from(stories)
    .innerJoin(editionStories, eq(editionStories.storyId, stories.id))
    .where(or(sql`lower(${stories.title}) like ${pat} escape '\\'`, sql`lower(${stories.summary}) like ${pat} escape '\\'`, sql`lower(${stories.metaJson}) like ${pat} escape '\\'`))
    .orderBy(desc(editionStories.editionDate)).limit(limit);
  void like;
  return rows;
}

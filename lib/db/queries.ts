import "server-only";
import { eq } from "drizzle-orm";
import type { Db } from "./client";
import { queries } from "./schema";
import { allQueries, type PlannedQuery } from "@/lib/news/guardian/queries";
import type { Market, Pillar } from "@/lib/types";

/** Seeds the query plan from code once, then the database is the source of truth (editable in Settings). */
export async function loadQueries(db: Db): Promise<PlannedQuery[]> {
  let rows = await db.select().from(queries);
  if (!rows.length) {
    await db.insert(queries).values(allQueries().map((p) => ({ id: p.id, label: p.label, pillar: p.pillar ?? null, market: p.market ?? null, q: p.q, sectionsJson: JSON.stringify(p.sections) })));
    rows = await db.select().from(queries);
  }
  return rows.filter((r) => r.enabled).map((r) => ({ id: r.id, label: r.label, pillar: (r.pillar ?? undefined) as Pillar | undefined, market: (r.market ?? undefined) as Market | undefined, q: r.q, sections: JSON.parse(r.sectionsJson) as string[] }));
}
export async function listQueryRows(db: Db) { await loadQueries(db); return db.select().from(queries); }
export async function updateQuery(db: Db, id: string, patch: { q?: string; sections?: string[]; enabled?: boolean }) {
  await db.update(queries).set({ ...(patch.q !== undefined ? { q: patch.q } : {}), ...(patch.sections ? { sectionsJson: JSON.stringify(patch.sections) } : {}), ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}), updatedAt: new Date().toISOString() }).where(eq(queries.id, id));
}

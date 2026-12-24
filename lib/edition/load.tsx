import "server-only";
import type { Edition } from "@/lib/types";
import { getDb } from "@/lib/db/client";
import { listEditions, loadStoredEdition } from "@/lib/db/editions";
import { cleanupExpired } from "@/lib/db/cleanup";
import { DemoProvider } from "@/lib/news/demo";
import { isDemoMode, editionTz, todayDate } from "./today";

export type Loaded = { edition: Edition } | { unprinted: string } | { error: string };

/** Serves stored editions. Page views never trigger a Guardian fetch: that is the job of "Print today's edition" and the cron run. */
export async function loadEdition(date?: string): Promise<Loaded> {
  try {
    const db = await getDb();
    await cleanupExpired(db);
    const d = date ?? todayDate();
    const stored = await loadStoredEdition(db, d);
    if (stored && !date && Object.keys(stored.articles).length === 0) {
      // Nothing new today (every story was already printed). Show the latest edition that has stories instead of a blank front page.
      const last = (await listEditions(db, 14)).find((e) => e.date < d && e.stories > 0);
      const prev = last ? await loadStoredEdition(db, last.date) : null;
      if (prev) return { edition: { ...prev, notes: [`No new stories qualified today, so this is the latest edition with stories (${last!.date}).`, ...prev.notes] } };
    }
    if (stored) return { edition: stored };
    if (isDemoMode() && d === todayDate()) return { edition: await new DemoProvider(new Date(), editionTz()).getEdition(d) };
    return { unprinted: d };
  } catch (e) { return { error: e instanceof Error ? e.message : "The press stopped." }; }
}

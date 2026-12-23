import "server-only";
import type { Edition } from "@/lib/types";
import { getDb } from "@/lib/db/client";
import { loadStoredEdition } from "@/lib/db/editions";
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
    if (stored) return { edition: stored };
    if (isDemoMode() && d === todayDate()) return { edition: await new DemoProvider(new Date(), editionTz()).getEdition(d) };
    return { unprinted: d };
  } catch (e) { return { error: e instanceof Error ? e.message : "The press stopped." }; }
}

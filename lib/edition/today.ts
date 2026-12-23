import "server-only";
import type { Edition } from "@/lib/types";
import type { Db } from "@/lib/db/client";
import { DemoProvider } from "@/lib/news/demo";
import { GuardianProvider } from "@/lib/news/guardian/provider";
import { guardianClient } from "@/lib/news/guardian/client";
import { editionDate } from "@/lib/utils/dates";
import { loadQueries } from "@/lib/db/queries";
import { persistEdition, priorTitles } from "@/lib/db/editions";
import { cleanupExpired } from "@/lib/db/cleanup";
import { buildEdition } from "@/lib/edition/build";
import { analyse, persistAnalysis } from "@/lib/ai/pipeline";

export const isDemoMode = () => !process.env.GUARDIAN_API_KEY;
export const editionTz = () => process.env.EDITION_TIMEZONE || "Asia/Singapore";
export const todayDate = () => editionDate(new Date(), editionTz());

/**
 * Builds and stores today's edition.
 * No Guardian key: a clearly labelled demo edition that is never stored.
 * Key present: live Guardian edition. A failed fetch throws; real news is never silently replaced by demo stories.
 */
export async function printEdition(db: Db, runId?: string, onStage?: (s: string) => Promise<void>): Promise<Edition> {
  const tz = editionTz(); const today = todayDate();
  const client = guardianClient();
  if (!client) return new DemoProvider(new Date(), tz).getEdition(today);
  client.clearCache();
  await onStage?.("fetch");
  const plan = await loadQueries(db);
  const prior = await priorTitles(db, today);
  const e = await new GuardianProvider(client, {
    tz, plan, priorTitles: prior, ttlHours: Number(process.env.GUARDIAN_CONTENT_TTL_HOURS) || 24, showImages: process.env.GUARDIAN_SHOW_IMAGES === "true",
  }).getEdition(today);
  const ai = await analyse(db, Object.values(e.articles), { today, onStage });
  const final = ai.analyses.size
    ? buildEdition({ date: e.date, articles: ai.articles, demo: false, timezone: tz, priorTitles: prior, rejected: [...e.rejected, ...ai.skipped], notes: [...e.notes, ...ai.notes] })
    : { ...e, notes: [...e.notes, ...ai.notes] };
  await onStage?.("save");
  await persistEdition(db, final, runId);
  await persistAnalysis(db, ai);
  await onStage?.("cleanup");
  await cleanupExpired(db);
  return final;
}

/** Persistent warning while the key type is `developer` (reported to be non-commercial; confirm with the Guardian). */
export function licenceWarning(): string | null {
  if (!process.env.GUARDIAN_API_KEY) return null;
  return (process.env.GUARDIAN_KEY_TYPE || "developer") === "developer"
    ? "Guardian developer key in use. Developer keys are reported to be for non-commercial use only. IvyHuts is a company: confirm the terms or obtain a commercial key before relying on this edition."
    : null;
}

import "server-only";
import { eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { settings } from "@/lib/db/schema";
import type { AiConfig } from "@/lib/ai/config";

export interface Usage { calls: number; searches: number; inputTokens: number; outputTokens: number; costUsd: number }
const empty = (): Usage => ({ calls: 0, searches: 0, inputTokens: 0, outputTokens: 0, costUsd: 0 });
const key = (day: string) => `ai_usage:${day}`;

export async function getUsage(db: Db, day: string): Promise<Usage> {
  const r = (await db.select().from(settings).where(eq(settings.key, key(day))).limit(1))[0];
  if (!r) return empty();
  try { return { ...empty(), ...JSON.parse(r.valueJson) }; } catch { return empty(); }
}

export function estimateCost(c: AiConfig, u: { inputTokens: number; outputTokens: number; searches: number }): number {
  return (u.inputTokens * c.priceInPerM + u.outputTokens * c.priceOutPerM) / 1e6 + u.searches * c.priceSearch;
}

export async function addUsage(db: Db, day: string, c: AiConfig, d: { inputTokens: number; outputTokens: number; searches: number }): Promise<Usage> {
  const cur = await getUsage(db, day);
  const next: Usage = { calls: cur.calls + 1, searches: cur.searches + d.searches, inputTokens: cur.inputTokens + d.inputTokens, outputTokens: cur.outputTokens + d.outputTokens, costUsd: +(cur.costUsd + estimateCost(c, d)).toFixed(4) };
  const v = JSON.stringify(next);
  await db.insert(settings).values({ key: key(day), valueJson: v }).onConflictDoUpdate({ target: settings.key, set: { valueJson: v } });
  return next;
}

/** Daily limits. Returns a reason when a call must not be made. */
export function limitReason(u: Usage, c: AiConfig): string | null {
  if (u.calls >= c.dailyCallLimit) return `Daily AI call limit reached (${c.dailyCallLimit}).`;
  if (u.costUsd >= c.dailyCostLimitUsd) return `Daily AI cost limit reached ($${c.dailyCostLimitUsd}).`;
  return null;
}

import type { Market } from "@/lib/types";

export interface Candidate { id: string; market: Market; total: number; publishedAt: string; exception: boolean }

/**
 * Up to `max` stories. Highest score first, at most `perMarket` per market on the first pass for a mix of markets,
 * then remaining places are filled by score. Fewer than `max` is fine: nothing below the threshold is added.
 */
export function selectStories(passing: Candidate[], max = 5, perMarket = 2): Candidate[] {
  const sorted = [...passing].sort((a, b) => b.total - a.total || +new Date(b.publishedAt) - +new Date(a.publishedAt));
  const out: Candidate[] = []; const count = new Map<string, number>();
  for (const c of sorted) {
    if (out.length >= max) break;
    const n = count.get(c.market) ?? 0;
    if (c.market !== "GLOBAL" && n >= perMarket) continue;
    out.push(c); count.set(c.market, n + 1);
  }
  for (const c of sorted) { if (out.length >= max) break; if (!out.includes(c)) out.push(c); }
  return out;
}

import type { Article } from "@/lib/types";

const STOP = new Set(["the", "and", "for", "are", "but", "not", "you", "all", "can", "has", "have", "had", "was", "were", "will", "with", "this", "that", "from", "they", "their", "its", "into", "than", "then", "how", "why", "what", "who", "new", "says", "say"]);

export function tokens(title: string): Set<string> {
  return new Set(title.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)));
}
export function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let inter = 0; for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}
export const DUP_THRESHOLD = 0.55;

/** Keep the first of each duplicate group and count the others as corroborating sources. */
export function dedupe(items: Article[], priorTitles: string[] = []): Article[] {
  const kept: { a: Article; t: Set<string> }[] = [];
  const prior = priorTitles.map(tokens);
  const seenIds = new Set<string>();
  for (const a of items) {
    if (seenIds.has(a.id)) continue; seenIds.add(a.id);
    const t = tokens(a.title);
    if (prior.some((p) => jaccard(p, t) >= DUP_THRESHOLD)) continue;
    const dup = kept.find((k) => jaccard(k.t, t) >= DUP_THRESHOLD);
    if (dup) { dup.a = { ...dup.a, corroborating: dup.a.corroborating + 1 }; continue; }
    kept.push({ a, t });
  }
  return kept.map((k) => k.a);
}

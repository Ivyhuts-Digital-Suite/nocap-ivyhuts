import type { Article } from "@/lib/types";

export function ageHours(iso: string, now: Date): number { return Math.max(0, (now.getTime() - new Date(iso).getTime()) / 3600000); }

/** Not engagement based. When an SOP score exists it replaces editorial weight. */
export function rankScore(a: Article, now = new Date()): number {
  const weight = (a.score ? a.score.total : a.weight) / 10;
  const recency = Math.exp(-ageHours(a.publishedAt, now) / 36);
  const sourcing = Math.min(a.corroborating, 5) / 5;
  const depth = Math.min(a.readingTime, 10) / 10;
  return weight * 0.45 + recency * 0.3 + sourcing * 0.15 + depth * 0.1;
}
export function rank(items: Article[], now = new Date()): Article[] {
  return [...items].sort((a, b) => rankScore(b, now) - rankScore(a, now));
}

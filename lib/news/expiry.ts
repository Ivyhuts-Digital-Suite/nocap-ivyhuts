import type { Article } from "@/lib/types";

/** Guardian text and images must not outlive the TTL. Our summary, scores, link and headline stay. */
export function isExpired(a: Article, now = new Date()): boolean {
  return !!a.contentExpiresAt && new Date(a.contentExpiresAt).getTime() <= now.getTime();
}
export function stripExpired(a: Article, now = new Date()): Article {
  if (!isExpired(a, now)) return a;
  return { ...a, dek: "", blocks: [], image: undefined };
}

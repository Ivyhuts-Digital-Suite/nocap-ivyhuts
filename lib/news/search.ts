import type { Article } from "@/lib/types";

export interface SearchResults { stories: Article[]; topics: string[]; sources: string[] }

export function searchArticles(items: Article[], q: string): SearchResults {
  const needle = q.trim().toLowerCase();
  if (needle.length < 2) return { stories: [], topics: [], sources: [] };
  const words = needle.split(/\s+/);
  const hit = (s: string) => words.every((w) => s.toLowerCase().includes(w));
  const stories = items.filter((a) => hit(`${a.title} ${a.dek} ${a.summary} ${a.tags.join(" ")} ${a.source}`));
  const topics = [...new Set(items.flatMap((a) => a.tags).filter((t) => hit(t)))];
  const sources = [...new Set(items.map((a) => a.source).filter((s) => hit(s)))];
  return { stories, topics, sources };
}
export function highlight(text: string, q: string): { s: string; m: boolean }[] {
  const words = q.trim().split(/\s+/).filter((w) => w.length > 1).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!words.length) return [{ s: text, m: false }];
  return text.split(new RegExp(`(${words.join("|")})`, "ig")).map((s, i) => ({ s, m: i % 2 === 1 })).filter((x) => x.s);
}

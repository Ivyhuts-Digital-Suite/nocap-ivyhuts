import type { Article } from "@/lib/types";

/** What the model may see about a story. With GUARDIAN_AI_PROCESSING=false this is headline-level discovery data only. */
export interface ModelStoryInput {
  id: string; headline: string; url?: string; publisher: string; publishedAt: string; pillar: string; market: string;
  /** Present only when GUARDIAN_AI_PROCESSING=true. */
  dek?: string; excerpt?: string;
}

export function toModelInput(a: Article, guardianAiProcessing: boolean): ModelStoryInput {
  const base: ModelStoryInput = { id: a.id, headline: a.title, url: a.sourceUrl, publisher: a.source, publishedAt: a.publishedAt, pillar: a.pillar, market: a.market };
  if (!guardianAiProcessing) return base;
  const excerpt = a.blocks.filter((b) => b.t === "p").slice(0, 3).map((b) => (b as { text: string }).text).join("\n\n");
  return { ...base, dek: a.dek, excerpt };
}

const words = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);

/** Guardian text that must not reach the model while processing is off: dek, summary, body paragraphs, list items, quotes. */
export function guardianTexts(a: Article): string[] {
  const out = [a.dek, a.summary];
  for (const b of a.blocks) { if (b.t === "list") out.push(...b.items); else out.push(b.text); }
  return out.filter((t) => t && words(t).length >= 6);
}

/** Throws if any run of `n` consecutive words from Guardian text appears in the outgoing prompt. Last line of defence before a model call. */
export function assertNoGuardianText(outgoing: string, articles: Article[], n = 6): void {
  const hay = ` ${words(outgoing).join(" ")} `;
  for (const a of articles) {
    for (const t of guardianTexts(a)) {
      const w = words(t);
      for (let i = 0; i + n <= w.length; i++) {
        if (hay.includes(` ${w.slice(i, i + n).join(" ")} `)) throw new Error(`Guardian text for ${a.id} was about to be sent to the model while GUARDIAN_AI_PROCESSING is off. Call blocked.`);
      }
    }
  }
}

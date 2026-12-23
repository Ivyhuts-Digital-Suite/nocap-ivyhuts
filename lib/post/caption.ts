import type { PostPackage } from "@/lib/ai/schemas";
import { DRAFT_LABEL } from "@/lib/verify/claims-guard";

/** One natural story. The five parts are joined without printing their labels. Advertise is dropped unless allowed. */
export function composeCaption(p: PostPackage, allowCompanyClaim: boolean): string {
  const parts = [p.hook, p.story, p.facts, p.conclusion, allowCompanyClaim ? p.advertise : ""].map((x) => x.trim()).filter(Boolean);
  const src = `Source: ${p.sourceLine.publisher}, ${p.sourceLine.date} — ${p.sourceLine.url}`;
  const tags = p.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`).replace(/\s+/g, "")).join(" ");
  return [...parts, src, tags].filter(Boolean).join("\n\n");
}

/** Shown when there is no Anthropic key: structure only, no analysis, no drafted words. */
export function emptyCaptionTemplate(title: string, sourceUrl: string | undefined, publisher: string, date: string): string {
  return [
    `[Hook: one or two lines]`, `[Story: what happened and why it matters]`, `[Facts: confirmed figures, each labelled actual / under construction / forecast]`,
    `[Conclusion: what it means for students, conditional]`, `[Advertise: approved message only, if allowed for this market]`,
    `Source: ${publisher}, ${date}${sourceUrl ? ` — ${sourceUrl}` : " — [add link]"}`, `[Hashtags]`,
  ].join("\n\n") + `\n\n(Working title: ${title})`;
}
export { DRAFT_LABEL };

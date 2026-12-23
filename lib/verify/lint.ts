import { companyClaimIssues, sentences } from "@/lib/verify/claims-guard";

export interface LintIssue { rule: string; severity: "error" | "warning"; message: string }
export interface LintInput {
  caption: string;
  sourceUrl?: string; sourceDate?: string;
  claims: { text: string; status: "actual" | "forecast" | "under-construction" | "unverified" }[];
  /** Text of the sources, to catch copied passages. */
  sourceTexts?: string[];
  companyClaimsAllowed: boolean;
  bannedWords?: string[];
}

/**
 * PLACEHOLDER banned-word list. The SOP's own list was not supplied in the build prompt:
 * replace this with the SOP list (or set it in settings). Do not treat it as complete.
 */
export const PLACEHOLDER_BANNED = ["guaranteed", "game-changer", "game changer", "revolutionary", "skyrocket", "unbeatable", "best ever", "once in a lifetime", "can't miss", "act now"];

const LABEL: Record<string, RegExp> = {
  forecast: /\b(forecast|projected|projection|expected|estimate[ds]?|planned|anticipated|predicts?)\b/i,
  "under-construction": /\b(under construction|being built|in the pipeline|planned|approved for construction)\b/i,
};
const CONDITIONAL = /\b(may|might|could|can|if|depends?|depending|likely|possibly|potentially|would|should)\b/i;

const numTokens = (s: string): string[] =>
  (s.replace(/^Source:.*$/gim, " ").replace(/\d{4}-\d{2}-\d{2}/g, " ").replace(/#\S+/g, " ").replace(/https?:\/\/\S+/g, " ").match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => n.replace(/,/g, "")).filter((n) => !(n.length === 4 && +n >= 1900 && +n <= 2100));

const words = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);

export function lintCaption(i: LintInput): LintIssue[] {
  const out: LintIssue[] = []; const add = (rule: string, severity: LintIssue["severity"], message: string) => out.push({ rule, severity, message });
  const cap = i.caption;
  for (const w of i.bannedWords ?? PLACEHOLDER_BANNED) if (new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(cap)) add("banned-word", "error", `Banned word or phrase: "${w}".`);
  if (!i.sourceUrl || !/^https?:\/\//.test(i.sourceUrl)) add("missing-source", "error", "The post has no source link.");
  if (!i.sourceDate) add("missing-date", "error", "The source date is missing.");

  const known = new Set(i.claims.flatMap((c) => numTokens(c.text)));
  for (const n of new Set(numTokens(cap))) if (!known.has(n)) add("figure-not-in-claims", "error", `The figure "${n}" is not in the verified claim list.`);

  for (const s of sentences(cap)) {
    for (const c of i.claims) {
      if (c.status !== "forecast" && c.status !== "under-construction") continue;
      const shared = numTokens(c.text).some((n) => numTokens(s).includes(n));
      if (shared && !LABEL[c.status].test(s)) add("unlabelled-forecast", "error", `A ${c.status} figure is not labelled in: "${s.slice(0, 100)}".`);
    }
    if (/\brents?\b/i.test(s) && /\b(will|going to|set to|bound to)\s+(rise|increase|fall|drop|go up|go down|climb|jump|soar|surge)\b/i.test(s) && !CONDITIONAL.test(s.replace(/\bwill\b/gi, "")))
      add("unconditional-rent", "error", `Unconditional rent prediction: "${s.slice(0, 100)}".`);
  }
  if (/\b(shortage|oversupply|undersupply|enough (beds|homes|housing)|not enough (beds|homes|housing))\b/i.test(cap) && !/\bdemand\b/i.test(cap))
    add("supply-without-demand", "warning", "Supply is described as adequate or short without any demand data.");
  if (/\bPBSA\b/.test(cap) && !/purpose[- ]built student accommodation/i.test(cap)) add("pbsa-undefined", "error", "PBSA is used without defining it (purpose-built student accommodation).");
  for (const m of companyClaimIssues(cap, i.companyClaimsAllowed)) add("company-claim", "error", m);

  const capWords = words(cap).join(" ");
  for (const t of i.sourceTexts ?? []) { const w = words(t); for (let k = 0; k + 8 <= w.length; k++) { if (capWords.includes(w.slice(k, k + 8).join(" "))) { add("copied-passage", "error", `A passage of 8+ words matches a source: "${w.slice(k, k + 8).join(" ")}…"`); k = w.length; } } }
  return out;
}
export const hasErrors = (l: LintIssue[]) => l.some((x) => x.severity === "error");

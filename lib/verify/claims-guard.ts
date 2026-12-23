import type { Market } from "@/lib/types";

export const APPROVED_MESSAGE = "At IVYHUTS, students can explore available houses, check proximity to colleges or universities, and compare accommodation prices before making a decision.";
export const DRAFT_LABEL = "DRAFT — REQUIRES HUMAN REVIEW";

/** Per-market flags, off by default. A market is switched on only by an admin setting. */
export type ClaimFlags = Partial<Record<Market, boolean>>;
export const claimsAllowed = (flags: ClaimFlags | undefined, market: Market) => flags?.[market] === true;

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
export const sentences = (s: string) => s.split(/(?<=[.!?])\s+|\n+/).map((x) => x.trim()).filter(Boolean);
const COMPANY = /\bivy\s?huts?\b/i;

/** Sentences that talk about the company. With flags off none may appear; with flags on only the approved message may. */
export function companyClaimIssues(caption: string, allowed: boolean): string[] {
  const issues: string[] = [];
  for (const s of sentences(caption)) {
    if (!COMPANY.test(s)) continue;
    if (!allowed) issues.push(`Company claim not allowed for this market: "${s.slice(0, 120)}"`);
    else if (!norm(s).includes(norm(APPROVED_MESSAGE))) issues.push(`Company claim is not the approved message: "${s.slice(0, 120)}"`);
  }
  return issues;
}

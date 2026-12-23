import type { ScoreBreakdown } from "@/lib/types";
import type { ResearchNotes } from "@/lib/ai/schemas";

/** SOP add-on rubric maxima: relevance 0-3, usefulness 0-2, source strength 0-2, recency 0-2, distinctiveness 0-1 (total 10). */
export const MAX = { relevance: 3, usefulness: 2, sourceStrength: 2, recency: 2, distinctiveness: 1 } as const;
export const DEFAULT_THRESHOLD = 7;

const clamp = (n: number, max: number) => Math.max(0, Math.min(max, Math.round(Number.isFinite(n) ? n : 0)));

/**
 * Recency from the event date, computed in code so the model cannot inflate it.
 * ASSUMPTION (confirm against the SOP): <=3 days = 2, <=14 days = 1, older = 0.
 */
export function recencyPoints(eventOrPublished: string | undefined, now: Date): number {
  if (!eventOrPublished) return 0;
  const t = new Date(eventOrPublished).getTime();
  if (Number.isNaN(t)) return 0;
  const days = (now.getTime() - t) / 86_400_000;
  return days <= 3 ? 2 : days <= 14 ? 1 : 0;
}

/** Source strength is capped by what the sources actually are, whatever the model claims. */
export function sourceStrengthCap(notes: ResearchNotes): number {
  const tiers = notes.sources.map((s) => s.tier);
  if (tiers.includes(1)) return 2;
  if (tiers.includes(2)) return 1;
  return 0;
}

export interface Scored { breakdown: ScoreBreakdown; highPriorityOfficial: boolean; officialReason: string }

export function scoreNotes(notes: ResearchNotes, fallbackDate: string, now = new Date()): Scored {
  const r = notes.rubric;
  const dated = notes.sources.map((s) => s.eventDate || s.publishedAt).filter(Boolean).sort().pop() || fallbackDate;
  const relevance = clamp(r.relevance, MAX.relevance);
  const usefulness = clamp(r.usefulness, MAX.usefulness);
  const sourceStrength = Math.min(clamp(r.sourceStrength, MAX.sourceStrength), sourceStrengthCap(notes));
  const recency = Math.min(clamp(r.recency, MAX.recency), recencyPoints(dated, now));
  const distinctiveness = clamp(r.distinctiveness, MAX.distinctiveness);
  const total = relevance + usefulness + sourceStrength + recency + distinctiveness;
  return {
    breakdown: { relevance, usefulness, sourceStrength, recency, distinctiveness, total, reasoning: r.reasoning },
    highPriorityOfficial: notes.highPriorityOfficial && notes.officialReason.trim().length > 0,
    officialReason: notes.officialReason.trim(),
  };
}

/** Passes at the threshold. Below it only a high-priority official update with a recorded reason may pass. */
export function passes(s: Scored, threshold = DEFAULT_THRESHOLD): { pass: boolean; exception: boolean; why: string } {
  if (s.breakdown.total >= threshold) return { pass: true, exception: false, why: `Scored ${s.breakdown.total}/10.` };
  if (s.highPriorityOfficial) return { pass: true, exception: true, why: `Scored ${s.breakdown.total}/10, below ${threshold}; kept as a high-priority official update: ${s.officialReason}` };
  return { pass: false, exception: false, why: `Scored ${s.breakdown.total}/10, below the threshold of ${threshold}.` };
}

import type { Market, Pillar } from "@/lib/types";

export interface PlannedQuery { id: string; label: string; pillar?: Pillar; market?: Market; q: string; sections: string[] }

/** Starting queries from the master prompt (6.2). Section IDs are SUGGESTIONS: they are checked against /sections at run time and unknown ones are dropped, never guessed. */
export const PILLAR_QUERIES: PlannedQuery[] = [
  { id: "accommodation", label: "Accommodation", pillar: "accommodation", q: '"student accommodation" OR "student housing" OR "halls of residence" OR PBSA', sections: ["education", "society", "australia-news", "uk-news"] },
  { id: "rental", label: "Rental", pillar: "rental", q: "(rent OR renters OR tenants OR landlords) AND (housing OR students OR affordability)", sections: ["money", "society", "business", "australia-news"] },
  { id: "real-estate", label: "Real estate", pillar: "real-estate", q: '"housing supply" OR "house building" OR "build to rent" OR "property market"', sections: ["business", "money", "society"] },
  { id: "international", label: "International", pillar: "international", q: '"international students" OR "overseas students" OR "foreign students" OR "student visa" OR "study abroad" OR "graduate visa" OR "post-study work" OR (universities AND (visa OR migration OR "international fees"))', sections: ["education", "world", "uk-news", "australia-news", "us-news", "business"] },
  { id: "lifestyle", label: "Lifestyle", pillar: "lifestyle", q: 'students AND (budgeting OR "cost of living" OR renting OR "moving out")', sections: ["education", "money"] },
];

export const MARKET_NAMES: Record<Exclude<Market, "GLOBAL">, string> = { SG: "Singapore", MY: "Malaysia", BN: "Brunei", UK: "UK", AU: "Australia", CA: "Canada", US: "United States", NZ: "New Zealand", IE: "Ireland" };

export function marketQueries(): PlannedQuery[] {
  return (Object.entries(MARKET_NAMES) as [Exclude<Market, "GLOBAL">, string][]).map(([m, name]) => ({
    id: `market-${m}`, label: `Market ${name}`, market: m, q: `"${name}" AND (student OR students) AND (housing OR rent OR accommodation OR visa)`, sections: [],
  }));
}
export const allQueries = (): PlannedQuery[] => [...PILLAR_QUERIES, ...marketQueries()];

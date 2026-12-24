import type { Market, Pillar } from "@/lib/types";

const PILLAR_WORDS: Record<Exclude<Pillar, "company">, RegExp> = {
  accommodation: /\b(student (accommodation|housing|halls|residence|flat)s?|halls of residence|pbsa|purpose[- ]built student|dormitor(y|ies)|student (beds|rooms))\b/i,
  rental: /\b(rent(s|al|als|ers|ing)?|tenants?|landlords?|tenanc(y|ies)|lettings?|affordab\w+|evictions?)\b/i,
  "real-estate": /\b(housing (supply|market|starts)|house ?building|build[- ]to[- ]rent|property (market|developer|prices?)|real estate|planning (permission|approval)|developers?)\b/i,
  international: /\b(international students?|overseas students?|student visas?|foreign students?|study abroad|graduate route|enrolments?)\b/i,
  lifestyle: /\b(budget(ing)?|cost of living|moving out|freshers?|first[- ]year|settling in|student life|student loans?)\b/i,
};
// "visa" and "property" alone let unrelated stories through, so they need a student or market context.
export const RELEVANT = /\b(students?|study abroad|post-study|graduate (visa|route)|housing|(net |im)?migration|housebuild\w*|housebuilders?|mortgages?|rents?|renters?|tenants?|landlords?|accommodation|property (market|prices?)|real estate|student visas?|universit(y|ies)|campus|lettings?)\b/i;

const MARKET_WORDS: [Market, RegExp][] = [
  ["SG", /\bSingapore\b/i], ["MY", /\bMalaysia(n)?\b|\bKuala Lumpur\b/i], ["BN", /\bBrunei\b/i],
  ["AU", /\bAustralia(n)?\b|\bSydney\b|\bMelbourne\b|\bBrisbane\b|\bPerth\b/i],
  ["CA", /\bCanad(a|ian)\b|\bToronto\b|\bVancouver\b/i],
  ["NZ", /\bNew Zealand\b|\bAuckland\b/i], ["IE", /\bIreland\b|\bIrish\b|\bDublin\b/i],
  ["UK", /\b(UK|Britain|British|England|Scotland|Wales|London|Manchester)\b/],
  ["US", /\b(US|USA|United States|America(n)?)\b/],
];
const SECTION_MARKET: Record<string, Market> = { "australia-news": "AU", "uk-news": "UK", "us-news": "US" };

export interface ClassifyInput { title: string; text?: string; tags?: string[]; sectionId?: string; hint?: Pillar }
export function classify(i: ClassifyInput): { pillar: Pillar; market: Market; weight: number } {
  const hay = `${i.title} ${i.text ?? ""} ${(i.tags ?? []).join(" ")}`;
  let best: Pillar = i.hint && i.hint !== "company" ? i.hint : "lifestyle"; let bestN = 0;
  for (const [p, re] of Object.entries(PILLAR_WORDS) as [Pillar, RegExp][]) {
    const n = (hay.match(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g")) ?? []).length + (p === i.hint ? 0.5 : 0);
    if (n > bestN) { best = p; bestN = n; }
  }
  // Only tag a market when text or tags support it.
  let market: Market = "GLOBAL";
  for (const [m, re] of MARKET_WORDS) if (re.test(hay)) { market = m; break; }
  if (market === "GLOBAL" && i.sectionId && SECTION_MARKET[i.sectionId]) market = SECTION_MARKET[i.sectionId];
  let weight = 5;
  if (/\bstudents?\b/i.test(i.title)) weight += 2;
  if (best === "accommodation" || best === "international") weight += 1;
  if (market === "SG" || market === "MY" || market === "BN") weight += 1;
  return { pillar: best, market, weight: Math.min(10, weight) };
}
export const isRelevant = (title: string, text = "", tags: string[] = []) => RELEVANT.test(`${title} ${text} ${tags.join(" ")}`);

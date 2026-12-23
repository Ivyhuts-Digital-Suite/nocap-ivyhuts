import type { Article, Block, Edition, Market, Pillar } from "@/lib/types";
import type { NewsProvider } from "./provider";
import { buildEdition } from "@/lib/edition/build";
import { editionDate } from "@/lib/utils/dates";

const SRC = "Demo Wire (fictional)";
const ATTR = "DEMO story. Entirely fictional, for layout testing only.";

interface Seed { n: number; title: string; dek: string; pillar: Pillar; market: Market; hoursAgo: number; weight: number; kind?: Article["kind"]; paras: string[]; tags: string[]; corr?: number; byline?: string }

const seeds: Seed[] = [
  { n: 1, title: "Fictional city opens 1,200-bed student residence ahead of term", dek: "The demo scheme is the largest purpose-built block in the made-up port city of Marlow.", pillar: "accommodation", market: "UK", hoursAgo: 5, weight: 9, corr: 3, tags: ["PBSA", "Marlow", "residences"], paras: ["The fictional Marlow Quay residence welcomed its first students this week, adding 1,200 beds to a city where, in this invented scenario, demand has long outpaced supply.", "Purpose-Built Student Accommodation (PBSA) now makes up an imagined 41 per cent of beds in the city. The operator, a made-up firm called Quay Living, says all rooms are en suite.", "None of these figures are real. This story exists to test headlines, columns and page turns."] },
  { n: 2, title: "Demo survey: rents for shared rooms edge up for a third year", dek: "A fictional tenants' union reports a 6 per cent annual rise, with wide variation by neighbourhood.", pillar: "rental", market: "AU", hoursAgo: 9, weight: 8, corr: 2, tags: ["rents", "affordability", "shared housing"], paras: ["The invented Southern Tenants Union surveyed 2,400 fictional renters across three imaginary cities.", "Rents near campuses rose faster than those near transport hubs, the survey claims, although the sample is not representative of anything real.", "Researchers caution that headline rent comparisons depend on what is included, such as bills, furnishing and lease length."] },
  { n: 3, title: "Pretend ministry proposes streamlined student visa checks", dek: "A fictional consultation would cut processing steps for returning international students.", pillar: "international", market: "CA", hoursAgo: 14, weight: 8, corr: 2, tags: ["visa", "policy", "international students"], paras: ["The imaginary Ministry of Study announced a consultation on shorter visa checks. The proposal is not yet law and could change.", "Policy status in this scenario: proposed. Officials say a decision could follow the consultation window.", "Every detail here is invented."] },
  { n: 4, title: "Made-up report: build-to-rent pipeline outpaces owner-occupier starts", dek: "A fictional property institute says 18,000 homes are under construction, though forecasts are uncertain.", pillar: "real-estate", market: "UK", hoursAgo: 20, weight: 7, corr: 1, tags: ["build to rent", "supply", "housing"], paras: ["The fictional Institute of Property Studies counted 18,000 build-to-rent homes under construction, with another 9,000 forecast for next year.", "Under construction is not the same as complete, the institute notes, and supply figures alone cannot show whether housing is adequate.", "Demo content only."] },
  { n: 5, title: "Five budgeting habits first-year students in a fictional town swear by", dek: "A guidance feature from the demo desk on settling in without overspending.", pillar: "lifestyle", market: "GLOBAL", hoursAgo: 26, weight: 6, kind: "analysis", tags: ["budgeting", "settling in"], paras: ["Set a weekly cap, track bills in one place, and check what a deposit covers before signing.", "Ask about lease length, utilities and what happens if a housemate leaves.", "This guidance is generic demo text, not advice."] },
  { n: 6, title: "Fictional university adds 600 beds near the science campus", dek: "Walking distance to labs and the demo tram line is a selling point, officials say.", pillar: "accommodation", market: "AU", hoursAgo: 30, weight: 7, tags: ["university", "beds", "transport"], paras: ["The made-up University of Marlow has approved a 600-bed block beside the science campus.", "Proximity to transport and facilities often shapes what students will pay, though rents are not announced.", "Invented for layout testing."] },
  { n: 7, title: "Demo data: median weekly rent by room type in five imaginary cities", dek: "Studios cost most; shared rooms least. Figures are fictional and unit-labelled.", pillar: "rental", market: "GLOBAL", hoursAgo: 12, weight: 7, kind: "data", tags: ["data", "rents"], paras: ["Fictional median weekly rents: studio 310, one-bed 270, shared 160 (demo currency units, 2026 Q4, actual).", "Bills-included and bills-excluded rents are not comparable without stating the basis.", "Not real data."] },
  { n: 8, title: "Pretend regulator tightens deposit protection for tenants", dek: "In this scenario the rules are passed but not yet in force.", pillar: "rental", market: "IE", hoursAgo: 40, weight: 7, tags: ["tenant rules", "deposits"], paras: ["The imaginary Housing Authority passed new deposit rules. Policy status: passed, not in force.", "Landlords would need to register deposits within a set period under the fictional rules.", "Demo only."] },
  { n: 9, title: "Fictional exchange scheme lets students study across three countries", dek: "Mobility programme invented for the demo edition.", pillar: "international", market: "GLOBAL", hoursAgo: 33, weight: 6, tags: ["mobility", "study abroad"], paras: ["A demo consortium of universities announced a fictional exchange.", "Places are limited and details are made up.", "Demo only."] },
  { n: 10, title: "Imaginary council approves mixed-use scheme near a station", dek: "Homes, shops and a nursery are planned in the fictional Eastgate district.", pillar: "real-estate", market: "SG", hoursAgo: 48, weight: 6, tags: ["planning", "development"], paras: ["Planners in the invented district approved 800 homes.", "Whether any will suit students depends on unit sizes, which are not given.", "Demo only."] },
  { n: 11, title: "What to check before signing a first lease: a demo checklist", dek: "A short guide for new arrivals in a made-up city.", pillar: "lifestyle", market: "GLOBAL", hoursAgo: 52, weight: 6, kind: "analysis", tags: ["leases", "tenant awareness"], paras: ["Read the lease, ask who pays bills, photograph the room on arrival.", "Know how to end the lease early and what notice applies.", "Generic demo guidance."] },
  { n: 12, title: "Demo brief: parents' guide to arriving early", dek: "Short note on arrival windows.", pillar: "lifestyle", market: "MY", hoursAgo: 60, weight: 4, kind: "brief", tags: ["parents", "arrival"], paras: ["Check the earliest permitted move-in date with the provider.", "Demo only."] },
  { n: 13, title: "Fictional operator reports occupancy at 96 per cent", dek: "Invented figures from a made-up quarterly update.", pillar: "accommodation", market: "UK", hoursAgo: 70, weight: 5, kind: "brief", tags: ["occupancy"], paras: ["Quay Living reports 96 per cent occupancy in the fictional quarter.", "Demo only."] },
  { n: 14, title: "Demo brief: new scholarship for overseas students announced", dek: "A made-up fund opens applications.", pillar: "international", market: "NZ", hoursAgo: 66, weight: 5, kind: "brief", tags: ["scholarship"], paras: ["The fictional Pacific Fund opens applications next month.", "Demo only."] },
  { n: 15, title: "Demo brief: rental listings fall in imaginary harbour city", dek: "Fewer homes advertised in the made-up Q4.", pillar: "rental", market: "NZ", hoursAgo: 58, weight: 5, kind: "brief", tags: ["listings", "supply"], paras: ["Listings dipped 4 per cent in the fictional harbour city.", "Demo only."] },
  { n: 16, title: "Demo brief: property researchers publish planning guide", dek: "A fictional guide to approvals.", pillar: "real-estate", market: "US", hoursAgo: 45, weight: 4, kind: "brief", tags: ["planning"], paras: ["The guide covers approvals in an invented jurisdiction.", "Demo only."] },
];

function toArticle(s: Seed, now: Date): Article {
  const blocks: Block[] = s.paras.map((text) => ({ t: "p", text }));
  const pub = new Date(now.getTime() - s.hoursAgo * 3600000).toISOString();
  return {
    id: `demo-${s.n}`, title: s.title, dek: s.dek, summary: s.paras[0], blocks, author: "Demo Desk", source: SRC,
    pillar: s.pillar, market: s.market, publishedAt: pub, readingTime: Math.max(1, Math.round(s.paras.join(" ").split(/\s+/).length / 200) + 2),
    weight: s.weight, corroborating: s.corr ?? 0, claims: [], factStatus: "unverified", tags: s.tags, related: [], kind: s.kind ?? "news", demo: true, attribution: ATTR,
  };
}

export class DemoProvider implements NewsProvider {
  constructor(private now: Date = new Date(), private tz?: string) {}
  private all(): Article[] {
    const list = seeds.map((s) => toArticle(s, this.now));
    for (const a of list) a.related = list.filter((b) => b.id !== a.id && b.pillar === a.pillar).slice(0, 2).map((b) => b.id);
    return list;
  }
  async getTopStories(limit = 10) { return this.all().sort((a, b) => b.weight - a.weight).slice(0, limit); }
  async getByCategory(p: Pillar) { return this.all().filter((a) => a.pillar === p); }
  async search(q: string) { const n = q.toLowerCase(); return this.all().filter((a) => `${a.title} ${a.dek}`.toLowerCase().includes(n)); }
  async getArticle(id: string) { return this.all().find((a) => a.id === id) ?? null; }
  async getEdition(date?: string): Promise<Edition> {
    const d = date ?? editionDate(this.now, this.tz);
    return buildEdition({ date: d, articles: this.all(), now: this.now, demo: true, timezone: this.tz });
  }
}

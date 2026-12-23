import type { Article, Edition, EditionPage, Pillar } from "@/lib/types";
import { dedupe } from "@/lib/news/dedupe";
import { rank } from "@/lib/news/rank";
import { hashString } from "@/lib/utils/seeded";
import { DEFAULT_TZ, volumeNumber } from "@/lib/utils/dates";

export const SECTIONS: { pillar: Pillar; title: string; deck: string; slug: string }[] = [
  { pillar: "accommodation", title: "Student Accommodation", deck: "Residences, availability and purpose-built student housing.", slug: "accommodation" },
  { pillar: "rental", title: "Rental Market", deck: "Rents, affordability, supply and demand, tenant rules.", slug: "rental" },
  { pillar: "real-estate", title: "Real Estate", deck: "Supply and development, where it touches students and renters.", slug: "real-estate" },
  { pillar: "international", title: "International Students", deck: "Mobility, visas, education policy and destinations.", slug: "international" },
  { pillar: "lifestyle", title: "Student Life & Guidance", deck: "Budgeting, settling in and tenant awareness.", slug: "lifestyle" },
];

export interface BuildInput { date: string; articles: Article[]; now?: Date; demo?: boolean; timezone?: string; priorTitles?: string[]; rejected?: Edition["rejected"]; notes?: string[] }

export function buildEdition(input: BuildInput): Edition {
  const now = input.now ?? new Date();
  const ranked = rank(dedupe(input.articles, input.priorTitles), now);
  const byId: Record<string, Article> = Object.fromEntries(ranked.map((a) => [a.id, a]));
  const pages: EditionPage[] = [];
  const add = (p: Omit<EditionPage, "number">) => pages.push({ ...p, number: pages.length + 1 });

  const front = ranked.filter((a) => a.kind !== "brief" && a.pillar !== "company");
  const lead = front[0];
  const data = front.find((a) => a.kind === "data" && a !== lead);
  const rest = front.filter((a) => a !== lead && a !== data);
  const frontIds = [lead, ...rest.slice(0, 7), ...(data ? [data] : [])].filter(Boolean).map((a) => a!.id);
  const briefs = ranked.filter((a) => a.kind === "brief" && !frontIds.includes(a.id));
  const inBrief = [...ranked.filter((a) => a.kind === "brief"), ...rest.slice(7)].map((a) => a.id);

  add({ id: "front", kind: "front", title: "Front Page", deck: "Today's most important stories", articleIds: frontIds.concat(inBrief.slice(0, 8)) });
  add({ id: "brief", kind: "brief", title: "The Brief", deck: "A short summary and the recommended first post", articleIds: (lead ? [lead.id] : []).concat(briefs.map((a) => a.id)) });
  for (const s of SECTIONS) {
    const ids = ranked.filter((a) => a.pillar === s.pillar && a.kind !== "company").map((a) => a.id);
    if (ids.length) add({ id: s.slug, kind: "section", title: s.title, deck: s.deck, pillar: s.pillar, articleIds: ids });
  }
  add({ id: "desk", kind: "company", title: "IvyHuts Desk", deck: "Company updates entered by the team", pillar: "company", articleIds: ranked.filter((a) => a.pillar === "company").map((a) => a.id) });
  add({ id: "back", kind: "back", title: "Back Page", deck: "Sources, rejections and limitations", articleIds: [] });

  const { volume, number } = volumeNumber(input.date);
  return {
    date: input.date, timezone: input.timezone ?? DEFAULT_TZ, volume, number, variant: (hashString(input.date) % 3) as 0 | 1 | 2,
    demo: !!input.demo, pages, articles: byId, rejected: input.rejected ?? [],
    coverage: SECTIONS.map((s) => ({ pillar: s.pillar, count: ranked.filter((a) => a.pillar === s.pillar).length })),
    marketCoverage: ((["SG", "MY", "BN", "UK", "AU", "CA", "US", "NZ", "IE", "GLOBAL"]) as const).map((m) => ({ market: m, count: ranked.filter((a) => a.market === m).length })),
    notes: [...(input.notes ?? []), ...(input.demo ? ["DEMO mode: every story is fictional. Approval is disabled."] : [])],
  };
}

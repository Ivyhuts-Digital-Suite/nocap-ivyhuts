import "server-only";
import type { Article, Edition, Pillar } from "@/lib/types";
import type { NewsProvider } from "../provider";
import { GuardianClient, GuardianError } from "./client";
import { allQueries, type PlannedQuery } from "./queries";
import { fromAppId, normalise } from "./normalise";
import { isRelevant } from "../classify";
import { buildEdition } from "@/lib/edition/build";
import { editionDate } from "@/lib/utils/dates";

export interface GuardianProviderOpts { plan?: PlannedQuery[]; now?: Date; tz?: string; windowHours?: number; extendedDays?: number; ttlHours?: number; showImages?: boolean; priorTitles?: string[] }

const ymd = (d: Date) => d.toISOString().slice(0, 10);

export class GuardianProvider implements NewsProvider {
  constructor(private client: GuardianClient, private opts: GuardianProviderOpts = {}) {}
  private get now() { return this.opts.now ?? new Date(); }

  /** Drop suggested sections that the API does not list. Never guess IDs. */
  private async validSections(plan: PlannedQuery[]): Promise<{ known: Set<string> | null; dropped: string[] }> {
    try {
      const known = new Set(await this.client.sections());
      const dropped = [...new Set(plan.flatMap((p) => p.sections).filter((s) => !known.has(s)))];
      return { known, dropped };
    } catch { return { known: null, dropped: [] }; }
  }

  private async run(plan: PlannedQuery[], fromDate: string, known: Set<string> | null) {
    const settled = await Promise.allSettled(plan.map(async (p) => {
      const sections = known ? p.sections.filter((s) => known.has(s)) : [];
      const res = await this.client.search({ q: p.q, "from-date": fromDate, "to-date": ymd(this.now), ...(sections.length ? { section: sections.join("|") } : {}) });
      return { p, res };
    }));
    const articles: Article[] = []; const errors: string[] = []; let ok = 0;
    for (const s of settled) {
      if (s.status === "rejected") { errors.push(s.reason instanceof GuardianError ? s.reason.message : "Unexpected error in a query."); continue; }
      ok++;
      for (const r of s.value.res.results) articles.push(normalise(r, { now: this.now, ttlHours: this.opts.ttlHours ?? 24, hintPillar: s.value.p.pillar, showImages: this.opts.showImages }));
    }
    return { articles, errors, ok, total: plan.length };
  }

  async getEdition(date?: string): Promise<Edition> {
    const plan = this.opts.plan?.length ? this.opts.plan : allQueries();
    const tz = this.opts.tz;
    const d = date ?? editionDate(this.now, tz);
    const notes: string[] = [];
    const { known, dropped } = await this.validSections(plan);
    if (dropped.length) notes.push(`Sections not found in the Guardian list and skipped: ${dropped.join(", ")}.`);
    if (!known) notes.push("Could not verify section IDs, so section filters were not applied.");

    const hours = this.opts.windowHours ?? 72;
    let got = await this.run(plan, ymd(new Date(this.now.getTime() - hours * 3600_000)), known);
    if (got.ok === 0) throw new GuardianError(`Every Guardian query failed. ${[...new Set(got.errors)].slice(0, 2).join(" ")}`, undefined, "request");
    let articles = got.articles; let errors = got.errors;

    const filtered = (list: Article[]) => {
      const keep = list.filter((a) => isRelevant(a.title, a.dek, a.tags));
      const seen = new Set<string>();
      const rejected = list.filter((a) => !isRelevant(a.title, a.dek, a.tags) && !seen.has(a.title) && seen.add(a.title))
        .map((a) => ({ title: a.title, reason: "No clear connection to student housing, renting or international students." }));
      return { keep, rejected };
    };
    let f = filtered(articles);
    // Widen to 30 days when the last 72 hours give too little; the date stays visible on each story.
    if (f.keep.length < 5) {
      const days = this.opts.extendedDays ?? 30;
      const wide = await this.run(plan, ymd(new Date(this.now.getTime() - days * 86400_000)), known);
      articles = [...articles, ...wide.articles]; errors = [...errors, ...wide.errors];
      f = filtered(articles);
      notes.push(`Fewer than 5 stories in the last ${hours} hours, so the window was widened to ${days} days. Publication dates are shown on every story.`);
    }
    // Accommodation is the core topic. If the window has none, look further back for that query only.
    const core = plan.filter((p) => p.pillar === "accommodation");
    if (core.length && !f.keep.some((a) => a.pillar === "accommodation")) {
      const days = this.opts.extendedDays ?? 30;
      const more = await this.run(core, ymd(new Date(this.now.getTime() - days * 86400_000)), known);
      articles = [...articles, ...more.articles]; errors = [...errors, ...more.errors];
      f = filtered(articles);
      notes.push(`No accommodation story in the recent window, so that topic was searched over ${days} days. Check the publication dates.`);
    }
    if (errors.length) notes.push(`${errors.length} of ${plan.length * 2} query calls failed; the edition was built from the rest. ${[...new Set(errors)][0]}`);
    notes.push(`Guardian requests used today: ${this.client.quota.used} of ${this.client.quota.budget}.`);
    const build = (prior?: string[]) => buildEdition({ date: d, articles: f.keep, now: this.now, demo: false, timezone: tz, priorTitles: prior, rejected: f.rejected, notes });
    let built = build(this.opts.priorTitles);
    // Every story was already printed in the last 7 days. An empty front page helps nobody, so print the most recent ones again and say so.
    if (!Object.keys(built.articles).length && f.keep.length && this.opts.priorTitles?.length) {
      notes.push("No new stories since the last edition, so recent stories from the past days are shown again. Check the publication dates.");
      built = build(undefined);
    }
    return built;
  }

  async getTopStories(limit = 10) { const e = await this.getEdition(); return Object.values(e.articles).slice(0, limit); }
  async getByCategory(p: Pillar) { const e = await this.getEdition(); return Object.values(e.articles).filter((a) => a.pillar === p); }
  async search(q: string) { const r = await this.client.search({ q }); return r.results.map((x) => normalise(x, { now: this.now, ttlHours: this.opts.ttlHours ?? 24 })); }
  async getArticle(id: string) { const r = await this.client.item(fromAppId(id)); return r ? normalise(r, { now: this.now, ttlHours: this.opts.ttlHours ?? 24 }) : null; }
}

import { describe, expect, it } from "vitest";
import { dedupe, jaccard, tokens } from "@/lib/news/dedupe";
import { rankScore } from "@/lib/news/rank";
import { searchArticles, highlight } from "@/lib/news/search";
import { DemoProvider } from "@/lib/news/demo";
import { buildEdition } from "@/lib/edition/build";
import { cumAngle, edgeX } from "@/lib/pageturn";
import { hit } from "@/lib/security/limits";
import { roman } from "@/lib/utils/dates";
import type { Article } from "@/lib/types";

const base = (o: Partial<Article>): Article => ({ id: "x", title: "t", dek: "", summary: "", blocks: [], source: "s", pillar: "rental", market: "GLOBAL", publishedAt: new Date().toISOString(), readingTime: 3, weight: 5, corroborating: 0, claims: [], factStatus: "unverified", tags: [], related: [], kind: "news", ...o });

describe("dedupe", () => {
  it("drops stop words and short words", () => { expect([...tokens("The rent is up in UK")]).toEqual(["rent"]); });
  it("merges similar titles and counts corroboration", () => {
    const out = dedupe([base({ id: "a", title: "Student rents rise sharply across city" }), base({ id: "b", title: "Student rents rise sharply across the city" }), base({ id: "c", title: "Visa rules change for overseas applicants" })]);
    expect(out.map((a) => a.id)).toEqual(["a", "c"]); expect(out[0].corroborating).toBe(1);
  });
  it("skips stories used in earlier editions", () => { expect(dedupe([base({ title: "Student rents rise sharply across city" })], ["Student rents rise sharply across the city"])).toHaveLength(0); });
  it("jaccard threshold behaves", () => { expect(jaccard(new Set(["a", "b"]), new Set(["a", "b"]))).toBe(1); });
});

describe("rank", () => {
  it("prefers fresher stories at equal weight", () => {
    const now = new Date();
    expect(rankScore(base({ publishedAt: now.toISOString() }), now)).toBeGreaterThan(rankScore(base({ publishedAt: new Date(now.getTime() - 72 * 3600e3).toISOString() }), now));
  });
  it("SOP score replaces editorial weight", () => {
    const hi = base({ weight: 1, score: { relevance: 3, usefulness: 2, sourceStrength: 2, recency: 2, distinctiveness: 1, total: 10 } });
    expect(rankScore(hi)).toBeGreaterThan(rankScore(base({ weight: 5 })));
  });
});

describe("search", () => {
  it("finds stories, topics and sources and highlights", async () => {
    const items = await new DemoProvider().getTopStories(50);
    const r = searchArticles(items, "rent");
    expect(r.stories.length).toBeGreaterThan(0); expect(r.topics).toContain("rents");
    expect(highlight("Rent rises", "rent").some((p) => p.m)).toBe(true);
  });
});

describe("edition", () => {
  it("builds finite pages, labels demo and keeps a back page", async () => {
    const e = await new DemoProvider().getEdition("2026-12-12");
    expect(e.demo).toBe(true); expect(e.pages[0].kind).toBe("front"); expect(e.pages.at(-1)?.kind).toBe("back");
    expect(e.pages.map((p) => p.number)).toEqual(e.pages.map((_, i) => i + 1));
  });
  it("layout variant is deterministic per date", () => {
    expect(buildEdition({ date: "2026-03-04", articles: [] }).variant).toBe(buildEdition({ date: "2026-03-04", articles: [] }).variant);
  });
  it("omits empty sections but never invents stories", () => {
    const e = buildEdition({ date: "2026-03-04", articles: [base({ id: "r", pillar: "rental" })] });
    expect(e.pages.some((p) => p.id === "accommodation")).toBe(false);
  });
});

describe("page turn geometry", () => {
  it("is flat at the ends and curled in the middle", () => {
    expect(cumAngle(3, 0)).toBeCloseTo(0); expect(cumAngle(3, 1)).toBeCloseTo(-180);
    expect(Math.abs(cumAngle(3, 0.5))).toBeGreaterThan(Math.abs(cumAngle(0, 0.5)));
    expect(edgeX(1000, 0)).toBeCloseTo(1000); expect(edgeX(1000, 1)).toBeCloseTo(-1000);
  });
});

describe("misc", () => {
  it("rate limiter blocks over the cap with Retry-After", () => {
    const k = "t" + Math.random(); for (let i = 0; i < 3; i++) hit(k, 3, 1000, 0);
    const r = hit(k, 3, 1000, 10); expect(r.ok).toBe(false); expect(r.retryAfter).toBeGreaterThan(0);
  });
  it("roman numerals", () => { expect(roman(2)).toBe("II"); expect(roman(14)).toBe("XIV"); });
});

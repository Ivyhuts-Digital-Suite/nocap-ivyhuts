import { describe, expect, it } from "vitest";
import type { Article } from "@/lib/types";
import { assertNoGuardianText, toModelInput } from "@/lib/ai/guard";
import { scoreNotes, passes, recencyPoints } from "@/lib/verify/score";
import { selectStories } from "@/lib/verify/select";
import { lintCaption } from "@/lib/verify/lint";
import { APPROVED_MESSAGE } from "@/lib/verify/claims-guard";
import { composeCaption } from "@/lib/post/caption";
import { researchNotes, type ResearchNotes } from "@/lib/ai/schemas";
import { extractJson } from "@/lib/ai/client";
import { aiConfig } from "@/lib/ai/config";

const art = (o: Partial<Article> = {}): Article => ({
  id: "g-x", title: "Council approves new student housing plan", dek: "Officials said the plan would add several hundred beds near the main campus next year.", summary: "A summary.",
  blocks: [{ t: "p", text: "The city council voted on Tuesday to approve a plan that would add several hundred purpose built beds near the main campus." }],
  source: "The Guardian", sourceUrl: "https://example.com/a", pillar: "accommodation", market: "UK", publishedAt: new Date().toISOString(), readingTime: 3, weight: 5, corroborating: 1,
  claims: [], factStatus: "unverified", tags: [], related: [], kind: "news", ...o,
});
const notes = (o: Partial<ResearchNotes> = {}): ResearchNotes => researchNotes.parse({
  usable: true, sources: [{ publisher: "ONS", url: "https://ons.gov.uk/x", tier: 1, eventDate: new Date().toISOString().slice(0, 10) }],
  facts: [{ text: "5,000 beds under construction", status: "under-construction", sourceUrl: "https://ons.gov.uk/x" }],
  rubric: { relevance: 3, usefulness: 2, sourceStrength: 2, recency: 2, distinctiveness: 1, reasoning: "r" }, ...o,
});

describe("Guardian text guard", () => {
  it("sends headline-level data only while processing is off", () => {
    const m = toModelInput(art(), false);
    expect(Object.keys(m).sort()).toEqual(["headline", "id", "market", "pillar", "publishedAt", "publisher", "url"]);
    expect(JSON.stringify(m)).not.toContain("several hundred");
  });
  it("blocks a prompt containing Guardian body or trail text", () => {
    expect(() => assertNoGuardianText("please use: voted on Tuesday to approve a plan that would add", [art()])).toThrow(/blocked/);
    expect(() => assertNoGuardianText("Council approves new student housing plan", [art()])).not.toThrow();
  });
  it("defaults GUARDIAN_AI_PROCESSING to false", () => { expect(aiConfig({} as NodeJS.ProcessEnv).guardianAiProcessing).toBe(false); });
});

describe("SOP scoring", () => {
  it("clamps model scores and caps source strength and recency", () => {
    const s = scoreNotes(notes({ sources: [{ publisher: "Blog", url: "https://b.com", tier: 3, publishedAt: "2020-01-01", title: "", eventDate: "", confirms: "" }], rubric: { relevance: 9, usefulness: 9, sourceStrength: 2, recency: 2, distinctiveness: 5, reasoning: "" } }), "2020-01-01");
    expect(s.breakdown).toMatchObject({ relevance: 3, usefulness: 2, sourceStrength: 0, recency: 0, distinctiveness: 1, total: 6 });
  });
  it("a story below 7 is not auto-selected; a recorded official exception is", () => {
    const low = scoreNotes(notes({ rubric: { relevance: 2, usefulness: 1, sourceStrength: 2, recency: 1, distinctiveness: 0, reasoning: "" } }), "2020-01-01");
    expect(passes(low).pass).toBe(false);
    const off = scoreNotes(notes({ rubric: { relevance: 2, usefulness: 1, sourceStrength: 2, recency: 1, distinctiveness: 0, reasoning: "" }, highPriorityOfficial: true, officialReason: "Visa rule change" }), "2020-01-01");
    expect(passes(off)).toMatchObject({ pass: true, exception: true });
    expect(passes(scoreNotes(notes({ highPriorityOfficial: true, officialReason: "" , rubric: { relevance: 1, usefulness: 0, sourceStrength: 0, recency: 0, distinctiveness: 0, reasoning: "" } }), "2020-01-01")).pass).toBe(false);
  });
  it("recency from dates", () => { const n = new Date("2026-12-12"); expect(recencyPoints("2026-12-11", n)).toBe(2); expect(recencyPoints("2026-12-01", n)).toBe(1); expect(recencyPoints("2026-01-01", n)).toBe(0); });
});

describe("selection", () => {
  const c = (id: string, market: "UK" | "AU", total: number) => ({ id, market, total, publishedAt: "2026-12-01", exception: false });
  it("picks at most 5 with a market mix, fewer if fewer pass", () => {
    const r = selectStories([c("a", "UK", 10), c("b", "UK", 9), c("c", "UK", 9), c("d", "AU", 8), c("e", "AU", 7), c("f", "UK", 7)]);
    expect(r).toHaveLength(5); expect(r.slice(0, 4).map((x) => x.id)).toEqual(["a", "b", "d", "e"]);
    expect(selectStories([c("a", "UK", 8)])).toHaveLength(1);
  });
});

describe("caption and lint", () => {
  const pkg = { workingTitle: "t", audience: "a", objective: "o", format: "f", hook: "Finding a home abroad is hard.", story: "A new report looks at student beds.", facts: "About 5,000 beds are under construction.", conclusion: "Rents could be affected if demand holds.", advertise: APPROVED_MESSAGE,
    sourceLine: { publisher: "ONS", url: "https://ons.gov.uk/x", date: "2026-12-10" }, hashtags: ["student housing", "#UK"], keyFacts: [], caveats: [], verificationNotes: "", creativeDirection: "", altText: "", cta: "" };
  const claims = [{ text: "5,000 beds under construction", status: "under-construction" as const }];
  it("composes without labels, drops advertise when claims are off", () => {
    const c = composeCaption(pkg, false);
    expect(c).not.toMatch(/^(Hook|Story|Facts|Conclusion|Advertise)\b/m); expect(c).not.toContain("IVYHUTS"); expect(c).toContain("#studenthousing");
  });
  it("passes a clean caption", () => { expect(lintCaption({ caption: composeCaption(pkg, true), sourceUrl: pkg.sourceLine.url, sourceDate: "2026-12-10", claims, companyClaimsAllowed: true })).toEqual([]); });
  it("catches each rule", () => {
    const rules = (caption: string, extra = {}) => lintCaption({ caption, sourceUrl: "https://x.com", sourceDate: "d", claims, companyClaimsAllowed: false, ...extra }).map((i) => i.rule);
    expect(rules("This is a game-changer.")).toContain("banned-word");
    expect(rules("Hi", { sourceUrl: undefined })).toContain("missing-source");
    expect(rules("Hi", { sourceDate: undefined })).toContain("missing-date");
    expect(rules("Some 9,999 beds.")).toContain("figure-not-in-claims");
    expect(rules("5,000 beds exist.")).toContain("unlabelled-forecast");
    expect(rules("Rents will rise next year.")).toContain("unconditional-rent");
    expect(rules("Rents could rise if demand grows.")).not.toContain("unconditional-rent");
    expect(rules("PBSA is growing.")).toContain("pbsa-undefined");
    expect(rules("IVYHUTS is the best.")).toContain("company-claim");
    expect(rules("There is a shortage of beds.")).toContain("supply-without-demand");
    expect(rules("one two three four five six seven eight nine", { sourceTexts: ["x two three four five six seven eight nine y"] })).toContain("copied-passage");
  });
  it("company message only when the flag is on and exact", () => {
    const ok = lintCaption({ caption: APPROVED_MESSAGE, sourceUrl: "https://x.com", sourceDate: "d", claims: [], companyClaimsAllowed: true });
    expect(ok.map((i) => i.rule)).not.toContain("company-claim");
    expect(lintCaption({ caption: APPROVED_MESSAGE, sourceUrl: "https://x.com", sourceDate: "d", claims: [], companyClaimsAllowed: false }).map((i) => i.rule)).toContain("company-claim");
  });
});

describe("model reply parsing", () => {
  it("extracts JSON from fenced or prefixed text and rejects junk", () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 }); expect(extractJson('Here: {"a":2}')).toEqual({ a: 2 });
    expect(() => extractJson("nothing")).toThrow();
  });
});

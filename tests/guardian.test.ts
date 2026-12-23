import { describe, expect, it, vi } from "vitest";
import { GuardianClient, GuardianError } from "@/lib/news/guardian/client";
import { GuardianProvider } from "@/lib/news/guardian/provider";
import { fromAppId, htmlToBlocks, normalise, thumbnailSet, toAppId, decodeEntities } from "@/lib/news/guardian/normalise";
import { classify, isRelevant } from "@/lib/news/classify";
import { isExpired, stripExpired } from "@/lib/news/expiry";
import { allQueries } from "@/lib/news/guardian/queries";

const KEY = "SECRET-KEY-123";
const ok = (results: unknown[] = [], extra: object = {}) => new Response(JSON.stringify({ response: { status: "ok", total: results.length, pages: 1, results, ...extra } }), { status: 200, headers: { "content-type": "application/json" } });
const res = (id: string, title: string, over: object = {}) => ({ id, sectionId: "education", sectionName: "Education", webPublicationDate: "2026-12-11T08:00:00Z", webTitle: title, webUrl: `https://www.theguardian.com/${id}`, fields: { trailText: "Student rents rise", body: "<p>First &amp; second.</p><h2>Head</h2><ul><li>A</li><li>B</li></ul>", wordcount: "460", thumbnail: "https://media.guim.co.uk/abc/0_0_2000_1200/500.jpg" }, tags: [{ id: "x", webTitle: "Students" }], ...over });
const mk = (fetchImpl: typeof fetch, o: object = {}) => new GuardianClient({ apiKey: KEY, fetchImpl, sleep: async () => {}, ...o });

describe("client", () => {
  it("retries 429 then succeeds and reports no crash", async () => {
    const f = vi.fn().mockResolvedValueOnce(new Response("", { status: 429, headers: { "retry-after": "1" } })).mockResolvedValueOnce(ok([res("a/b", "T")]));
    const sleep = vi.fn(async () => {});
    const c = mk(f as unknown as typeof fetch, { sleep });
    const r = await c.search({ q: "x" });
    expect(r.results).toHaveLength(1); expect(f).toHaveBeenCalledTimes(2); expect(sleep).toHaveBeenCalledWith(1000);
  });
  it("retries 5xx with exponential backoff, then gives a clear error", async () => {
    const f = vi.fn(async () => new Response("", { status: 503 }));
    const sleep = vi.fn(async () => {});
    const c = mk(f as unknown as typeof fetch, { sleep, maxRetries: 2 });
    await expect(c.search({ q: "x" })).rejects.toMatchObject({ kind: "server", status: 503 });
    expect(f).toHaveBeenCalledTimes(3);
    expect(sleep).toHaveBeenCalledWith(1000); expect(sleep).toHaveBeenCalledWith(2000);
  });
  it("does not retry 400, 401 or 403", async () => {
    for (const status of [400, 401, 403]) {
      const f = vi.fn(async () => new Response("", { status }));
      await expect(mk(f as unknown as typeof fetch).search({ q: "x" })).rejects.toBeInstanceOf(GuardianError);
      expect(f).toHaveBeenCalledTimes(1);
    }
  });
  it("never leaks the API key into errors", async () => {
    const f = vi.fn(async () => { throw new Error(`boom for ?api-key=${KEY}`); });
    let msg = "";
    await mk(f as unknown as typeof fetch, { maxRetries: 0 }).search({ q: "x" }).catch((x: Error) => { msg = x.message; });
    expect(msg).not.toBe("");
    expect(msg).not.toContain(KEY);
  });
  it("treats status !== ok as an error", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ response: { status: "error", message: "bad" } }), { status: 200 }));
    await expect(mk(f as unknown as typeof fetch).search({ q: "x" })).rejects.toThrow(/bad/);
  });
  it("caches identical requests and enforces the daily budget", async () => {
    const f = vi.fn(async () => ok([]));
    const c = mk(f as unknown as typeof fetch, { dailyBudget: 2 });
    await c.search({ q: "a" }); await c.search({ q: "a" });
    expect(f).toHaveBeenCalledTimes(1);
    await c.search({ q: "b" });
    await expect(c.search({ q: "c" })).rejects.toMatchObject({ kind: "budget" });
    expect(c.quota.remaining).toBe(0);
  });
  it("spaces request starts by the minimum interval", async () => {
    let t = 0; const starts: number[] = [];
    const f = vi.fn(async () => { starts.push(t); return ok([]); });
    const c = mk(f as unknown as typeof fetch, { now: () => t, sleep: async (ms: number) => { t += ms; } });
    await Promise.all([c.search({ q: "a" }), c.search({ q: "b" }), c.search({ q: "c" })]);
    expect(starts[1] - starts[0]).toBeGreaterThanOrEqual(1000); expect(starts[2] - starts[1]).toBeGreaterThanOrEqual(1000);
  });
});

describe("normalise", () => {
  it("round-trips ids with slashes", () => { const id = "education/2026/dec/11/some-story"; expect(toAppId(id)).not.toContain("/"); expect(fromAppId(toAppId(id))).toBe(id); });
  it("turns HTML into typed blocks and decodes entities, never keeping markup", () => {
    const b = htmlToBlocks('<p>Rent &amp; <a href="x">bills</a> &#163;5</p><h2>Head</h2><blockquote>Said &ldquo;hi&rdquo;</blockquote><ul><li>A</li><li>B</li></ul><script>alert(1)</script>');
    expect(b).toEqual([{ t: "p", text: "Rent & bills £5" }, { t: "h", text: "Head" }, { t: "quote", text: "Said “hi”" }, { t: "list", items: ["A", "B"] }]);
    expect(decodeEntities("&amp;lt;")).toBe("&lt;");
  });
  it("chooses thumbnail widths that never exceed the crop", () => {
    expect(thumbnailSet("https://m/0_0_2000_1200/500.jpg")?.src).toMatch(/\/1000\.jpg$/);
    expect(thumbnailSet("https://m/0_0_800_600/500.jpg")?.src).toMatch(/\/800\.jpg$/);
    expect(thumbnailSet("https://m/0_0_600_400/500.jpg")?.src).toMatch(/\/500\.jpg$/);
    expect(thumbnailSet("https://m/other.jpg")).toBeNull();
  });
  it("builds an attributed, expiring article with our own summary", () => {
    const now = new Date("2026-12-12T00:00:00Z");
    const a = normalise(res("education/x", "Student rents rise in London") as never, { now, ttlHours: 24, showImages: false });
    expect(a.sourceUrl).toContain("theguardian.com"); expect(a.attribution).toMatch(/Guardian/);
    expect(a.summary).not.toContain("Student rents rise"); expect(a.image).toBeUndefined();
    expect(a.contentExpiresAt).toBe("2026-12-13T00:00:00.000Z");
  });
});

describe("classify", () => {
  it("tags a market only when text or tags support it", () => {
    expect(classify({ title: "Rents rise for students in Singapore" }).market).toBe("SG");
    expect(classify({ title: "Rents rise for students" }).market).toBe("GLOBAL");
    expect(classify({ title: "Rents rise", sectionId: "australia-news" }).market).toBe("AU");
  });
  it("picks pillars and filters irrelevant stories", () => {
    expect(classify({ title: "New PBSA beds open for students" }).pillar).toBe("accommodation");
    expect(classify({ title: "Overseas students face new student visa rules" }).pillar).toBe("international");
    expect(isRelevant("Celebrity chef opens restaurant")).toBe(false);
  });
});

describe("expiry", () => {
  it("removes upstream text and images after the TTL but keeps headline, link and summary", () => {
    const a = normalise(res("education/x", "Student rents rise") as never, { now: new Date("2026-12-12T00:00:00Z"), ttlHours: 24, showImages: true });
    expect(a.blocks.length).toBeGreaterThan(0); expect(a.image).toBeDefined();
    const later = new Date("2026-12-13T00:00:01Z");
    expect(isExpired(a, later)).toBe(true);
    const s = stripExpired(a, later);
    expect(s.blocks).toEqual([]); expect(s.dek).toBe(""); expect(s.image).toBeUndefined();
    expect([s.title, s.sourceUrl, s.summary]).toEqual([a.title, a.sourceUrl, a.summary]);
    expect(stripExpired(a, new Date("2026-12-12T01:00:00Z"))).toBe(a);
  });
});

describe("provider", () => {
  const now = new Date("2026-12-12T03:00:00Z");
  it("throws, and never falls back to demo, when every query fails", async () => {
    const f = vi.fn(async (u: URL | string) => String(u).includes("/sections") ? ok([{ id: "education" }]) : new Response("", { status: 401 }));
    const p = new GuardianProvider(mk(f as unknown as typeof fetch), { now });
    await expect(p.getEdition("2026-12-12")).rejects.toThrow(/Every Guardian query failed/);
  });
  it("survives partial failures, links each story to the original and skips unknown sections", async () => {
    let n = 0;
    const f = vi.fn(async (u: URL | string) => {
      const s = String(u);
      if (s.includes("/sections")) return ok([{ id: "education" }]);
      n++; if (n % 3 === 0) return new Response("", { status: 400 });
      return ok([res(`education/s${n}`, `Student housing rents rise in London ${n}`), res("culture/x", "Celebrity chef opens restaurant", { fields: { trailText: "A new menu" }, tags: [] })]);
    });
    const e = await new GuardianProvider(mk(f as unknown as typeof fetch), { now }).getEdition("2026-12-12");
    const arts = Object.values(e.articles);
    expect(e.demo).toBe(false); expect(arts.length).toBeGreaterThan(0);
    expect(arts.every((a) => a.sourceUrl?.startsWith("https://www.theguardian.com/"))).toBe(true);
    expect(e.rejected.some((r) => /Celebrity/.test(r.title))).toBe(true);
    expect(e.notes.join(" ")).toMatch(/Sections not found/);
  });
  it("plans pillar and market queries", () => { expect(allQueries().length).toBe(14); });
});

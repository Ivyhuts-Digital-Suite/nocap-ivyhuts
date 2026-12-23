import { describe, expect, it, beforeEach } from "vitest";
import os from "node:os"; import path from "node:path"; import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { makeDb, migrateDb, type Db } from "@/lib/db/client";
import { persistEdition, loadStoredEdition, listEditions, priorTitles, searchArchive } from "@/lib/db/editions";
import { cleanupExpired } from "@/lib/db/cleanup";
import { loadQueries, updateQuery } from "@/lib/db/queries";
import { storyContent, auditLog, users } from "@/lib/db/schema";
import { buildEdition } from "@/lib/edition/build";
import { normalise } from "@/lib/news/guardian/normalise";
import { DemoProvider } from "@/lib/news/demo";
import { authenticate, createUser } from "@/lib/auth/users";
import { signSession, verifySession, safeNext, COOKIE } from "@/lib/auth/session";
import { passwordProblem } from "@/lib/auth/password";
import { requireCron } from "@/lib/security/cron";
import { proxy } from "@/proxy";
import { eq } from "drizzle-orm";

const NOW = new Date("2026-12-12T03:00:00Z");
const g = (id: string, title: string, over: object = {}) => ({ id, sectionId: "education", sectionName: "Education", webPublicationDate: "2026-12-11T08:00:00Z", webTitle: title, webUrl: `https://www.theguardian.com/${id}`, fields: { trailText: "Student rents rise in London", body: "<p>Body text one.</p><p>Body two.</p>", wordcount: "300" }, tags: [{ id: "t", webTitle: "Students" }], ...over });
const liveEdition = (date = "2026-12-12") => buildEdition({
  date, now: NOW, demo: false, notes: ["n1"], rejected: [{ title: "Celebrity chef", reason: "No clear connection" }],
  articles: [g("education/a", "Student housing rents rise in London"), g("education/b", "Overseas students face new student visa rules"), g("money/c", "Tenants and landlords: deposit rules for 100% of renters")]
    .map((r) => normalise(r as never, { now: NOW, ttlHours: 24, showImages: false })),
});
let db: Db;
beforeEach(async () => { db = makeDb(`file:${path.join(os.tmpdir(), `ivy-test-${crypto.randomUUID()}.db`)}`).db; await migrateDb(db); });

describe("archive", () => {
  it("stores an edition and rebuilds it with links, summaries and attribution", async () => {
    const e = liveEdition(); await persistEdition(db, e);
    const back = await loadStoredEdition(db, "2026-12-12", new Date("2026-12-12T05:00:00Z"));
    expect(back).not.toBeNull();
    expect(Object.keys(back!.articles).sort()).toEqual(Object.keys(e.articles).sort());
    const a = Object.values(back!.articles)[0];
    expect(a.sourceUrl).toContain("theguardian.com"); expect(a.blocks.length).toBeGreaterThan(0); expect(a.attribution).toMatch(/Guardian/);
    expect(back!.variant).toBe(e.variant); expect(back!.rejected).toEqual(e.rejected);
    expect(await listEditions(db)).toEqual([{ date: "2026-12-12", stories: 3 }]);
  });
  it("never stores demo editions", async () => {
    await persistEdition(db, await new DemoProvider().getEdition("2026-12-12"));
    expect(await listEditions(db)).toEqual([]);
  });
  it("after the TTL the text and images are deleted but the archive still works", async () => {
    await persistEdition(db, liveEdition());
    expect((await db.select().from(storyContent)).length).toBe(3);
    expect(await cleanupExpired(db, new Date("2026-12-12T02:00:00Z"))).toBe(0);
    expect(await cleanupExpired(db, new Date("2026-12-13T03:00:01Z"))).toBe(3);
    expect((await db.select().from(storyContent)).length).toBe(0);
    const back = await loadStoredEdition(db, "2026-12-12", new Date("2026-12-14T00:00:00Z"));
    const arts = Object.values(back!.articles);
    expect(arts).toHaveLength(3);
    expect(arts.every((a) => a.blocks.length === 0 && a.dek === "" && !a.image)).toBe(true);
    expect(arts.every((a) => a.title && a.sourceUrl && a.summary)).toBe(true);
    expect(back!.notes.join(" ")).toMatch(/Archive: Guardian text and images expire/);
  });
  it("hides expired text even before the cleanup job has run", async () => {
    await persistEdition(db, liveEdition());
    const back = await loadStoredEdition(db, "2026-12-12", new Date("2026-12-20T00:00:00Z"));
    expect(Object.values(back!.articles).every((a) => a.blocks.length === 0)).toBe(true);
  });
  it("lists earlier titles for dedupe and searches the archive safely", async () => {
    await persistEdition(db, liveEdition("2026-12-10"));
    expect((await priorTitles(db, "2026-12-12")).length).toBe(3);
    expect(await priorTitles(db, "2026-12-10")).toEqual([]);
    expect((await searchArchive(db, "visa")).length).toBe(1);
    expect((await searchArchive(db, "100%")).length).toBe(1);
    expect(await searchArchive(db, "%")).toHaveLength(1); // % is literal, not a wildcard: only the title containing "%" matches
  });
});

describe("query plan", () => {
  it("seeds from code once and keeps edits", async () => {
    expect((await loadQueries(db)).length).toBe(14);
    await updateQuery(db, "rental", { q: "rent AND students", enabled: false });
    const plan = await loadQueries(db);
    expect(plan.length).toBe(13); expect(plan.find((p) => p.id === "rental")).toBeUndefined();
  });
});

describe("auth", () => {
  it("hashes passwords and authenticates", async () => {
    await createUser(db, { email: "A@Example.com", name: "Ann", password: "correct horse battery", role: "editor" });
    const row = (await db.select().from(users))[0];
    expect(row.passwordHash).not.toContain("correct horse"); expect(row.email).toBe("a@example.com");
    expect(await authenticate(db, "a@example.com", "correct horse battery")).toMatchObject({ name: "Ann", role: "editor" });
    expect(await authenticate(db, "a@example.com", "wrong password!!")).toBeNull();
    expect(await authenticate(db, "nobody@example.com", "whatever whatever")).toBeNull();
    const fails = await db.select().from(auditLog).where(eq(auditLog.action, "login_failed"));
    expect(fails.length).toBe(2);
    await db.update(users).set({ disabled: true });
    expect(await authenticate(db, "a@example.com", "correct horse battery")).toBeNull();
  });
  it("rejects weak passwords", () => { expect(passwordProblem("short")).toBeTruthy(); expect(passwordProblem("long enough password")).toBeNull(); });
  it("signs sessions, rejects tampering and expiry", () => {
    const secret = "unit-test-secret-0123456789";
    const t = signSession({ sub: "u1", role: "admin", name: "A" }, 1_000_000, secret);
    expect(verifySession(t, 1_000_500, secret)?.sub).toBe("u1");
    expect(verifySession(t + "x", 1_000_500, secret)).toBeNull();
    expect(verifySession(t, 1_000_500, "another-secret-0123456789")).toBeNull();
    expect(verifySession(t, 1_000_000 + 9 * 3600_000, secret)).toBeNull();
    const [body, sig] = t.split("."); const forged = Buffer.from(JSON.stringify({ sub: "u1", role: "admin", name: "A", exp: 9999999999 })).toString("base64url");
    expect(verifySession(`${forged}.${sig}`, 1_000_500, secret)).toBeNull(); void body;
    expect(verifySession(undefined)).toBeNull();
  });
  it("only allows same-site relative next paths", () => {
    expect(safeNext("/edition/2026-12-12?page=2")).toBe("/edition/2026-12-12?page=2");
    for (const bad of ["//evil.com", "https://evil.com", "/\\evil.com", "javascript:alert(1)", "", null, undefined]) expect(safeNext(bad as string)).toBe("/");
  });
});

describe("proxy: login on every page and route", () => {
  const url = (p: string, init: ConstructorParameters<typeof NextRequest>[1] = {}) => new NextRequest(`http://localhost:3000${p}`, { ...init, headers: { "user-agent": "Mozilla/5.0", ...(init.headers as object) } });
  const cookie = () => ({ cookie: `${COOKIE}=${signSession({ sub: "u", role: "writer", name: "W" })}` });
  it("redirects anonymous pages to /login with a next target", () => {
    const r = proxy(url("/edition?x=1")); expect(r.status).toBe(307);
    const loc = new URL(r.headers.get("location")!); expect(loc.pathname).toBe("/login"); expect(loc.searchParams.get("next")).toBe("/edition?x=1");
  });
  it("returns 401 JSON for anonymous API calls and lets public routes through", () => {
    expect(proxy(url("/api/runs")).status).toBe(401);
    expect(proxy(url("/login")).status).toBe(200);
    expect(proxy(url("/api/cron/daily")).status).toBe(200);
    expect(proxy(url("/api/auth/me")).status).toBe(401);
  });
  it("lets a signed-in user through and enforces origin on writes", () => {
    expect(proxy(url("/", { headers: cookie() })).status).toBe(200);
    expect(proxy(url("/api/runs", { method: "POST", headers: cookie() })).status).toBe(403);
    expect(proxy(url("/api/runs", { method: "POST", headers: { ...cookie(), origin: "http://localhost:3000" } })).status).toBe(200);
    expect(proxy(url("/api/runs", { method: "POST", headers: { ...cookie(), origin: "http://evil.com" } })).status).toBe(403);
  });
  it("404s scanner paths", () => { expect(proxy(url("/wp-login.php")).status).toBe(404); expect(proxy(url("/.env")).status).toBe(404); });
  it("a forged cookie is not accepted", () => { expect(proxy(url("/", { headers: { cookie: `${COOKIE}=abc.def` } })).status).toBe(307); });
});

describe("cron secret", () => {
  const req = (h: Record<string, string> = {}) => new NextRequest("http://localhost:3000/api/cron/daily", { headers: h });
  it("is closed without a secret and checks the bearer token", () => {
    const old = process.env.CRON_SECRET;
    delete process.env.CRON_SECRET; expect(requireCron(req())!.status).toBe(503);
    process.env.CRON_SECRET = "0123456789abcdef-secret";
    expect(requireCron(req())!.status).toBe(401);
    expect(requireCron(req({ authorization: "Bearer wrong" }))!.status).toBe(401);
    expect(requireCron(req({ authorization: "Bearer 0123456789abcdef-secret" }))).toBeNull();
    process.env.CRON_SECRET = old;
  });
});

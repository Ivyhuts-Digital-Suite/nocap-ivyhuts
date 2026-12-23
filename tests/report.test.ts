import { describe, expect, it, beforeEach } from "vitest";
import os from "node:os"; import path from "node:path"; import crypto from "node:crypto";
import { makeDb, migrateDb, type Db } from "@/lib/db/client";
import { drafts, metrics, stories } from "@/lib/db/schema";
import { addDays, loadSnapshot, reportMarkdown, saveSnapshot, weekStart, weeklyReport } from "@/lib/report/weekly";
import { NextRequest } from "next/server";
import { GET as weeklyCron } from "@/app/api/cron/weekly/route";

let db: Db;
beforeEach(async () => { db = makeDb(`file:${path.join(os.tmpdir(), `ivy-test-${crypto.randomUUID()}.db`)}`).db; await migrateDb(db); });

describe("week maths", () => {
  it("Monday-based weeks", () => { expect(weekStart("2026-12-12")).toBe("2026-12-07"); expect(weekStart("2026-12-07")).toBe("2026-12-07"); expect(weekStart("2026-12-13")).toBe("2026-12-07"); expect(addDays("2026-12-07", 7)).toBe("2026-12-14"); });
});

describe("weekly report", () => {
  it("counts only this week, uses the latest engagement reading, and flags missing figures", async () => {
    const mk = (id: string, over: object) => db.insert(drafts).values({ id, workingTitle: id, market: "UK", pillar: "rental", caption: "c", status: "published", createdAt: "2026-12-08T09:00:00Z", actualDate: "2026-12-09", liveUrl: "https://linkedin.com/x", ...over });
    await mk("in1", {}); await mk("in2", {});
    await mk("out", { actualDate: "2026-12-14", createdAt: "2026-12-14T09:00:00Z" }); // next week
    await db.insert(stories).values({ id: "s1", title: "t", source: "g", publishedAt: "2026-12-08T08:00:00Z", pillar: "rental", market: "UK", summary: "", scoreJson: JSON.stringify({ total: 8 }) });
    await db.insert(stories).values({ id: "s2", title: "t2", source: "g", publishedAt: "2026-12-14T08:00:00Z", pillar: "rental", market: "UK", summary: "", scoreJson: JSON.stringify({ total: 2 }) });
    await db.insert(metrics).values([{ draftId: "in1", impressions: 100, reactions: 5, recordedAt: "2026-12-10T00:00:00Z" }, { draftId: "in1", impressions: 300, reactions: 9, recordedAt: "2026-12-11T00:00:00Z" }]);
    const r = await weeklyReport(db, "2026-12-10", new Date("2026-12-12"));
    expect(r.published.map((p) => p.id).sort()).toEqual(["in1", "in2"]);
    expect(r.drafts.created).toBe(2); expect(r.storiesScanned).toBe(1); expect(r.avgScore).toBe(8);
    expect(r.engagement).toMatchObject({ posts: 1, impressions: 300, reactions: 9 });
    expect(r.notes.join(" ")).toMatch(/1 published post\(s\) have no engagement/);
    expect(reportMarkdown(r)).toContain("2026-12-07 to 2026-12-13");
  });
  it("saves and reloads a snapshot", async () => {
    const r = await weeklyReport(db, "2026-12-10"); await saveSnapshot(db, r);
    expect((await loadSnapshot(db, "2026-12-07"))?.weekStart).toBe("2026-12-07"); expect(await loadSnapshot(db, "2026-11-30")).toBeNull();
  });
});

describe("weekly cron auth", () => {
  it("is closed without the secret", async () => {
    process.env.CRON_SECRET = "x".repeat(24);
    expect((await weeklyCron(new NextRequest("http://x/api/cron/weekly"))).status).toBe(401);
    delete process.env.CRON_SECRET;
    expect((await weeklyCron(new NextRequest("http://x/api/cron/weekly"))).status).toBe(503);
  });
});

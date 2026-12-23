import { describe, expect, it, beforeEach } from "vitest";
import os from "node:os"; import path from "node:path"; import crypto from "node:crypto";
import JSZip from "jszip";
import { makeDb, migrateDb, type Db } from "@/lib/db/client";
import { assets, stories } from "@/lib/db/schema";
import { act, createBlankDraft, editDraft, getDraft } from "@/lib/review/store";
import { canUploadCreative, CHECKLIST, contentHash, transition } from "@/lib/review/workflow";
import { currentCreative, saveCreative, sniff } from "@/lib/review/creative";
import { loadExportDraft } from "@/lib/export/draft";
import { draftHtml } from "@/lib/export/html";
import { buildDocx } from "@/lib/export/docx";
import { editionHtml } from "@/lib/export/edition";
import { buildEdition } from "@/lib/edition/build";
import { normalise } from "@/lib/news/guardian/normalise";
import { MAX_UPLOAD } from "@/lib/security/limits";

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const ticks = Object.fromEntries(CHECKLIST.map((c) => [c.id, true]));
let db: Db;
beforeEach(async () => { db = makeDb(`file:${path.join(os.tmpdir(), `ivy-test-${crypto.randomUUID()}.db`)}`).db; await migrateDb(db); });

const approved = async () => {
  await db.insert(stories).values({ id: "g-1", title: "Council approves housing", url: "https://example.com/1", source: "ONS", publishedAt: "2026-12-11T08:00:00Z", pillar: "accommodation", market: "UK", summary: "s" });
  const id = (await createBlankDraft(db, "g-1", "w1"))!;
  await editDraft(db, id, { caption: "A short, clean caption.\n\nSource: ONS, 2026-12-11 — https://example.com/1" }, { id: "w1" });
  await act(db, id, "submit", { id: "w1", role: "writer" }, {});
  expect(await act(db, id, "approve", { id: "a1", role: "approver" }, { checklist: ticks })).toMatchObject({ ok: true });
  return id;
};

describe("designer and publisher", () => {
  it("publisher may mark posted; a plain writer may not; nobody gains approval", () => {
    const d = { status: "approved" as const, writerId: "w", caption: "c", approvedHash: contentHash({ caption: "c" }) };
    const go = (extra: string[], action: "publish" | "approve" = "publish") => transition({ action, actor: { id: "p", role: "writer", extra }, draft: d, liveUrl: "https://linkedin.com/x", lintErrors: 0 });
    expect(go(["publisher"]).ok).toBe(true); expect(go([]).ok).toBe(false); expect(go(["designer"]).ok).toBe(false); expect(go(["publisher"], "approve").ok).toBe(false);
  });
  it("only designers, or editor and above, upload creative", () => {
    expect(canUploadCreative({ role: "writer" })).toBe(false); expect(canUploadCreative({ role: "writer", extra: ["designer"] })).toBe(true); expect(canUploadCreative({ role: "editor" })).toBe(true);
  });
});

describe("creative upload", () => {
  it("decides type from the bytes", () => {
    expect(sniff(PNG)?.mime).toBe("image/png"); expect(sniff(Buffer.from("<svg onload=x>"))).toBeNull(); expect(sniff(Buffer.from("%PDF-1.7"))?.mime).toBe("application/pdf");
  });
  it("needs rights and a valid file, and withdraws an approval", async () => {
    const id = await approved();
    expect(await saveCreative(db, id, PNG, { userId: "d1", rightsConfirmed: false })).toMatchObject({ ok: false });
    expect(await saveCreative(db, id, Buffer.from("hello world"), { userId: "d1", rightsConfirmed: true })).toMatchObject({ ok: false });
    expect(await saveCreative(db, id, Buffer.alloc(MAX_UPLOAD + 1), { userId: "d1", rightsConfirmed: true })).toMatchObject({ ok: false });
    expect((await db.select().from(assets)).length).toBe(0);
    expect(await saveCreative(db, id, PNG, { userId: "d1", rightsConfirmed: true })).toEqual({ ok: true });
    const d = (await getDraft(db, id))!.draft;
    expect(d.status).toBe("in_review"); expect(d.approvedHash).toBeNull(); expect(d.designerId).toBe("d1");
    expect((await currentCreative(db, id))?.data.equals(PNG)).toBe(true);
  });
});

describe("approved export", () => {
  it("has no watermark only while the approved text is unchanged", async () => {
    const id = await approved();
    const d = (await loadExportDraft(db, id))!;
    expect(d.approvedVersion).toBe(true);
    expect(draftHtml(d)).not.toContain(">DRAFT<"); expect(draftHtml(d)).toContain("APPROVED VERSION");
    const xml = async (b: Buffer) => { const z = await JSZip.loadAsync(b); return (await Promise.all(Object.keys(z.files).filter((f) => /word\/(document|header\d*|footer\d*)\.xml/.test(f)).map((f) => z.file(f)!.async("string")))).join(""); };
    expect(await xml(await buildDocx(d))).not.toContain("DRAFT");
    await editDraft(db, id, { caption: "Changed.\n\nSource: ONS, 2026-12-11 — https://example.com/1" }, { id: "e1" });
    const after = (await loadExportDraft(db, id))!;
    expect(after.approvedVersion).toBe(false); expect(draftHtml(after)).toContain(">DRAFT<");
  });
});

describe("edition PDF page", () => {
  it("has headlines, links and our summary, never Guardian body or trail text", () => {
    const raw = { id: "education/a", sectionId: "education", sectionName: "Education", webPublicationDate: "2026-12-11T08:00:00Z", webTitle: "Student housing rents rise in London", webUrl: "https://www.theguardian.com/education/a", fields: { trailText: "TRAILSECRET students face pressure", body: "<p>BODYSECRET paragraph text.</p>", wordcount: "300" }, tags: [{ id: "t", webTitle: "Students" }] };
    const h = editionHtml(buildEdition({ date: "2026-12-12", now: new Date("2026-12-12T03:00:00Z"), articles: [normalise(raw as never, { now: new Date("2026-12-12T03:00:00Z"), ttlHours: 24, showImages: false })] }));
    expect(h).toContain("Student housing rents rise in London"); expect(h).toContain("theguardian.com/education/a");
    expect(h).not.toContain("TRAILSECRET"); expect(h).not.toContain("BODYSECRET"); expect(h).not.toMatch(/<img|<script/);
  });
});

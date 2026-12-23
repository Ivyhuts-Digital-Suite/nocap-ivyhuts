import { describe, expect, it, beforeEach } from "vitest";
import os from "node:os"; import path from "node:path"; import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { makeDb, migrateDb, type Db } from "@/lib/db/client";
import { drafts, stories, settings } from "@/lib/db/schema";
import { CHECKLIST, contentHash, transition, type DraftStatus } from "@/lib/review/workflow";
import { act, createBlankDraft, editDraft, getDraft } from "@/lib/review/store";
import { loadClaimFlags } from "@/lib/ai/pipeline";
import { claimsAllowed } from "@/lib/verify/claims-guard";

const ticks = Object.fromEntries(CHECKLIST.map((c) => [c.id, true]));
const base = { status: "in_review" as DraftStatus, writerId: "w1", caption: "Clean text.", approvedHash: null as string | null };

describe("workflow rules", () => {
  it("approver only, not the writer, checklist complete, no lint errors", () => {
    const t = (o: object) => transition({ action: "approve", actor: { id: "a1", role: "approver" }, draft: base, checklist: ticks, lintErrors: 0, ...o } as never);
    expect(t({})).toMatchObject({ ok: true, to: "approved", hash: contentHash(base) });
    expect(t({ actor: { id: "e1", role: "editor" } })).toMatchObject({ ok: false });
    expect(t({ actor: { id: "w1", role: "approver" } })).toMatchObject({ ok: false, error: expect.stringMatching(/someone else/) });
    expect(t({ checklist: { source: true } })).toMatchObject({ ok: false, error: expect.stringMatching(/Checklist/) });
    expect(t({ lintErrors: 2 })).toMatchObject({ ok: false, error: expect.stringMatching(/lint/) });
  });
  it("reasons are required, states are enforced", () => {
    expect(transition({ action: "request_changes", actor: { id: "e", role: "editor" }, draft: base, lintErrors: 0 })).toMatchObject({ ok: false });
    expect(transition({ action: "approve", actor: { id: "a", role: "approver" }, draft: { ...base, status: "draft" }, checklist: ticks, lintErrors: 0 })).toMatchObject({ ok: false });
  });
  it("publish needs the approved hash to match and a live link", () => {
    const h = contentHash(base); const ap = { ...base, status: "approved" as DraftStatus, approvedHash: h };
    const p = (d: object, liveUrl?: string) => transition({ action: "publish", actor: { id: "e", role: "editor" }, draft: { ...ap, ...d }, liveUrl, lintErrors: 0 });
    expect(p({}, "https://www.linkedin.com/posts/x")).toMatchObject({ ok: true });
    expect(p({ caption: "Changed." }, "https://www.linkedin.com/posts/x")).toMatchObject({ ok: false });
    expect(p({}, "")).toMatchObject({ ok: false });
  });
});

let db: Db;
beforeEach(async () => { db = makeDb(`file:${path.join(os.tmpdir(), `ivy-test-${crypto.randomUUID()}.db`)}`).db; await migrateDb(db); });
const seed = async () => { await db.insert(stories).values({ id: "g-1", title: "Council approves housing", url: "https://example.com/1", source: "The Guardian", publishedAt: "2026-12-11T08:00:00Z", pillar: "accommodation", market: "UK", summary: "s" }); };

describe("review store", () => {
  it("starts an empty template, approves an exact version, and withdraws approval on edit", async () => {
    await seed();
    const id = (await createBlankDraft(db, "g-1", "w1"))!;
    const d0 = (await getDraft(db, id))!.draft;
    expect(d0.caption).toContain("[Hook"); expect(d0.status).toBe("draft");

    expect((await editDraft(db, id, { caption: "A short, clean caption.\n\nSource: The Guardian, 2026-12-11 — https://example.com/1" }, { id: "w1" })).ok).toBe(true);
    expect(await act(db, id, "submit", { id: "w1", role: "writer" }, {})).toMatchObject({ ok: true, status: "in_review" });
    expect(await act(db, id, "approve", { id: "w1", role: "approver" }, { checklist: ticks })).toMatchObject({ ok: false });
    expect(await act(db, id, "approve", { id: "a1", role: "approver" }, { checklist: ticks })).toMatchObject({ ok: true, status: "approved" });
    expect((await getDraft(db, id))!.draft.approvedHash).toBeTruthy();

    await editDraft(db, id, { caption: "A different caption.\n\nSource: The Guardian, 2026-12-11 — https://example.com/1" }, { id: "e1" });
    const after = (await getDraft(db, id))!;
    expect(after.draft.status).toBe("in_review"); expect(after.draft.approvedHash).toBeNull(); expect(after.revisions.length).toBe(2);
  });
  it("blocks approval while lint errors exist (company claim with the flag off)", async () => {
    await seed(); const id = (await createBlankDraft(db, "g-1", "w1"))!;
    await editDraft(db, id, { caption: "IVYHUTS is the best place to live.\n\nSource: The Guardian, 2026-12-11 — https://example.com/1" }, { id: "w1" });
    await act(db, id, "submit", { id: "w1", role: "writer" }, {});
    const r = await act(db, id, "approve", { id: "a1", role: "approver" }, { checklist: ticks });
    expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/lint/) });
  });
  it("company claim flags default to off and are per market", async () => {
    expect(claimsAllowed(await loadClaimFlags(db), "UK")).toBe(false);
    await db.insert(settings).values({ key: "company_claims", valueJson: JSON.stringify({ UK: true }) });
    const f = await loadClaimFlags(db); expect(claimsAllowed(f, "UK")).toBe(true); expect(claimsAllowed(f, "AU")).toBe(false);
  });
  it("locks published drafts", async () => {
    await seed(); const id = (await createBlankDraft(db, "g-1", "w1"))!;
    await db.update(drafts).set({ status: "published" }).where(eq(drafts.id, id));
    expect(await editDraft(db, id, { caption: "x" }, { id: "w1" })).toMatchObject({ ok: false });
  });
});

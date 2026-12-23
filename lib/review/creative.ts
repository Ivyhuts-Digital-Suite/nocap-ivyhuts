import "server-only";
import crypto from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { assets, auditLog, drafts } from "@/lib/db/schema";
import { editDraft } from "@/lib/review/store";
import { editEffect, type DraftStatus } from "@/lib/review/workflow";
import { MAX_UPLOAD } from "@/lib/security/limits";

/** Type is decided from the file's first bytes, never from its name or the browser's claim. SVG is not accepted. */
export function sniff(b: Buffer): { mime: string; ext: string } | null {
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: "image/png", ext: "png" };
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b.length > 5 && b.subarray(0, 5).toString("latin1") === "%PDF-") return { mime: "application/pdf", ext: "pdf" };
  return null;
}

export async function saveCreative(db: Db, draftId: string, file: Buffer, o: { userId: string; rightsConfirmed: boolean; rightsNote?: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!o.rightsConfirmed) return { ok: false, error: "Confirm that IvyHuts has the rights to use this file." };
  if (file.length === 0 || file.length > MAX_UPLOAD) return { ok: false, error: `The file must be between 1 byte and ${MAX_UPLOAD / 1024 / 1024} MB.` };
  const t = sniff(file); if (!t) return { ok: false, error: "Only PNG, JPEG or PDF files are accepted." };
  const d = (await db.select().from(drafts).where(eq(drafts.id, draftId)).limit(1))[0]; if (!d) return { ok: false, error: "Draft not found." };
  if (!editEffect(d.status as DraftStatus).allowed) return { ok: false, error: `A ${d.status} draft is locked.` };
  // The path carries the content hash, so the approval hash covers the exact file.
  const ref = `asset:${crypto.createHash("sha256").update(file).digest("hex")}`;
  await db.insert(assets).values({ draftId, kind: t.mime, path: ref, data: file, filename: `creative.${t.ext}`, rightsConfirmed: true, rightsNote: o.rightsNote ?? null });
  const r = await editDraft(db, draftId, { creativeFile: ref }, { id: o.userId }, "Creative file uploaded"); if (!r.ok) return r;
  await db.update(drafts).set({ designerId: o.userId }).where(eq(drafts.id, draftId));
  await db.insert(auditLog).values({ userId: o.userId, action: "creative_uploaded", detail: `${draftId} ${ref.slice(0, 22)}` });
  return { ok: true };
}

export async function currentCreative(db: Db, draftId: string) {
  const d = (await db.select().from(drafts).where(eq(drafts.id, draftId)).limit(1))[0]; if (!d?.creativeFile) return null;
  const a = (await db.select().from(assets).where(and(eq(assets.draftId, draftId), eq(assets.path, d.creativeFile))).orderBy(desc(assets.id)).limit(1))[0];
  return a?.data ? { mime: a.kind, filename: a.filename ?? "creative", data: Buffer.from(a.data as Uint8Array) } : null;
}

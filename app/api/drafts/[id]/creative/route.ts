import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/guard";
import { canUploadCreative } from "@/lib/review/workflow";
import { currentCreative, saveCreative } from "@/lib/review/creative";
import { MAX_UPLOAD } from "@/lib/security/limits";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  const a = await requireRole("writer"); if ("denied" in a) return a.denied;
  if (!canUploadCreative(a.session)) return NextResponse.json({ error: "Uploading creative needs the designer role, or editor and above." }, { status: 403 });
  const form = await req.formData().catch(() => null); const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a file." }, { status: 400 });
  if (file.size > MAX_UPLOAD) return NextResponse.json({ error: "The file is too large." }, { status: 413 });
  const r = await saveCreative(await getDb(), (await ctx.params).id, Buffer.from(await file.arrayBuffer()), { userId: a.session.id, rightsConfirmed: form!.get("rights") === "yes", rightsNote: String(form!.get("note") ?? "").slice(0, 300) || undefined });
  return NextResponse.json(r, { status: r.ok ? 200 : 409 });
}

export async function GET(_: Request, ctx: Ctx) {
  const a = await requireRole("writer"); if ("denied" in a) return a.denied;
  const c = await currentCreative(await getDb(), (await ctx.params).id); if (!c) return NextResponse.json({ error: "No creative file." }, { status: 404 });
  return new NextResponse(new Uint8Array(c.data), { headers: { "content-type": c.mime, "content-disposition": `${c.mime === "application/pdf" ? "attachment" : "inline"}; filename="${c.filename}"`, "cache-control": "no-store", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox" } });
}

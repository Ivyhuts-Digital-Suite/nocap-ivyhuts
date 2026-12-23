import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/guard";
import { getDb } from "@/lib/db/client";
import { loadPostStory } from "@/lib/post/load";
import { stockPhoto } from "@/lib/post/photos";
import { cardHtml, usableCaption } from "@/lib/post/card";
import { NoBrowserError, renderPng } from "@/lib/export/browser";
import { currentCreative, sniff } from "@/lib/review/creative";
import { safeName } from "@/lib/export/draft";
import { MAX_UPLOAD } from "@/lib/security/limits";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
type Ctx = { params: Promise<{ id: string }> };
const asData = (mime: string, b: Buffer) => `data:${mime};base64,${b.toString("base64")}`;

async function build(req: Request, ctx: Ctx, photo?: string) {
  const url = new URL(req.url); const date = url.searchParams.get("date") ?? undefined;
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: "Bad date." }, { status: 400 });
  const s = await loadPostStory(decodeURIComponent((await ctx.params).id), date);
  if (!s) return NextResponse.json({ error: "That story is not in the edition." }, { status: 404 });
  let img = photo;
  if (!img && s.draft) { const c = await currentCreative(await getDb(), s.draft.id); if (c && c.mime.startsWith("image/")) img = asData(c.mime, c.data); }
  const illustrative = !img;
  if (!img) img = await stockPhoto(s.article.pillar, s.article.id);
  const headline = usableCaption(s.draft?.caption) ? s.draft!.workingTitle : undefined;
  try {
    const png = await renderPng(cardHtml(s.article, { headline, photo: img, illustrative }), { width: 1080, height: 1350 });
    const name = `ivyhuts-linkedin-${s.date}-${safeName(s.article.title)}${s.article.demo ? "-DEMO" : ""}.png`;
    return new NextResponse(new Uint8Array(png), { headers: { "content-type": "image/png", "content-disposition": `${url.searchParams.has("download") || photo ? "attachment" : "inline"}; filename="${name}"`, "cache-control": "no-store", "x-content-type-options": "nosniff" } });
  } catch (e) {
    return e instanceof NoBrowserError ? NextResponse.json({ error: e.message }, { status: 501 }) : (console.error("post image failed", e), NextResponse.json({ error: "The post image could not be built.", detail: String((e as Error)?.message ?? e).slice(0, 600) }, { status: 500 }));
  }
}

export async function GET(req: Request, ctx: Ctx) {
  const a = await requireRole("writer"); if ("denied" in a) return a.denied;
  return build(req, ctx);
}
/** Same image with a photo of your own. The photo is used once and not stored. */
export async function POST(req: Request, ctx: Ctx) {
  const a = await requireRole("writer"); if ("denied" in a) return a.denied;
  const form = await req.formData().catch(() => null); const file = form?.get("photo");
  if (!(file instanceof File) || form!.get("rights") !== "yes") return NextResponse.json({ error: "Choose a photo and confirm you have the right to use it." }, { status: 400 });
  if (file.size > MAX_UPLOAD) return NextResponse.json({ error: "The photo is larger than 4 MB." }, { status: 413 });
  const bytes = Buffer.from(await file.arrayBuffer()); const t = sniff(bytes);
  if (!t || !t.mime.startsWith("image/")) return NextResponse.json({ error: "Only PNG or JPEG photos." }, { status: 415 });
  return build(req, ctx, asData(t.mime, bytes));
}

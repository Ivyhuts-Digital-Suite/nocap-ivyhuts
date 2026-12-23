import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/guard";
import { drafts, metrics } from "@/lib/db/schema";

export const dynamic = "force-dynamic";
const int = z.number().int().min(0).max(1_000_000_000).nullable().optional();
const body = z.object({ impressions: int, reactions: int, comments: int, reposts: int, linkClicks: int, enquiries: int }).strict();
/** Engagement is typed in by a person from LinkedIn. Editor and above, published drafts only. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await requireRole("editor"); if ("denied" in a) return a.denied;
  const p = body.safeParse(await req.json().catch(() => null)); if (!p.success) return NextResponse.json({ error: "Whole numbers only." }, { status: 400 });
  const db = await getDb(); const id = (await ctx.params).id;
  const d = (await db.select().from(drafts).where(eq(drafts.id, id)).limit(1))[0];
  if (!d) return NextResponse.json({ error: "Draft not found." }, { status: 404 });
  if (d.status !== "published") return NextResponse.json({ error: "Only posted drafts take engagement figures." }, { status: 409 });
  await db.insert(metrics).values({ draftId: id, ...p.data, recordedBy: a.session.id });
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/guard";
import { editDraft } from "@/lib/review/store";

export const dynamic = "force-dynamic";
const edit = z.object({
  caption: z.string().max(6000).optional(), workingTitle: z.string().max(300).optional(), creativeDirection: z.string().max(3000).optional(),
  altText: z.string().max(1000).optional(), cta: z.string().max(500).optional(), plannedDate: z.string().max(40).optional(), note: z.string().max(500).optional(),
}).strict();
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await requireRole("writer"); if ("denied" in a) return a.denied;
  const p = edit.safeParse(await req.json().catch(() => null)); if (!p.success) return NextResponse.json({ error: "Invalid fields." }, { status: 400 });
  const { note, ...fields } = p.data;
  const r = await editDraft(await getDb(), (await ctx.params).id, fields, a.session, note);
  return NextResponse.json(r, { status: r.ok ? 200 : 409 });
}

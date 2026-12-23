import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/guard";
import { act, addComment } from "@/lib/review/store";

export const dynamic = "force-dynamic";
const body = z.object({
  action: z.enum(["submit", "request_changes", "approve", "reject", "hold", "reopen", "publish", "comment"]),
  comment: z.string().max(2000).optional(), liveUrl: z.string().max(500).optional(), checklist: z.record(z.string(), z.boolean()).optional(),
}).strict();
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await requireRole("writer"); if ("denied" in a) return a.denied;
  const p = body.safeParse(await req.json().catch(() => null)); if (!p.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const db = await getDb(); const id = (await ctx.params).id;
  if (p.data.action === "comment") {
    if (!p.data.comment?.trim()) return NextResponse.json({ error: "Write a comment first." }, { status: 400 });
    await addComment(db, id, a.session.id, p.data.comment.trim()); return NextResponse.json({ ok: true });
  }
  const r = await act(db, id, p.data.action, a.session, p.data);
  return NextResponse.json(r, { status: r.ok ? 200 : 409 });
}

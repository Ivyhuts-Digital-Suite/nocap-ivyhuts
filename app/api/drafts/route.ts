import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/guard";
import { createBlankDraft } from "@/lib/review/store";

export const dynamic = "force-dynamic";
/** Starts an empty caption template for a stored story. */
export async function POST(req: Request) {
  const a = await requireRole("writer"); if ("denied" in a) return a.denied;
  const body = z.object({ storyId: z.string().min(1).max(300) }).safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "storyId is required." }, { status: 400 });
  const id = await createBlankDraft(await getDb(), body.data.storyId, a.session.id);
  return id ? NextResponse.json({ id }) : NextResponse.json({ error: "That story is not stored. Demo stories cannot be drafted." }, { status: 404 });
}

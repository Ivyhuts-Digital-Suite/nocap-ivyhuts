import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/guard";
import { runStatus, startRun } from "@/lib/runs";

export const dynamic = "force-dynamic";
export async function GET() {
  const a = await requireRole("writer"); if ("denied" in a) return a.denied;
  return NextResponse.json(await runStatus(await getDb()));
}
export async function POST() {
  const a = await requireRole("editor"); if ("denied" in a) return a.denied;
  const r = await startRun(await getDb(), a.session.id);
  return NextResponse.json(r, { status: !r.started ? 409 : r.ok ? 200 : 502 });
}

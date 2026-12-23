import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db/client";
import { requireCron } from "@/lib/security/cron";
import { startRun } from "@/lib/runs";

export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const denied = requireCron(req); if (denied) return denied;
  const r = await startRun(await getDb(), "cron");
  return NextResponse.json(r, { status: !r.started ? 409 : r.ok ? 200 : 502 });
}
export const GET = POST;
export const maxDuration = 300;

import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db/client";
import { requireCron } from "@/lib/security/cron";
import { cleanupExpired } from "@/lib/db/cleanup";

export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const denied = requireCron(req); if (denied) return denied;
  return NextResponse.json({ deleted: await cleanupExpired(await getDb()) });
}
export const GET = POST;

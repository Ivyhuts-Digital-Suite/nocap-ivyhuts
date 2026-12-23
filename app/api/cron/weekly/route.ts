import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db/client";
import { requireCron } from "@/lib/security/cron";
import { addDays, saveSnapshot, weekStart, weeklyReport } from "@/lib/report/weekly";

export const dynamic = "force-dynamic";
/** Run early on Monday: saves a snapshot of the week that just ended. */
export async function POST(req: NextRequest) {
  const denied = requireCron(req); if (denied) return denied;
  const db = await getDb(); const prev = addDays(weekStart(new Date()), -7);
  const r = await weeklyReport(db, prev); await saveSnapshot(db, r);
  return NextResponse.json({ saved: r.weekStart, published: r.published.length, drafts: r.drafts.created });
}
export const GET = POST;

import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/guard";
import { listDrafts } from "@/lib/review/store";
import { toCsv } from "@/lib/export/csv";

export const dynamic = "force-dynamic";
/** Tracker fields from SOP section 13. Editor and above. */
const COLS = ["id", "working_title", "pillar", "audience", "market", "objective", "format", "source_publisher", "source_url", "source_published_at", "status", "planned_date", "actual_date", "live_url", "writer_id", "reviewer_id", "approver_id", "corrections_or_reason", "alt_text", "cta", "updated_at"];
export async function GET() {
  const a = await requireRole("editor"); if ("denied" in a) return a.denied;
  const rows = (await listDrafts(await getDb())).map((d) => ({ id: d.id, working_title: d.workingTitle, pillar: d.pillar, audience: d.audience, market: d.market, objective: d.objective, format: d.format, source_publisher: d.sourcePublisher, source_url: d.sourceUrl, source_published_at: d.sourcePublishedAt, status: d.status, planned_date: d.plannedDate, actual_date: d.actualDate, live_url: d.liveUrl, writer_id: d.writerId, reviewer_id: d.reviewerId, approver_id: d.approverId, corrections_or_reason: d.correctionsOrReason, alt_text: d.altText, cta: d.cta, updated_at: d.updatedAt }));
  return new NextResponse(toCsv(COLS, rows), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="ivyhuts-tracker.csv"', "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}

import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/guard";
import { weeklyReport, reportMarkdown } from "@/lib/report/weekly";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const a = await requireRole("editor"); if ("denied" in a) return a.denied;
  const w = new URL(req.url).searchParams.get("week") ?? new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(w)) return NextResponse.json({ error: "Bad date." }, { status: 400 });
  const r = await weeklyReport(await getDb(), w);
  return new NextResponse(reportMarkdown(r), { headers: { "content-type": "text/markdown; charset=utf-8", "content-disposition": `attachment; filename="ivyhuts-weekly-${r.weekStart}.md"`, "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}

import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/guard";
import { loadStoredEdition } from "@/lib/db/editions";
import { isDemoMode, printEdition, todayDate } from "@/lib/edition/today";
import { toCsv } from "@/lib/export/csv";
import { editionHtml } from "@/lib/export/edition";
import { NoBrowserError, renderPdf } from "@/lib/export/browser";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const COLS = ["rank", "title", "publisher", "url", "market", "pillar", "published", "score", "fact_status", "attribution"];
const headers = (type: string, name: string) => ({ "content-type": type, "content-disposition": `attachment; filename="${name}"`, "cache-control": "no-store", "x-content-type-options": "nosniff" });

/** CSV or PDF of one day. Headlines, links, our summaries and scores only. No Guardian body text, trail text or images. */
export async function GET(req: Request, ctx: { params: Promise<{ date: string }> }) {
  const a = await requireRole("writer"); if ("denied" in a) return a.denied;
  const raw = (await ctx.params).date; const date = raw === "today" ? todayDate() : raw;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: "Bad date." }, { status: 400 });
  const format = new URL(req.url).searchParams.get("format") ?? "csv";
  if (format !== "csv" && format !== "pdf") return NextResponse.json({ error: "format must be pdf or csv." }, { status: 400 });
  const db = await getDb();
  let e = await loadStoredEdition(db, date);
  // Demo editions are never stored, so today's is rebuilt. With no key this makes no network call and stores nothing.
  if (!e && isDemoMode() && date === todayDate()) e = await printEdition(db);
  if (!e) return NextResponse.json({ error: "No stored edition for that date." }, { status: 404 });
  const demo = e.demo ? "-DEMO" : "";
  if (format === "pdf") {
    try { return new NextResponse(new Uint8Array(await renderPdf(editionHtml(e))), { headers: headers("application/pdf", `ivyhuts-edition-${date}${demo}.pdf`) }); }
    catch (err) { return err instanceof NoBrowserError ? NextResponse.json({ error: err.message }, { status: 501 }) : NextResponse.json({ error: "The PDF could not be built." }, { status: 500 }); }
  }
  const rows = Object.values(e.articles).map((x, i) => ({ rank: i + 1, title: x.title, publisher: x.source, url: x.sourceUrl, market: x.market, pillar: x.pillar, published: x.publishedAt, score: x.score?.total ?? "", fact_status: x.factStatus, attribution: x.attribution ?? "" }));
  return new NextResponse(toCsv(COLS, rows), { headers: headers("text/csv; charset=utf-8", `ivyhuts-edition-${date}${demo}.csv`) });
}

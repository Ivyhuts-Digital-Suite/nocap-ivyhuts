import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/guard";
import { loadExportDraft, safeName } from "@/lib/export/draft";
import { draftHtml } from "@/lib/export/html";
import { renderPdf, renderPng, NoBrowserError, findBrowser } from "@/lib/export/browser";
import { buildDocx } from "@/lib/export/docx";
import { buildZip, DRAFT_COLUMNS, draftRow } from "@/lib/export/zip";
import { toCsv } from "@/lib/export/csv";
import { currentCreative } from "@/lib/review/creative";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const FORMATS = z.enum(["pdf", "png", "docx", "zip", "csv", "txt"]);
const TYPES = { pdf: "application/pdf", png: "image/png", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", zip: "application/zip", csv: "text/csv; charset=utf-8", txt: "text/plain; charset=utf-8" } as const;

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await requireRole("writer"); if ("denied" in a) return a.denied;
  const f = FORMATS.safeParse(new URL(req.url).searchParams.get("format")); if (!f.success) return NextResponse.json({ error: "format must be pdf, png, docx, zip, csv or txt." }, { status: 400 });
  const db = await getDb(); const id = (await ctx.params).id; const d = await loadExportDraft(db, id); if (!d) return NextResponse.json({ error: "Draft not found." }, { status: 404 });
  try {
    let body: Buffer | string;
    switch (f.data) {
      case "pdf": body = await renderPdf(draftHtml(d)); break;
      case "png": body = await renderPng(draftHtml(d)); break;
      case "docx": body = await buildDocx(d); break;
      case "csv": body = toCsv(DRAFT_COLUMNS, [draftRow(d)]); break;
      case "txt": body = d.caption; break;
      case "zip": {
        const html = draftHtml(d); const have = !!findBrowser();
        const [pdf, png, docx] = await Promise.all([have ? renderPdf(html) : undefined, have ? renderPng(html) : undefined, buildDocx(d)]);
        body = await buildZip(d, { pdf, png, docx, creative: (await currentCreative(db, id)) ?? undefined }); break;
      }
    }
    const name = `${safeName(d.title)}-${d.approvedVersion ? "APPROVED" : "DRAFT"}.${f.data}`;
    return new NextResponse(typeof body === "string" ? body : new Uint8Array(body), { headers: { "content-type": TYPES[f.data], "content-disposition": `attachment; filename="${name}"`, "cache-control": "no-store", "x-content-type-options": "nosniff" } });
  } catch (e) {
    if (e instanceof NoBrowserError) return NextResponse.json({ error: e.message }, { status: 501 });
    return NextResponse.json({ error: "The download could not be built." }, { status: 500 });
  }
}

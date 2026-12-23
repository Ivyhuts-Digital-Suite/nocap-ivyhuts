import JSZip from "jszip";
import type { ExportDraft } from "@/lib/export/draft";
import { toCsv } from "@/lib/export/csv";
import { draftHtml } from "@/lib/export/html";

export const DRAFT_COLUMNS = ["id", "title", "status", "market", "pillar", "source_publisher", "source_url", "source_date", "approved_version", "lint_errors", "caption"];
export const draftRow = (d: ExportDraft) => ({ id: d.id, title: d.title, status: d.status, market: d.market, pillar: d.pillar, source_publisher: d.sourcePublisher, source_url: d.sourceUrl, source_date: d.sourceDate, approved_version: d.approvedVersion ? "yes" : "no", lint_errors: d.lint.filter((l) => l.severity === "error").length, caption: d.caption });

/** One package per draft. PDF/PNG are added by the caller when a browser is available. Nothing from Guardian body text or photos. */
export async function buildZip(d: ExportDraft, extras: { pdf?: Buffer; png?: Buffer; docx?: Buffer; creative?: { filename: string; data: Buffer } }): Promise<Buffer> {
  const z = new JSZip();
  const readme = [d.approvedVersion ? "APPROVED VERSION — POST MANUALLY" : d.label, "", `Title: ${d.title}`, `Status: ${d.status}${d.approvedVersion ? " (approved version, text unchanged since approval)" : " (NOT approved)"}`,
    "", "caption.txt is the plain caption for pasting. A person must review it and post it manually; this app never posts to LinkedIn.",
    "No Guardian article text or photos are included.", ...(extras.pdf ? [] : ["", "PDF and PNG are missing: no browser was available to render them."])].join("\r\n");
  z.file("README.txt", readme); z.file("caption.txt", d.caption); z.file("alt-text.txt", d.altText); z.file("post.html", draftHtml(d)); z.file("draft.csv", toCsv(DRAFT_COLUMNS, [draftRow(d)]));
  if (extras.pdf) z.file("post.pdf", extras.pdf); if (extras.png) z.file("post.png", extras.png); if (extras.docx) z.file("post.docx", extras.docx);
  if (extras.creative) z.file(extras.creative.filename, extras.creative.data);
  return Buffer.from(await z.generateAsync({ type: "uint8array", compression: "DEFLATE" }));
}

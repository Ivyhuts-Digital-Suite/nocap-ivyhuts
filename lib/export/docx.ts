import { AlignmentType, Document, Footer, Header, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import type { ExportDraft } from "@/lib/export/draft";

const para = (t: string, o: { bold?: boolean; color?: string; size?: number } = {}) => new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: t, bold: o.bold, color: o.color, size: o.size })] });
const heading = (t: string) => new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 80 }, children: [new TextRun({ text: t.toUpperCase(), color: "B05E72", size: 22, bold: true })] });
const bullets = (items: string[]) => items.map((t) => new Paragraph({ bullet: { level: 0 }, children: [new TextRun(t)] }));

export async function buildDocx(d: ExportDraft): Promise<Buffer> {
  const doc = new Document({
    creator: "IVY HUTS Daily Edition", title: d.title,
    sections: [{
      // An approved, unchanged version carries no DRAFT header or footer.
      ...(d.approvedVersion ? {} : {
        headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `DRAFT — ${d.label}`, bold: true, color: "5E3A6B" })] })] }) },
        footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "DRAFT. Not for publication until a person has reviewed and approved it.", size: 16, color: "666666" })] })] }) },
      }),
      children: [
        new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun({ text: d.title, color: "3A2442" })] }),
        para(`${d.market} · ${d.pillar} · ${d.approvedVersion ? "Approved version" : `Status: ${d.status.replace("_", " ")}`}`, { color: "555555", size: 20 }),
        heading("Caption"), ...d.caption.split(/\n{2,}/).map((x) => para(x)),
        heading("Source"), para(`${d.sourcePublisher}, ${d.sourceDate}${d.sourceUrl ? ` — ${d.sourceUrl}` : ""}`),
        ...(d.keyFacts.length ? [heading("Key facts"), ...bullets(d.keyFacts.map((f) => `${f.text} (${f.status})${f.sourceUrl ? ` ${f.sourceUrl}` : ""}`))] : []),
        ...(d.caveats.length ? [heading("Caveats"), ...bullets(d.caveats)] : []),
        ...(d.creativeDirection ? [heading("Creative direction"), para(d.creativeDirection)] : []),
        ...(d.altText ? [heading("Alt text"), para(d.altText)] : []),
        ...(d.lint.length ? [heading("Open checks"), ...bullets(d.lint.map((l) => `${l.severity}: ${l.message}`))] : []),
      ],
    }],
  });
  return Buffer.from(await Packer.toBuffer(doc));
}

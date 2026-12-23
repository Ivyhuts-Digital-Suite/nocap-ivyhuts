import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { cell, toCsv } from "@/lib/export/csv";
import { draftHtml, esc } from "@/lib/export/html";
import { buildDocx } from "@/lib/export/docx";
import { buildZip } from "@/lib/export/zip";
import { findBrowser, renderPdf, renderPng } from "@/lib/export/browser";
import type { ExportDraft } from "@/lib/export/draft";

const d: ExportDraft = { id: "d1", title: 'Beds <script>alert(1)</script> & "more"', status: "in_review", market: "UK", pillar: "accommodation",
  caption: "Hook.\n\nStory & facts.\n\nSource: ONS, 2026-12-10 — https://ons.gov.uk/x", sourcePublisher: "ONS", sourceUrl: "https://ons.gov.uk/x", sourceDate: "2026-12-10",
  keyFacts: [{ text: "5,000 beds under construction", status: "under-construction", sourceUrl: "https://ons.gov.uk/x" }], caveats: ["One caveat"], creativeDirection: "Warm plum tones", altText: "Alt", hashtags: [],
  lint: [{ rule: "x", severity: "warning", message: "Check this" }], approvedVersion: false, label: "DRAFT — REQUIRES HUMAN REVIEW" };

describe("csv", () => {
  it("quotes, and neutralises spreadsheet formulas", () => {
    expect(cell('a,"b"')).toBe('"a,""b"""'); expect(cell("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\""); expect(cell("+1")).toBe("'+1"); expect(cell("@cmd")).toBe("'@cmd"); expect(cell(null)).toBe("");
    expect(toCsv(["a", "b"], [{ a: 1, b: "x\ny" }])).toBe('﻿a,b\r\n1,"x\ny"\r\n');
  });
});
describe("html", () => {
  const h = draftHtml(d);
  it("escapes content, forbids scripts and remote loads, carries the watermark and label", () => {
    expect(h).not.toContain("<script"); expect(h).toContain("&lt;script&gt;"); expect(esc("<&>")).toBe("&lt;&amp;&gt;");
    expect(h).toContain("default-src 'none'"); expect(h).toContain(">DRAFT<"); expect(h).toContain("DRAFT — REQUIRES HUMAN REVIEW"); expect(h).not.toMatch(/<img|src=/);
  });
  it("drops non-http source links", () => { expect(draftHtml({ ...d, sourceUrl: "javascript:alert(1)" })).not.toContain("href="); });
});
describe("docx and zip", () => {
  it("docx is a valid package with the DRAFT header", async () => {
    const z = await JSZip.loadAsync(await buildDocx(d)); const files = Object.keys(z.files);
    expect(files).toContain("word/document.xml"); const all = (await Promise.all(files.filter((f) => /word\/(document|header\d*)\.xml/.test(f)).map((f) => z.file(f)!.async("string")))).join("");
    expect(all).toContain("DRAFT"); expect(all).toContain("5,000 beds");
  });
  it("zip holds plain caption, alt text, csv, html and a README that says not approved", async () => {
    const z = await JSZip.loadAsync(await buildZip(d, { docx: Buffer.from("x") }));
    expect(Object.keys(z.files).sort()).toEqual(["README.txt", "alt-text.txt", "caption.txt", "draft.csv", "post.docx", "post.html"]);
    expect(await z.file("README.txt")!.async("string")).toMatch(/NOT approved[\s\S]*never posts[\s\S]*No Guardian[\s\S]*PDF and PNG are missing/);
  });
});
describe.skipIf(!findBrowser())("browser render (needs Chrome or Edge)", () => {
  it("renders a PDF and a PNG", async () => {
    const pdf = await renderPdf(draftHtml(d)); expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    const png = await renderPng(draftHtml(d)); expect([...png.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
  }, 60_000);
});

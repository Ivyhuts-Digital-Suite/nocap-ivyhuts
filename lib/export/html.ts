import type { ExportDraft } from "@/lib/export/draft";

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const p = (s: string) => s.split(/\n{2,}/).map((x) => `<p>${esc(x).replace(/\n/g, "<br>")}</p>`).join("");
const safeHref = (u: string) => (/^https?:\/\//i.test(u) ? esc(u) : "");

/** Self-contained page: no scripts, no remote assets, brand plum and gold. DRAFT watermark unless this is the approved, unchanged version. */
export function draftHtml(d: ExportDraft): string {
  const status = d.approvedVersion ? "Approved version. Post it manually; this app does not post." : `Status: ${d.status.replace("_", " ")}. Not approved.`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${esc(d.title)}</title><style>
@page{size:A4;margin:18mm}
*{box-sizing:border-box}body{margin:0;font:15px/1.5 Georgia,'Times New Roman',serif;color:#2a1f2d;background:#fff}
.wm{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:0}
.wm span{font:700 150px/1 Arial,sans-serif;color:rgba(94,58,107,.09);transform:rotate(-30deg);letter-spacing:.1em}
main{position:relative;z-index:1;padding:28px 34px;max-width:900px;margin:0 auto}
.banner{background:#5E3A6B;color:#F5D978;padding:8px 14px;font:700 13px Arial,sans-serif;letter-spacing:.12em}
h1{font-size:26px;margin:18px 0 4px;color:#3A2442}h2{font:700 12px Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#B05E72;border-bottom:2px solid #C8960C;padding-bottom:3px;margin:22px 0 8px}
.meta{font:13px Arial,sans-serif;color:#555}.cap{border-left:4px solid #C8960C;padding-left:14px}li{margin:3px 0}small{color:#666}
.err{color:#9b1c1c}</style></head><body>
${d.approvedVersion ? "" : '<div class="wm"><span>DRAFT</span></div>'}<main>
<div class="banner">${esc(d.approvedVersion ? "APPROVED VERSION — POST MANUALLY" : d.label)}</div>
<h1>${esc(d.title)}</h1>
<div class="meta">${esc(d.market)} · ${esc(d.pillar)} · ${esc(status)}</div>
<h2>Caption</h2><div class="cap">${p(d.caption)}</div>
<h2>Source</h2><p>${esc(d.sourcePublisher)}, ${esc(d.sourceDate)}${safeHref(d.sourceUrl) ? ` — <a href="${safeHref(d.sourceUrl)}">${esc(d.sourceUrl)}</a>` : ""}</p>
${d.keyFacts.length ? `<h2>Key facts</h2><ul>${d.keyFacts.map((f) => `<li>${esc(f.text)} <small>(${esc(f.status)})${safeHref(f.sourceUrl ?? "") ? ` ${esc(f.sourceUrl!)}` : ""}</small></li>`).join("")}</ul>` : ""}
${d.caveats.length ? `<h2>Caveats</h2><ul>${d.caveats.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : ""}
${d.creativeDirection ? `<h2>Creative direction</h2>${p(d.creativeDirection)}` : ""}
${d.altText ? `<h2>Alt text</h2>${p(d.altText)}` : ""}
${d.lint.length ? `<h2>Open checks</h2><ul>${d.lint.map((l) => `<li class="${l.severity === "error" ? "err" : ""}"><strong>${l.severity}:</strong> ${esc(l.message)}</li>`).join("")}</ul>` : ""}
</main></body></html>`;
}

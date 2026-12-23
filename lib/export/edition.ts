import type { Edition } from "@/lib/types";
import { esc } from "@/lib/export/html";
import { longDate } from "@/lib/utils/dates";

const safeHref = (u?: string) => (u && /^https?:\/\//i.test(u) ? esc(u) : "");

/**
 * The day's edition as a printable page: headlines, our own summaries, scores, verified facts and links.
 * Never Guardian body text, trail text (dek/blocks) or photos.
 */
export function editionHtml(e: Edition): string {
  const seen = new Set<string>();
  const sections = e.pages.map((p) => {
    const items = p.articleIds.filter((id) => e.articles[id] && !seen.has(id) && !!seen.add(id)).map((id) => e.articles[id]);
    if (!items.length) return "";
    return `<section><h2>${esc(p.title)}</h2>${items.map((a) => `<article><h3>${esc(a.title)}</h3>
<div class="meta">${esc(a.source)} · ${esc(a.market)} · ${esc(a.publishedAt.slice(0, 10))}${a.score ? ` · SOP score ${a.score.total}/10` : ""}</div>
<p>${esc(a.summary)}</p>
${a.claims.length ? `<ul>${a.claims.map((c) => `<li>${esc(c.text)} <small>(${esc(c.status)})</small></li>`).join("")}</ul>` : ""}
${safeHref(a.sourceUrl) ? `<p class="link"><a href="${safeHref(a.sourceUrl)}">${safeHref(a.sourceUrl)}</a></p>` : ""}
${a.attribution ? `<p class="meta">${esc(a.attribution)}</p>` : ""}</article>`).join("")}</section>`;
  }).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>IVY HUTS Daily Edition ${esc(e.date)}</title><style>
@page{size:A4;margin:16mm}*{box-sizing:border-box}body{margin:0;font:11.5pt/1.45 Georgia,'Times New Roman',serif;color:#2a1f2d;background:#fff}
header{text-align:center;border-bottom:4px double #5E3A6B;padding-bottom:10px;margin-bottom:14px}
header h1{font-size:34pt;letter-spacing:.14em;margin:0;color:#3A2442}header div{font:9pt Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase}
h2{font:700 10pt Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#B05E72;border-bottom:2px solid #C8960C;padding-bottom:3px;margin:18px 0 8px;break-after:avoid}
section{break-inside:auto}article{break-inside:avoid;margin-bottom:12px}h3{font-size:14pt;margin:0 0 2px;color:#3A2442}
.meta{font:8.5pt Arial,sans-serif;color:#666}.link{font:8.5pt Arial,sans-serif;overflow-wrap:anywhere;margin:2px 0}p{margin:4px 0}small{color:#666}
.demo{background:#5E3A6B;color:#F5D978;text-align:center;padding:6px;font:700 10pt Arial,sans-serif;letter-spacing:.12em}
</style></head><body>
<header><h1>IVY HUTS</h1><div>Daily Edition · ${esc(longDate(e.date))} · Internal, for the IvyHuts team</div></header>
${e.demo ? '<div class="demo">DEMO EDITION — FICTIONAL STORIES</div>' : ""}
${sections || "<p>No stories in this edition.</p>"}
</body></html>`;
}

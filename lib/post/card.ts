import type { Article, Pillar } from "@/lib/types";
import { esc } from "@/lib/export/html";
import { postArt } from "@/lib/post/art";
import { longDate } from "@/lib/utils/dates";

export const PILLAR_LABEL: Record<Pillar, string> = { accommodation: "Student accommodation", rental: "Renting", "real-estate": "Property", international: "International students", lifestyle: "Student life", company: "IvyHuts" };
const TAGS: Record<Pillar, string> = { accommodation: "#StudentAccommodation #StudentHousing", rental: "#Renting #StudentHousing", "real-estate": "#Housing #Property", international: "#InternationalStudents #StudyAbroad", lifestyle: "#StudentLife", company: "#IvyHuts" };

/** A draft that still holds template placeholders has no usable words yet. */
export const usableCaption = (c?: string | null) => (c && !c.includes("[Hook") ? c : null);

/** Caption to paste with the image. Without a written draft it states only the headline, the publisher, the date and the link. */
export function shareCaption(a: Article, draft?: string | null): string {
  const written = usableCaption(draft); if (written) return written;
  const when = longDate(a.publishedAt.slice(0, 10));
  return [a.title, `Reported by ${a.source} on ${when}.${a.sourceUrl ? ` Read the full story: ${a.sourceUrl}` : ""}`, `${TAGS[a.pillar]} #IvyHuts`].join("\n\n");
}

/** 1080 x 1350 newspaper-style page for a LinkedIn image post. `photo` is a data: URL; `illustrative` says it does not show the story itself. */
export function cardHtml(a: Article, o: { headline?: string; photo?: string; illustrative?: boolean } = {}): string {
  const title = o.headline || a.title;
  const size = title.length < 55 ? 88 : title.length < 90 ? 72 : title.length < 130 ? 58 : 48;
  const date = longDate(a.publishedAt.slice(0, 10));
  const facts = a.claims.filter((c) => c.status !== "unverified").slice(0, 2);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1350px;overflow:hidden;background:#f6f0e4;color:#17130f;font-family:Georgia,'Times New Roman',serif}
.sheet{width:1080px;height:1350px;padding:48px 60px 40px;display:flex;flex-direction:column}
.name{text-align:center;font-weight:700;font-size:118px;line-height:1;letter-spacing:.06em;white-space:nowrap}
.sub{text-align:center;font-style:italic;font-size:38px;color:#8a6508;margin-top:8px;letter-spacing:.04em}
.strip{display:flex;justify-content:space-between;border-top:4px solid #17130f;border-bottom:2px solid #17130f;padding:10px 0;margin-top:20px;font:600 19px Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase}
.kicker{font:700 21px Arial,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:#8a6508;margin-top:30px}
h1{font-size:${size}px;line-height:1.06;margin-top:12px;font-weight:700}
.art{flex:1;min-height:260px;margin-top:28px;border:2px solid #17130f;overflow:hidden;background:#eee6d6;display:flex;position:relative}
.note{position:absolute;right:0;bottom:0;background:rgba(23,19,15,.75);color:#fff;font:17px Arial,sans-serif;padding:6px 12px}
.art svg,.art img{width:100%;height:100%;object-fit:cover;display:block}
ul{margin:22px 0 0 26px;font-size:28px;line-height:1.35}
.foot{border-top:2px solid #17130f;margin-top:26px;padding-top:14px;display:flex;justify-content:space-between;font:20px Arial,sans-serif;color:#463c33}
.demo{background:#17130f;color:#fff;text-align:center;font:700 22px Arial,sans-serif;letter-spacing:.2em;padding:8px;margin-top:14px}
</style></head><body><div class="sheet">
<div class="name">IVY HUTS</div><div class="sub">Housing to Hiring</div>
<div class="strip"><span>Daily Edition</span><span>${esc(date)}</span><span>${esc(a.market === "GLOBAL" ? "Global" : a.market)}</span></div>
${a.demo ? '<div class="demo">DEMO STORY — FICTIONAL, DO NOT POST</div>' : ""}
<div class="kicker">${esc(PILLAR_LABEL[a.pillar])}</div>
<h1>${esc(title)}</h1>
<div class="art">${o.photo && o.photo.startsWith("data:image/") ? `<img alt="" src="${esc(o.photo)}">${o.illustrative ? '<span class="note">Illustrative photo</span>' : ""}` : postArt(a.pillar, a.id)}</div>
${facts.length ? `<ul>${facts.map((c) => `<li>${esc(c.text)}${c.status === "actual" ? "" : ` (${esc(c.status.replace("-", " "))})`}</li>`).join("")}</ul>` : ""}
<div class="foot"><span>Source: ${esc(a.source)}, ${esc(date)}</span><span>Full story: link in post</span></div>
</div></body></html>`;
}

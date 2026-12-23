import type { Article, ArticleImage, Block } from "@/lib/types";
import type { GuardianResult } from "./schema";
import { classify } from "../classify";

export const toAppId = (gid: string) => `g-${gid.replaceAll("/", "~")}`;
export const fromAppId = (id: string) => id.replace(/^g-/, "").replaceAll("~", "/");

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", hellip: "…", pound: "£", euro: "€" };
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") { const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) && n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : m; }
    return ENT[e.toLowerCase()] ?? m;
  });
}
const strip = (h: string) => decodeEntities(h.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
export const plain = strip;

/** Upstream HTML is never rendered: it becomes typed text blocks. */
export function htmlToBlocks(html: string): Block[] {
  const out: Block[] = [];
  const re = /<(h[1-6]|p|blockquote|ul|ol)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const tag = m[1].toLowerCase(); const inner = m[2];
    if (tag === "ul" || tag === "ol") {
      const items = [...inner.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((x) => strip(x[1])).filter(Boolean);
      if (items.length) out.push({ t: "list", items });
    } else {
      const text = strip(inner); if (!text) continue;
      out.push(tag === "p" ? { t: "p", text } : tag === "blockquote" ? { t: "quote", text } : { t: "h", text });
    }
  }
  return out;
}

/** Thumbnails come at fixed widths that never exceed the crop: .../x_y_W_H/500.jpg */
export function thumbnailSet(url: string): { src: string; srcSet: string; width: number } | null {
  const m = url.match(/^(.*\/)(\d+)_(\d+)_(\d+)_(\d+)\/(\d+)(\.[a-z]+)(\?.*)?$/i);
  if (!m) return null;
  const crop = Number(m[4]); const [pre, box, ext, q] = [m[1], `${m[2]}_${m[3]}_${m[4]}_${m[5]}`, m[7], m[8] ?? ""];
  const at = (w: number) => `${pre}${box}/${w}${ext}${q}`;
  const best = crop >= 1000 ? 1000 : crop > 600 ? crop : 500;
  const widths = [...new Set([500, ...(best > 500 ? [best] : [])])];
  return { src: at(best), srcSet: widths.map((w) => `${at(w)} ${w}w`).join(", "), width: best };
}

export interface NormaliseOpts { now: Date; ttlHours: number; hintPillar?: Article["pillar"]; showImages?: boolean }
const wc = (s?: string) => (s ? Number(s) || 0 : 0);

export function normalise(r: GuardianResult, o: NormaliseOpts): Article {
  const f = r.fields ?? {};
  const tags = (r.tags ?? []).map((t) => t.webTitle ?? t.id).filter(Boolean);
  const title = decodeEntities(f.headline ?? r.webTitle);
  const dek = plain(f.trailText ?? f.standfirst ?? "");
  const blocks = f.body ? htmlToBlocks(f.body) : [];
  const { pillar, market, weight } = classify({ title, text: dek, tags, sectionId: r.sectionId, hint: o.hintPillar });
  const thumb = f.thumbnail ? thumbnailSet(f.thumbnail) : null;
  const image: ArticleImage | undefined = o.showImages && thumb ? { src: thumb.src, srcSet: thumb.srcSet, width: thumb.width, alt: title, credit: "The Guardian" } : undefined;
  return {
    id: toAppId(r.id), title, dek, blocks, author: f.byline ? plain(f.byline) : undefined,
    // Our own descriptor, not upstream text. Phase 4 replaces it with a written summary.
    summary: `Reported by The Guardian (${r.sectionName ?? "news"}), ${r.webPublicationDate.slice(0, 10)}. Open the original for the full story.`,
    source: "The Guardian", sourceUrl: r.webUrl, pillar, market,
    publishedAt: r.webPublicationDate, updatedAt: f.lastModified, image,
    readingTime: Math.max(1, Math.round(wc(f.wordcount) / 230)), weight, corroborating: 0,
    claims: [], factStatus: "unverified", tags, related: [], kind: "news",
    contentExpiresAt: new Date(o.now.getTime() + o.ttlHours * 3600_000).toISOString(),
    attribution: "Source: The Guardian. Content provided via the Guardian Open Platform.",
  };
}

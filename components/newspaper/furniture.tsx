"use client";
import type { ReactNode } from "react";
import type { Article, Edition, EditionPage } from "@/lib/types";
import { Wordmark } from "@/components/shared/Wordmark";
import { StoryImage } from "@/components/shared/PressImage";
import { longDate, pad2, roman, shortDate, weekday } from "@/lib/utils/dates";
import { useReader } from "@/components/reader/context";

export function RunningHead({ page, edition }: { page: EditionPage; edition: Edition }) {
  return (
    <header className="running-head">
      <span>{pad2(page.number)} · {page.title}</span>
      <Wordmark size="run" />
      <span>{weekday(edition.date)}, {shortDate(edition.date + "T12:00:00Z")}</span>
    </header>
  );
}
export function Folio({ page, edition }: { page: EditionPage; edition: Edition }) {
  return (
    <footer className="folio">
      <Wordmark size="run" />
      <span>— {pad2(page.number)} —</span>
      <span>{longDate(edition.date)}</span>
    </footer>
  );
}
export function SectionHead({ page }: { page: EditionPage }) {
  return (
    <div className="section-head">
      <h1 tabIndex={-1} data-page-heading>{page.title}</h1>
      <div className="section-head__side"><div className="label num">Page {pad2(page.number)}</div><p className="deck">{page.deck}</p></div>
    </div>
  );
}
export function LabelBar({ label, meta, flag }: { label: string; meta?: ReactNode; flag?: boolean }) {
  return <div className={`label-bar${flag ? " label-bar--flag" : ""}`}><span className="label">{label}</span>{meta && <span className="meta">{meta}</span>}</div>;
}
export function Notice({ kicker, title, children }: { kicker: string; title: string; children?: ReactNode }) {
  return <div className="notice"><div className="kicker">{kicker}</div><h2>{title}</h2>{children && <p>{children}</p>}</div>;
}
export function Colophon() {
  return (
    <div className="colophon">
      <Wordmark size="small" />
      <p><em>Housing to Hiring</em></p>
      <div className="principles"><span>Verified sources</span><span>·</span><span>Human approved</span><span>·</span><span>No advertising</span></div>
      <p className="muted">Private edition for the IvyHuts team. Not for publication.</p>
    </div>
  );
}

const PILLAR_LABEL: Record<string, string> = { accommodation: "Accommodation", rental: "Rental market", "real-estate": "Real estate", international: "International students", lifestyle: "Student life", company: "IvyHuts Desk" };
export const pillarLabel = (p: string) => PILLAR_LABEL[p] ?? p;

export interface StoryProps { a: Article; size?: "lead" | "xl" | "l" | "m" | "s" | "xs"; image?: boolean; wideImage?: boolean; dek?: boolean; excerpt?: boolean | number; dropcap?: boolean; cols?: 0 | 2 | 3; byline?: boolean; flag?: string }
export function Story({ a, size = "m", image, wideImage, dek = true, excerpt, dropcap, cols = 0, byline = true, flag }: StoryProps) {
  const { openArticle, inert } = useReader();
  const paras = a.blocks.filter((b) => b.t === "p").map((b) => (b as { text: string }).text);
  const n = typeof excerpt === "number" ? excerpt : 2;
  return (
    <article className="story">
      <div className="kicker">{flag ? <span>{flag} · </span> : null}{pillarLabel(a.pillar)}{a.demo && <span className="muted"> · demo</span>}</div>
      {image && <StoryImage a={a} wide={wideImage} />}
      <h2 className={`hl hl--${size}`}>
        <button className="story-link" onClick={() => openArticle(a.id)} tabIndex={inert ? -1 : 0}>{a.title}</button>
      </h2>
      {dek && <p className="dek">{a.dek}</p>}
      {byline && <div className="byline">{a.author ? `By ${a.author} · ` : ""}{a.source} · {shortDate(a.publishedAt)}</div>}
      {excerpt && (
        <div className={`excerpt${cols === 2 ? " cols-2" : cols === 3 ? " cols-3" : ""}${dropcap ? " dropcap" : ""}`}>
          {paras.slice(0, n).map((t, i) => <p key={i}>{t}</p>)}
        </div>
      )}
      {excerpt && paras.length > n && <p className="continued">Continued — read the full story</p>}
    </article>
  );
}
export function BriefItem({ a }: { a: Article }) {
  const { openArticle, inert } = useReader();
  return <li><div className="kicker">{pillarLabel(a.pillar)}</div><h3 className="hl hl--xs"><button className="story-link" onClick={() => openArticle(a.id)} tabIndex={inert ? -1 : 0}>{a.title}</button></h3><p>{a.summary}</p></li>;
}

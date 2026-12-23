"use client";
import type { Article, Edition } from "@/lib/types";
import { StoryImage } from "@/components/shared/PressImage";
import { Colophon, LabelBar, pillarLabel } from "@/components/newspaper/furniture";
import { longDate, shortDate } from "@/lib/utils/dates";
import { usePrefs } from "./prefs";

export function ArticleSpread({ a, edition, onBack, onOpen }: { a: Article; edition: Edition; onBack: () => void; onOpen: (id: string) => void }) {
  const { prefs } = usePrefs();
  const related = a.related.map((i) => edition.articles[i]).filter(Boolean);
  return (
    <div className="page-inner">
      <article className={`article article--${prefs.mode}`}>
        <button className="linkish" onClick={onBack}>← Back to page</button>
        <div className="kicker" style={{ marginTop: 16 }}>{pillarLabel(a.pillar)} · {a.market}</div>
        <h1 tabIndex={-1} data-page-heading>{a.title}</h1>
        <p className="dek">{a.dek}</p>
        <div className="article__meta">
          <span className="byline">{a.author ? `By ${a.author}` : a.source}</span>
          <span className="dateline">{shortDate(a.publishedAt)} · {a.readingTime} min read</span>
          {a.demo && <span className="kicker">Demo · fictional</span>}
        </div>
        <p><a className="btn" style={{ textDecoration: "none" }} href={`/posts?story=${encodeURIComponent(a.id)}`}>Download LinkedIn post</a></p>
        {prefs.mode !== "compact" && <StoryImage a={a} wide={prefs.mode === "magazine"} />}
        <div className="article__body" style={{ marginTop: 24 }}>
          {a.blocks.map((b, i) => b.t === "p" ? <p key={i} className={i === 0 ? "dropcap" : undefined}>{b.text}</p>
            : b.t === "h" ? <h2 key={i}>{b.text}</h2>
            : b.t === "quote" ? <blockquote key={i}>{b.text}</blockquote>
            : <ul key={i}>{b.items.map((x, k) => <li key={k}>{x}</li>)}</ul>)}
        </div>
        <aside className="article__aside">
          <div className="boxed boxed--soft">
            <LabelBar label="Sources & notes" />
            <p><b>{a.source}</b>{a.sourceUrl ? <> · <a href={a.sourceUrl} target="_blank" rel="noopener noreferrer">Original</a></> : " · no link (fictional)"}</p>
            {a.attribution && <p className="muted" style={{ fontSize: 14 }}>{a.attribution}</p>}
            <p className="muted" style={{ fontSize: 14 }}>Status: {a.factStatus}. Edition of {longDate(edition.date)}.</p>
            <div style={{ marginTop: 8 }}>{a.tags.map((t) => <span className="chip" key={t}>{t}</span>)}</div>
          </div>
          {related.length > 0 && <div style={{ marginTop: 20 }}><LabelBar label="Related" /><ul className="brief-list">{related.map((r) => <li key={r.id}><button className="story-link hl hl--xs" onClick={() => onOpen(r.id)}>{r.title}</button></li>)}</ul></div>}
        </aside>
        <Colophon />
      </article>
    </div>
  );
}

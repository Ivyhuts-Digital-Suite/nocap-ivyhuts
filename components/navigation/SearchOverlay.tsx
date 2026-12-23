"use client";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import type { Edition } from "@/lib/types";
import { highlight, searchArticles } from "@/lib/news/search";

function Hi({ text, q }: { text: string; q: string }) { return <>{highlight(text, q).map((p, i) => p.m ? <mark key={i}>{p.s}</mark> : <span key={i}>{p.s}</span>)}</>; }

export function SearchOverlay({ edition, onClose, onOpen }: { edition: Edition; onClose: () => void; onOpen: (id: string) => void }) {
  const [q, setQ] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  const [arch, setArch] = useState<{ id: string; title: string; source: string; date: string }[]>([]);
  useEffect(() => {
    if (q.trim().length < 2) { setArch([]); return; }
    const t = setTimeout(async () => {
      try { const r = await fetch(`/api/news/search?q=${encodeURIComponent(q.trim())}`); if (r.ok) setArch(((await r.json()) as { stories: typeof arch }).stories); } catch { /* offline */ }
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  const res = useMemo(() => searchArticles(Object.values(edition.articles), q), [edition, q]);
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Search" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="overlay__panel">
        <input ref={ref} className="search-input" placeholder="Search this edition" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }} aria-label="Search" />
        <p className="muted" style={{ fontSize: 14, marginTop: 6 }}>Searches today&apos;s edition and the archive.</p>
        <div aria-live="polite">
          {q.trim().length >= 2 && !res.stories.length && <p style={{ marginTop: 16 }}>No stories match “{q}”.</p>}
          {res.stories.length > 0 && <div style={{ marginTop: 16 }}><div className="label muted">Stories</div>{res.stories.map((a) => (
            <button key={a.id} className="result" onClick={() => { onOpen(a.id); onClose(); }}><div className="hl hl--s"><Hi text={a.title} q={q} /></div><div className="dateline">{a.source}</div></button>))}</div>}
          {arch.filter((x) => !res.stories.some((a) => a.id === x.id)).length > 0 && <div style={{ marginTop: 16 }}><div className="label muted">From the archive</div>{arch.filter((x) => !res.stories.some((a) => a.id === x.id)).map((a) => (
            <a key={a.id + a.date} className="result" style={{ display: "block", textDecoration: "none" }} href={`/edition/${a.date}?article=${encodeURIComponent(a.id)}`}><div className="hl hl--s"><Hi text={a.title} q={q} /></div><div className="dateline">{a.source} · {a.date}</div></a>))}</div>}
          {res.topics.length > 0 && <div style={{ marginTop: 16 }}><div className="label muted">Topics</div>{res.topics.map((t) => <button key={t} className="chip" style={{ cursor: "pointer", background: "none" }} onClick={() => setQ(t)}><Hi text={t} q={q} /></button>)}</div>}
          {res.sources.length > 0 && <div style={{ marginTop: 16 }}><div className="label muted">Sources</div>{res.sources.map((s) => <div key={s}><Hi text={s} q={q} /></div>)}</div>}
        </div>
      </div>
    </div>
  );
}

export function ShortcutSheet({ onClose }: { onClose: () => void }) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const rows: [string, string][] = [["← →", "Turn the page"], ["Space / Shift+Space", "Scroll, then turn"], ["/", "Search"], ["R", "Cycle reading mode"], ["Esc", "Close article or panel"], ["?", "This sheet"]];
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="overlay__panel shortcuts"><h2 className="hl hl--l">Keyboard shortcuts</h2><dl>{rows.map(([k, d]) => <Fragment key={k}><dt><kbd>{k}</kbd></dt><dd style={{ margin: 0 }}>{d}</dd></Fragment>)}</dl>
        <p style={{ marginTop: 16 }}><button className="linkish" onClick={onClose}>Close</button></p></div>
    </div>
  );
}

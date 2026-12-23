"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Edition } from "@/lib/types";
import { PageView } from "@/components/newspaper/pages";
import { ArticleSpread } from "./ArticleSpread";
import { PageTurn, type Dir } from "./PageTurn";
import { ReaderContext } from "./context";
import { usePrefs } from "./prefs";
import { EditionBar } from "@/components/navigation/EditionBar";
import { SearchOverlay, ShortcutSheet } from "@/components/navigation/SearchOverlay";
import { pad2 } from "@/lib/utils/dates";
import { InkLoader } from "@/components/shared/InkLoader";

const TOP_INSET = 50;

function readUrl(edition: Edition) {
  const q = new URLSearchParams(window.location.search);
  const n = parseInt(q.get("page") ?? "1", 10);
  const page = Number.isFinite(n) ? Math.min(Math.max(1, n), edition.pages.length) : 1;
  const art = q.get("article");
  return { page, article: art && edition.articles[art] ? art : null };
}

export function Reader({ edition, initialPage = 1, initialArticle = null, warning = null, user = null }: { edition: Edition; initialPage?: number; initialArticle?: string | null; warning?: string | null; user?: { name: string; role: string } | null }) {
  const [printing, setPrinting] = useState<null | string>(null);
  const { prefs, cycleMode } = usePrefs();
  const total = edition.pages.length;
  const [page, setPage] = useState(initialPage);
  const [article, setArticle] = useState<string | null>(initialArticle);
  const [turnKey, setTurnKey] = useState(0);
  const [dir, setDir] = useState<Dir>(1);
  const [overlay, setOverlay] = useState<null | "search" | "help">(null);
  const [live, setLive] = useState("");
  const target = useRef(page);
  const stageRef = useRef<HTMLDivElement>(null);

  const push = useCallback((p: number, a: string | null, replace = false) => {
    const url = `?page=${p}${a ? `&article=${encodeURIComponent(a)}` : ""}`;
    (replace ? history.replaceState : history.pushState).call(history, null, "", url);
  }, []);

  useEffect(() => {
    const s = readUrl(edition); setPage(s.page); setArticle(s.article); target.current = s.page;
    const pop = () => { const u = readUrl(edition); setPage(u.page); setArticle(u.article); target.current = u.page; };
    window.addEventListener("popstate", pop); return () => window.removeEventListener("popstate", pop);
  }, [edition]);

  const scrollTop = useCallback(() => {
    const top = (stageRef.current?.getBoundingClientRect().top ?? 0) + window.scrollY - TOP_INSET;
    window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
    requestAnimationFrame(() => (stageRef.current?.querySelector("[data-page-heading]") as HTMLElement | null)?.focus({ preventScroll: true }));
  }, []);

  const renderPage = useCallback((n: number) => {
    const pg = edition.pages[n - 1];
    return <div className="paper"><PageView page={pg} edition={edition} /></div>;
  }, [edition]);

  const finishTo = useCallback((n: number) => {
    setPage(n); target.current = n; push(n, null); setLive(`Page ${n} of ${total}: ${edition.pages[n - 1].title}`); scrollTop();
  }, [edition, push, scrollTop, total]);

  const turn = useCallback((d: Dir) => {
    if (article) return;
    const n = page + d; if (n < 1 || n > total) return;
    target.current = n; setDir(d); setTurnKey((k) => k + 1);
  }, [article, page, total]);

  const goToPage = useCallback((n: number) => {
    if (n === page && !article) return;
    if (article) { setArticle(null); finishTo(n); return; }
    if (Math.abs(n - page) === 1 && prefs.motion !== "off") { target.current = n; setDir(n > page ? 1 : -1); setTurnKey((k) => k + 1); }
    else finishTo(n);
  }, [article, finishTo, page, prefs.motion]);

  const openArticle = useCallback((id: string) => { setArticle(id); push(page, id); scrollTop(); setLive(`Opened: ${edition.articles[id]?.title}`); }, [edition, page, push, scrollTop]);
  const closeArticle = useCallback(() => { setArticle(null); push(page, null); }, [page, push]);

  useEffect(() => {
    document.title = article ? `${edition.articles[article]?.title} · IVY HUTS` : `${edition.pages[page - 1].title} · IVY HUTS Daily Edition`;
  }, [article, page, edition]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.matches("input, textarea, select, [contenteditable]") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") { if (overlay) setOverlay(null); else if (article) closeArticle(); return; }
      if (overlay) return;
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      const atTop = window.scrollY <= 4;
      switch (e.key) {
        case "ArrowRight": turn(1); break;
        case "ArrowLeft": turn(-1); break;
        case " ": if (e.shiftKey ? atTop : atBottom) { e.preventDefault(); turn(e.shiftKey ? -1 : 1); } break;
        case "/": e.preventDefault(); setOverlay("search"); break;
        case "?": setOverlay("help"); break;
        case "r": case "R": cycleMode(); break;
      }
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [article, closeArticle, cycleMode, overlay, turn]);

  const printEdition = useCallback(async () => {
    setPrinting("Printing today's edition");
    try {
      const r = await fetch("/api/runs", { method: "POST" });
      const j = (await r.json().catch(() => ({}))) as { message?: string; error?: string };
      if (r.ok) { window.location.reload(); return; }
      setLive(`Run failed: ${j.message ?? j.error ?? "unknown error"}`);
      window.alert(j.message ?? j.error ?? "The run failed.");
    } catch { setLive("Run failed: could not reach the server."); }
    setPrinting(null);
  }, []);
  const signOut = useCallback(async () => { await fetch("/api/auth/logout", { method: "POST" }); window.location.assign("/login"); }, []);
  const canPrint = user?.role === "editor" || user?.role === "approver" || user?.role === "admin";

  const ctx = useMemo(() => ({ edition, openArticle, goToPage, inert: false }), [edition, openArticle, goToPage]);

  const current = article
    ? <div className="paper"><ArticleSpread a={edition.articles[article]} edition={edition} onBack={closeArticle} onOpen={openArticle} /></div>
    : renderPage(page);
  const nextNode = article ? null : renderPage(target.current);
  const getAdjacent = useCallback((d: Dir) => (article ? null : page + d >= 1 && page + d <= total ? renderPage(page + d) : null), [article, page, total, renderPage]);
  const pg = edition.pages[page - 1];
  const prev = edition.pages[page - 2], next = edition.pages[page];

  return (
    <ReaderContext.Provider value={ctx}>
      <a href="#main" className="skip-link">Skip to the page</a>
      <EditionBar user={user} canPrint={canPrint} onSignOut={signOut} onPrint={printEdition} edition={edition} page={page} goToPage={goToPage} onSearch={() => setOverlay("search")} onHelp={() => setOverlay("help")} />
      {printing && <div className="overlay" aria-busy="true"><div className="overlay__panel"><InkLoader status={printing} /></div></div>}
      <main id="main" className="stage" ref={stageRef}>
        <div className="sheet">
          <PageTurn
            currentPage={current} nextPage={nextNode} direction={dir} turnKey={turnKey}
            onTurnComplete={(d) => finishTo(page + d)} getAdjacent={getAdjacent} onRequestTurn={turn}
            motionMode={prefs.motion} topInset={TOP_INSET}
          />
        </div>
      </main>
      <div className="sr-only" aria-live="polite">{live}</div>
      <nav className="folio-nav" aria-label="Pages">
        <button className="nav-btn" disabled={!prev || !!article} onClick={() => turn(-1)}>‹ <span className="txt">{prev?.title ?? ""}</span></button>
        <div className="strip-dots">{edition.pages.map((p) => <button key={p.id} className="dot" aria-label={`${p.title}, page ${pad2(p.number)}`} aria-current={p.number === page ? "page" : undefined} onClick={() => goToPage(p.number)} />)}</div>
        <button className="nav-btn" disabled={!next || !!article} onClick={() => turn(1)}><span className="txt">{next?.title ?? ""}</span> ›</button>
      </nav>
      <span className="sr-only">{pg.title}</span>
      {overlay === "search" && <SearchOverlay edition={edition} onClose={() => setOverlay(null)} onOpen={openArticle} />}
      {overlay === "help" && <ShortcutSheet onClose={() => setOverlay(null)} />}
    </ReaderContext.Provider>
  );
}

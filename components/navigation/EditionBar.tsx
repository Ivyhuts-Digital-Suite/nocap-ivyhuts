"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Edition } from "@/lib/types";
import { Wordmark } from "@/components/shared/Wordmark";
import { pad2 } from "@/lib/utils/dates";
import { usePrefs } from "@/components/reader/prefs";

function Pop({ id, open, setOpen, label, icon, align = "right", children }: { id: string; open: string | null; setOpen: (v: string | null) => void; label: string; icon: string; align?: "left" | "right"; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const isOpen = open === id;
  useEffect(() => {
    if (!isOpen) return;
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(null); };
    document.addEventListener("mousedown", down); return () => document.removeEventListener("mousedown", down);
  }, [isOpen, setOpen]);
  return (
    <div className="pop-wrap" ref={ref}>
      <button className="bar-btn" aria-expanded={isOpen} aria-haspopup="true" onClick={() => setOpen(isOpen ? null : id)}><span aria-hidden>{icon}</span><span className="txt">{label}</span></button>
      {isOpen && <div className={`popover popover--${align}`}>{children}</div>}
    </div>
  );
}

function Seg<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return <div className="opt-row"><span>{label}</span><span className="seg" role="group" aria-label={label}>{options.map(([v, l]) => <button key={v} aria-pressed={value === v} onClick={() => onPick(v)}>{l}</button>)}</span></div>;
}

export function TypePanel() {
  const { prefs, set } = usePrefs();
  return (
    <div style={{ minWidth: 300 }}>
      <h3>Type &amp; paper</h3>
      <Seg label="Text size" value={prefs.text} options={[["1", "A−−"], ["2", "A−"], ["3", "A"], ["4", "A+"], ["5", "A++"]]} onPick={(v) => set("text", v)} />
      <Seg label="Typeface" value={prefs.font} options={[["source", "Source"], ["plex", "Plex"], ["inter", "Inter"]]} onPick={(v) => set("font", v)} />
      <Seg label="Width" value={prefs.width} options={[["narrow", "Narrow"], ["standard", "Std"], ["wide", "Wide"]]} onPick={(v) => set("width", v)} />
      <Seg label="Reading mode" value={prefs.mode} options={[["classic", "Classic"], ["magazine", "Magazine"], ["book", "Book"], ["compact", "Compact"]]} onPick={(v) => set("mode", v)} />
      <Seg label="Page turn" value={prefs.motion} options={[["full", "Full"], ["reduced", "Reduced"], ["off", "Off"]]} onPick={(v) => set("motion", v)} />
    </div>
  );
}

export function EditionBar({ edition, page, goToPage, onSearch, onHelp, onPrint, canPrint, user, onSignOut }: { onPrint: () => void; canPrint: boolean; user: { name: string; role: string } | null; onSignOut: () => void; edition: Edition; page: number; goToPage: (n: number) => void; onSearch: () => void; onHelp: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []);
  return (
    <nav className="edition-bar" aria-label="Edition">
      <Wordmark size="small" href="/" />
      <Pop id="sections" open={open} setOpen={setOpen} label="Sections ▾" icon="§" align="left">
        <h3>Inside today</h3>
        <div className="pop-grid">{edition.pages.map((p) => (
          <button key={p.id} className="pop-item" aria-current={p.number === page ? "page" : undefined} onClick={() => { goToPage(p.number); setOpen(null); }}><span>{p.title}</span><span className="pg num">{pad2(p.number)}</span></button>
        ))}</div>
      </Pop>
      <div className="edition-bar__right">
        <a className="bar-btn bar-btn--post" href="/posts"><span aria-hidden>↓</span><span className="txt">Download LinkedIn post</span></a>
        <button className="bar-btn" onClick={onSearch} aria-label="Search (press /)"><span aria-hidden>⌕</span><span className="txt">Search</span></button>
        <button className="bar-btn" onClick={onHelp} aria-label="Help and keyboard shortcuts"><span aria-hidden>?</span><span className="txt">Help</span></button>
        <Pop id="menu" open={open} setOpen={setOpen} label="Menu" icon="☰">
          <h3>Menu</h3>
          <button className="pop-item" onClick={() => { goToPage(1); setOpen(null); }}><span>Today&apos;s Edition</span></button>
          {canPrint && <button className="pop-item" onClick={() => { setOpen(null); onPrint(); }}><span>Print today&apos;s edition</span></button>}
          <a className="pop-item" href="/edition"><span>Archive</span></a>
          <a className="pop-item" href="/api/export/edition/today?format=pdf"><span>Download today&apos;s edition (PDF)</span></a>
          
          <a className="pop-item" href="/posts"><span>LinkedIn posts</span></a>
          <a className="pop-item" href="/review"><span>Review desk</span></a>
          {user?.role === "admin" && <a className="pop-item" href="/settings"><span>Settings</span></a>}
          <div className="rule" style={{ margin: "8px 0" }} />
          <button className="pop-item" onClick={() => { setOpen("type"); }}><span>Type &amp; paper</span></button>
          <button className="pop-item" onClick={() => { setOpen(null); onHelp(); }}><span>Keyboard shortcuts</span></button>
          {user && user.name !== "Team" && <><div className="rule" style={{ margin: "8px 0" }} /><button className="pop-item" onClick={onSignOut}><span>Sign out</span><span className="pg">{user.name} · {user.role}</span></button></>}
        </Pop>
        <Pop id="type" open={open} setOpen={setOpen} label="Aa" icon="">
          <TypePanel />
        </Pop>
      </div>
    </nav>
  );
}

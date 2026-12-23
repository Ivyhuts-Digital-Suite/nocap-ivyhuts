"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export interface Prefs { text: "1" | "2" | "3" | "4" | "5"; font: "source" | "plex" | "inter"; width: "narrow" | "standard" | "wide"; motion: "full" | "reduced" | "off"; mode: "classic" | "magazine" | "book" | "compact" }
export const DEFAULT_PREFS: Prefs = { text: "2", font: "source", width: "standard", motion: "full", mode: "classic" };
const KEY = "ivy-prefs";

/** Runs in <head> before paint so there is no flash. */
export const BOOT_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem('${KEY}')||'{}');var d=document.documentElement;['text','font','width','motion','mode'].forEach(function(k){if(p[k])d.setAttribute('data-'+k,p[k])});if(!p.motion&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)d.setAttribute('data-motion','reduced')}catch(e){}})();`;

interface Ctx { prefs: Prefs; set: <K extends keyof Prefs>(k: K, v: Prefs[K]) => void; cycleMode: () => void }
const PrefsContext = createContext<Ctx | null>(null);
export const usePrefs = () => { const c = useContext(PrefsContext); if (!c) throw new Error("PrefsProvider missing"); return c; };

function apply(p: Prefs) {
  const d = document.documentElement;
  (Object.keys(p) as (keyof Prefs)[]).forEach((k) => { if (p[k]) d.setAttribute(`data-${k}`, p[k]); else d.removeAttribute(`data-${k}`); });
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(KEY) || "{}") as Partial<Prefs>;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      delete (stored as Record<string, unknown>).theme;
      setPrefs({ ...DEFAULT_PREFS, ...(reduced && !stored.motion ? { motion: "reduced" as const } : {}), ...stored });
    } catch { /* ignore */ }
  }, []);
  const set = useCallback(<K extends keyof Prefs>(k: K, v: Prefs[K]) => {
    setPrefs((cur) => { const next = { ...cur, [k]: v }; apply(next); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ } return next; });
  }, []);
  const cycleMode = useCallback(() => {
    const order: Prefs["mode"][] = ["classic", "magazine", "book", "compact"];
    set("mode", order[(order.indexOf(prefs.mode) + 1) % order.length]);
  }, [prefs.mode, set]);
  return <PrefsContext.Provider value={{ prefs, set, cycleMode }}>{children}</PrefsContext.Provider>;
}

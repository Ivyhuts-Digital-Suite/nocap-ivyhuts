"use client";
import { useState } from "react";

const MARKETS = ["SG", "MY", "BN", "UK", "AU", "CA", "US", "NZ", "IE", "GLOBAL"];
export function ClaimsFlags({ initial }: { initial: Record<string, boolean> }) {
  const [flags, setFlags] = useState(initial); const [msg, setMsg] = useState("");
  async function save(next: Record<string, boolean>) {
    setFlags(next); setMsg("Saving…");
    const r = await fetch("/api/settings/claims", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(next) });
    setMsg(r.ok ? "Saved." : "Could not save.");
  }
  return (
    <div>
      <p>Off by default. When on for a market, a draft may include only the approved IVYHUTS message there. Nothing else about the company passes the lint.</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
        {MARKETS.map((m) => <label key={m}><input type="checkbox" checked={flags[m] === true} onChange={(e) => save({ ...flags, [m]: e.target.checked })} /> {m}</label>)}
      </div>
      <p role="status" aria-live="polite">{msg}</p>
    </div>
  );
}

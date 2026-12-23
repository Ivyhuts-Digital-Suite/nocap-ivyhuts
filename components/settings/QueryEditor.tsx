"use client";
import { useState } from "react";

interface Row { id: string; label: string; q: string; sections: string[]; enabled: boolean }
export function QueryEditor({ rows }: { rows: Row[] }) {
  return <div style={{ display: "grid", gap: 12 }}>{rows.map((r) => <One key={r.id} r={r} />)}</div>;
}
function One({ r }: { r: Row }) {
  const [q, setQ] = useState(r.q); const [sec, setSec] = useState(r.sections.join(", ")); const [on, setOn] = useState(r.enabled);
  const [msg, setMsg] = useState("");
  async function call(url: string, body: unknown, method = "POST") {
    const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return { ok: res.ok, j: (await res.json().catch(() => ({}))) as Record<string, unknown> };
  }
  async function save() {
    const sections = sec.split(",").map((s) => s.trim()).filter(Boolean);
    const { ok, j } = await call("/api/settings/queries", { id: r.id, q, sections, enabled: on }, "PUT");
    setMsg(ok ? "Saved." : String(j.error ?? "Could not save."));
  }
  async function test() {
    setMsg("Testing…");
    const { ok, j } = await call("/api/settings/test-query", { q });
    setMsg(ok ? `${j.total} results: ${(j.titles as string[]).slice(0, 3).join(" | ")}` : `Error: ${String(j.error)}`);
  }
  return (
    <div className="boxed boxed--soft">
      <label className="label"><input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} /> {r.label}</label>
      <textarea value={q} onChange={(e) => setQ(e.target.value)} rows={2} aria-label={`${r.label} query`} style={{ width: "100%", font: "inherit", fontFamily: "var(--mono)", fontSize: 13, background: "var(--paper-warm)", color: "var(--ink)", border: "1px solid var(--rule-strong)", padding: 6, marginTop: 6 }} />
      <input value={sec} onChange={(e) => setSec(e.target.value)} aria-label={`${r.label} sections`} placeholder="sections, comma separated" style={{ width: "100%", font: "inherit", fontSize: 14, background: "var(--paper-warm)", color: "var(--ink)", border: "1px solid var(--rule)", padding: 4, marginTop: 6 }} />
      <div style={{ display: "flex", gap: 8, marginTop: 8, alignItems: "center", flexWrap: "wrap" }}>
        <button className="btn" onClick={save}>Save</button><button className="btn" onClick={test}>Test query</button><span aria-live="polite" style={{ fontSize: 14 }}>{msg}</span>
      </div>
    </div>
  );
}

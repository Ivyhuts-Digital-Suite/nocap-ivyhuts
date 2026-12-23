"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

const FIELDS = [["impressions", "Impressions"], ["reactions", "Reactions"], ["comments", "Comments"], ["reposts", "Reposts"], ["linkClicks", "Link clicks"], ["enquiries", "Enquiries"]] as const;
export function MetricsForm({ id }: { id: string }) {
  const router = useRouter(); const [v, setV] = useState<Record<string, string>>({}); const [msg, setMsg] = useState("");
  async function save() {
    const body: Record<string, number | null> = {};
    for (const [k] of FIELDS) { const s = (v[k] ?? "").trim(); body[k] = s === "" ? null : Number(s); if (s !== "" && !/^\d+$/.test(s)) { setMsg("Whole numbers only."); return; } }
    const r = await fetch(`/api/drafts/${id}/metrics`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({})); setMsg(r.ok ? "Saved." : j.error || "Could not save."); if (r.ok) router.refresh();
  }
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "end" }}>
      {FIELDS.map(([k, label]) => <label key={k} style={{ fontSize: 12 }}>{label}<br /><input inputMode="numeric" size={7} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></label>)}
      <button className="btn" onClick={save}>Save reading</button><span role="status" aria-live="polite">{msg}</span>
    </div>
  );
}

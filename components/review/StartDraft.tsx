"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function StartDraft({ storyId }: { storyId: string }) {
  const router = useRouter(); const [err, setErr] = useState("");
  async function go() {
    const r = await fetch("/api/drafts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ storyId }) });
    const j = await r.json().catch(() => ({})); if (r.ok) router.push(`/review/${j.id}`); else setErr(j.error || "Could not start.");
  }
  return <span><button className="btn" onClick={go}>Start caption template</button> {err && <em role="alert">{err}</em>}</span>;
}

"use client";
import { useState } from "react";
import { InkLoader } from "./InkLoader";

export function PrintButton({ label = "Print today's edition" }: { label?: string }) {
  const [state, setState] = useState<"idle" | "busy" | "error">("idle"); const [msg, setMsg] = useState("");
  async function go() {
    setState("busy"); setMsg("");
    try {
      const r = await fetch("/api/runs", { method: "POST" });
      const j = (await r.json().catch(() => ({}))) as { message?: string; error?: string };
      if (r.ok) { window.location.reload(); return; }
      setMsg(j.message ?? j.error ?? "The run failed."); setState("error");
    } catch { setMsg("Could not reach the server."); setState("error"); }
  }
  return (
    <>
      {state === "busy" && <div className="overlay" aria-busy="true"><div className="overlay__panel"><InkLoader /></div></div>}
      <button className="btn" onClick={go} disabled={state === "busy"}>{label}</button>
      {state === "error" && <p role="alert" style={{ color: "var(--accent)", marginTop: 12 }}>{msg}</p>}
    </>
  );
}

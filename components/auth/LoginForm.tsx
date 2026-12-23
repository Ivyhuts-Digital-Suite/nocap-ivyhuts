"use client";
import { useState } from "react";
import { Wordmark } from "@/components/shared/Wordmark";

export function LoginForm({ next }: { next: string }) {
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr("");
    const f = new FormData(e.currentTarget);
    try {
      const r = await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: f.get("email"), password: f.get("password"), next }) });
      const j = (await r.json()) as { ok?: boolean; next?: string; error?: string };
      if (r.ok && j.ok) { window.location.assign(j.next ?? "/"); return; }
      setErr(j.error ?? "Could not sign in.");
    } catch { setErr("Could not reach the server."); }
    setBusy(false);
  }
  return (
    <main className="sheet paper" style={{ maxWidth: 520, margin: "10vh auto" }}>
      <div className="page-inner" style={{ textAlign: "center" }}>
        <Wordmark size="nameplate" />
        <p className="masthead__descriptor">Housing to Hiring</p>
        <div className="rule--double" />
        <form onSubmit={submit} style={{ textAlign: "left", display: "grid", gap: 14, margin: "24px 0" }}>
          <h1 className="hl hl--m" tabIndex={-1}>Sign in</h1>
          <label className="label">Email<input name="email" type="email" required autoComplete="username" className="search-input" style={{ fontSize: 18 }} /></label>
          <label className="label">Password<input name="password" type="password" required autoComplete="current-password" className="search-input" style={{ fontSize: 18 }} /></label>
          <p role="alert" aria-live="polite" style={{ color: "var(--accent)", minHeight: 24 }}>{err}</p>
          <button className="btn" disabled={busy}>{busy ? "Signing in" : "Sign in"}</button>
        </form>
        <p className="muted" style={{ fontSize: 14 }}>Private edition for the IvyHuts team. Not for publication.</p>
      </div>
    </main>
  );
}

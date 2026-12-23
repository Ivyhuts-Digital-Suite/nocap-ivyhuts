"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function CreativeUpload({ id, approved }: { id: string; approved: boolean }) {
  const router = useRouter(); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget; setBusy(true); setMsg("Uploading…");
    const r = await fetch(`/api/drafts/${id}/creative`, { method: "POST", body: new FormData(form) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) { setMsg(j.error || "The upload failed."); return; }
    setMsg("Uploaded."); form.reset(); router.refresh();
  }
  return (
    <form onSubmit={send}>
      <p><input type="file" name="file" accept="image/png,image/jpeg,application/pdf" required aria-label="Creative file" /></p>
      <p><label><input type="checkbox" name="rights" value="yes" required /> IvyHuts has the rights to use this file (and any people or marks in it).</label></p>
      <p><input name="note" placeholder="Rights note: source or licence" maxLength={300} style={{ width: "100%" }} /></p>
      <p><button className="btn" disabled={busy}>Upload creative</button> {approved && <em>Uploading withdraws the approval.</em>} <span role="status" aria-live="polite">{msg}</span></p>
    </form>
  );
}

"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

interface Props {
  id: string; role: string; publisher: boolean; userId: string; status: string; writerId: string | null; locked: boolean;
  initial: { caption: string; workingTitle: string; creativeDirection: string; altText: string };
  lint: { rule: string; severity: string; message: string }[];
  checklist: { id: string; label: string }[];
}
const MIN: Record<string, number> = { writer: 1, editor: 2, approver: 3, admin: 4 };

export function ReviewDesk(p: Props) {
  const router = useRouter(); const rank = MIN[p.role] ?? 0;
  const [f, setF] = useState(p.initial); const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const [comment, setComment] = useState(""); const [liveUrl, setLiveUrl] = useState(""); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(f) !== JSON.stringify(p.initial);

  async function call(url: string, method: string, body: unknown, ok: string) {
    setBusy(true); setMsg("");
    const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok || j.ok === false) { setMsg(j.error || "That did not work."); return false; }
    setMsg(ok); router.refresh(); return true;
  }
  const save = () => call(`/api/drafts/${p.id}`, "PATCH", f, "Saved. Lint re-run.");
  const act = (action: string, extra: object = {}) => call(`/api/drafts/${p.id}/action`, "POST", { action, comment: comment || undefined, ...extra }, `Done: ${action.replace("_", " ")}.`).then((ok) => ok && setComment(""));
  const canPost = rank >= 2 || p.publisher; const s = p.status; const canEdit = !p.locked;
  const allTicked = p.checklist.every((c) => ticks[c.id]);

  return (
    <div className="desk">
      <div className="boxed" role="note"><div className="kicker">DRAFT — REQUIRES HUMAN REVIEW</div><p>This app never posts to LinkedIn. A person posts it manually, then pastes the live link here.</p></div>
      <label className="kicker" htmlFor="title">Working title</label>
      <input id="title" value={f.workingTitle} disabled={!canEdit} onChange={(e) => setF({ ...f, workingTitle: e.target.value })} style={{ width: "100%" }} />
      <label className="kicker" htmlFor="cap">Caption</label>
      <textarea id="cap" rows={16} value={f.caption} disabled={!canEdit} onChange={(e) => setF({ ...f, caption: e.target.value })} style={{ width: "100%", font: "inherit" }} />
      <label className="kicker" htmlFor="cd">Creative direction</label>
      <textarea id="cd" rows={3} value={f.creativeDirection} disabled={!canEdit} onChange={(e) => setF({ ...f, creativeDirection: e.target.value })} style={{ width: "100%", font: "inherit" }} />
      <label className="kicker" htmlFor="alt">Alt text</label>
      <textarea id="alt" rows={2} value={f.altText} disabled={!canEdit} onChange={(e) => setF({ ...f, altText: e.target.value })} style={{ width: "100%", font: "inherit" }} />
      {canEdit && <p><button className="btn" disabled={busy || !dirty} onClick={save}>Save and re-check</button> {s === "approved" && <em>Saving withdraws the approval.</em>}</p>}

      <section className="boxed boxed--soft" aria-label="Lint">
        <div className="kicker">Checks ({p.lint.filter((l) => l.severity === "error").length} errors)</div>
        {p.lint.length === 0 ? <p>No issues found.</p> : <ul>{p.lint.map((l, i) => <li key={i}><strong>{l.severity === "error" ? "Error" : "Warning"}:</strong> {l.message}</li>)}</ul>}
      </section>

      {(s === "in_review" && rank >= 3) && (
        <section className="boxed" aria-label="Checklist">
          <div className="kicker">Pre-publication checklist</div>
          {p.checklist.map((c) => <label key={c.id} style={{ display: "block" }}><input type="checkbox" checked={!!ticks[c.id]} onChange={(e) => setTicks({ ...ticks, [c.id]: e.target.checked })} /> {c.label}</label>)}
        </section>
      )}

      <label className="kicker" htmlFor="cm">Comment or reason</label>
      <textarea id="cm" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} style={{ width: "100%", font: "inherit" }} />
      {s === "approved" && canPost && <><label className="kicker" htmlFor="lu">Live LinkedIn post link</label><input id="lu" value={liveUrl} onChange={(e) => setLiveUrl(e.target.value)} placeholder="https://www.linkedin.com/…" style={{ width: "100%" }} /></>}
      <p style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {(s === "draft" || s === "changes_required") && <button className="btn" disabled={busy || dirty} onClick={() => act("submit")}>Submit for review</button>}
        {s === "in_review" && rank >= 2 && <button className="btn" disabled={busy} onClick={() => act("request_changes")}>Request changes</button>}
        {s === "in_review" && rank >= 3 && <button className="btn" disabled={busy || !allTicked} onClick={() => act("approve", { checklist: ticks })}>Approve this exact version</button>}
        {s === "approved" && canPost && <button className="btn" disabled={busy} onClick={() => act("publish", { liveUrl })}>Mark as posted</button>}
        {rank >= 2 && ["draft", "in_review", "changes_required"].includes(s) && <><button className="btn" disabled={busy} onClick={() => act("hold")}>Hold</button><button className="btn" disabled={busy} onClick={() => act("reject")}>Reject</button></>}
        {rank >= 2 && ["on_hold", "rejected", "approved"].includes(s) && <button className="btn" disabled={busy} onClick={() => act("reopen")}>Reopen as draft</button>}
        <button className="btn" disabled={busy || !comment.trim()} onClick={() => call(`/api/drafts/${p.id}/action`, "POST", { action: "comment", comment }, "Comment added.").then((ok) => ok && setComment(""))}>Add comment only</button>
      </p>
      <p role="status" aria-live="polite">{msg}</p>
    </div>
  );
}

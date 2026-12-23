"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";

export function PostActions({ id, caption, title }: { id: string; caption: string; title: string }) {
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const [view, setView] = useState<{ src: string; name: string } | null>(null);
  const url = `/api/posts/${encodeURIComponent(id)}`;
  const close = useCallback(() => setView((v) => { if (v?.src.startsWith("blob:")) URL.revokeObjectURL(v.src); return null; }), []);
  useEffect(() => {
    if (!view) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  }, [view, close]);

  /** Fetch once, save the file, and show exactly that file on screen. */
  async function download(init?: RequestInit) {
    setBusy(true); setMsg("Making your post…");
    try {
      const r = await fetch(url, init);
      if (!r.ok) { const j = await r.json().catch(() => ({})); setMsg(j.error || "That did not work."); return; }
      const name = r.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "ivyhuts-linkedin-post.png";
      const src = URL.createObjectURL(await r.blob());
      const a = document.createElement("a"); a.href = src; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setView({ src, name }); setMsg(`Saved as ${name} in your Downloads folder.`);
    } catch { setMsg("The download failed. Is the app still running?"); }
    finally { setBusy(false); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(caption); setMsg("Caption copied. Paste it into LinkedIn."); }
    catch { setMsg("Could not copy. Select the caption text and copy it."); }
  }
  const withPhoto = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); void download({ method: "POST", body: new FormData(e.currentTarget) }); };

  return (
    <div>
      <button className="post-thumb" onClick={() => setView({ src: url, name: "" })} aria-label={`View the post: ${title}`}>
        <img className="post-preview" src={url} alt={`Post image: ${title}`} width={1080} height={1350} loading="lazy" />
      </button>
      <p style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button className="btn" disabled={busy} onClick={() => download()}>Download post image</button>
        <button className="btn" onClick={copy}>Copy caption</button>
      </p>
      <details><summary>Use my own photo</summary>
        <form onSubmit={withPhoto}>
          <p><input type="file" name="photo" accept="image/png,image/jpeg" required aria-label="Your photo" /></p>
          <p><label><input type="checkbox" name="rights" value="yes" required /> I have the right to use this photo.</label></p>
          <button className="btn" disabled={busy}>Download with this photo</button>
        </form>
      </details>
      <p role="status" aria-live="polite">{msg}</p>
      {view && (
        <div className="post-view" role="dialog" aria-modal="true" aria-label="Your LinkedIn post" onClick={close}>
          <div className="post-view__box" onClick={(e) => e.stopPropagation()}>
            <p style={{ display: "flex", justifyContent: "space-between", gap: 8, marginTop: 0 }}>
              <strong>{view.name ? "Downloaded" : "Your post"}</strong><button className="btn" autoFocus onClick={close}>Close</button>
            </p>
            {view.name && <p><small>Saved as {view.name} in your Downloads folder.</small></p>}
            <img src={view.src} alt={`Post image: ${title}`} />
            <p><button className="btn" onClick={copy}>Copy caption</button> <small role="status">{msg.startsWith("Caption") ? msg : ""}</small></p>
            <pre className="post-caption">{caption}</pre>
          </div>
        </div>
      )}
    </div>
  );
}

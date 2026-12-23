import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LabelBar } from "@/components/newspaper/furniture";
import { Wordmark } from "@/components/shared/Wordmark";
import { ReviewDesk } from "@/components/review/ReviewDesk";
import { getSession } from "@/lib/auth/guard";
import { getDb } from "@/lib/db/client";
import { getDraft, lintOf } from "@/lib/review/store";
import { CreativeUpload } from "@/components/review/CreativeUpload";
import { canUploadCreative, CHECKLIST, editEffect, type DraftStatus } from "@/lib/review/workflow";

export const dynamic = "force-dynamic";
export default async function DraftPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const session = await getSession(); if (!session) redirect(`/login?next=/review/${id}`);
  const data = await getDraft(await getDb(), id); if (!data) notFound();
  const { draft: d, revisions, reviews } = data;
  let facts: { text: string; status: string; sourceUrl?: string }[] = []; try { facts = JSON.parse(d.keyFacts ?? "[]"); } catch { /* none */ }
  let caveats: string[] = []; try { caveats = JSON.parse(d.caveats ?? "[]"); } catch { /* none */ }
  return (
    <main className="sheet paper" style={{ margin: "32px auto" }}>
      <div className="page-inner settings-grid">
        <div><Wordmark size="small" href="/" /> <Link href="/review" className="linkish" style={{ marginLeft: 12 }}>← Review desk</Link></div>
        <h1 className="hl hl--xl">{d.workingTitle}</h1>
        <p>Status: <strong>{d.status.replace("_", " ")}</strong> · {d.market} · {d.pillar} · Source: {d.sourceUrl ? <a href={d.sourceUrl} rel="noopener noreferrer" target="_blank">{d.sourcePublisher}</a> : d.sourcePublisher} ({d.sourcePublishedAt})</p>
        {d.correctionsOrReason && <div className="boxed" role="note"><div className="kicker">Last reason</div><p>{d.correctionsOrReason}</p></div>}
        <ReviewDesk id={d.id} role={session.role} publisher={session.extra.includes("publisher")} userId={session.id} status={d.status} writerId={d.writerId} locked={!editEffect(d.status as DraftStatus).allowed}
          initial={{ caption: d.caption, workingTitle: d.workingTitle, creativeDirection: d.creativeDirection ?? "", altText: d.altText ?? "" }} lint={lintOf(d)} checklist={CHECKLIST} />
        <section className="boxed boxed--soft"><LabelBar label="Creative file" />
          {d.creativeFile ? <p><a href={`/api/drafts/${d.id}/creative`} target="_blank" rel="noopener">View the current file</a>. Check it before approving.</p> : <p>No file uploaded.</p>}
          {canUploadCreative(session) && editEffect(d.status as DraftStatus).allowed && <CreativeUpload id={d.id} approved={d.status === "approved"} />}
        </section>
        <section className="boxed boxed--soft"><LabelBar label="Downloads" />
          <p>{(["pdf", "png", "docx", "zip", "csv", "txt"] as const).map((f) => <a key={f} className="btn" style={{ marginRight: 8, textDecoration: "none" }} href={`/api/export/draft/${d.id}?format=${f}`}>{f.toUpperCase()}</a>)}</p>
          <p><small>Exports carry a DRAFT watermark unless this is the approved, unchanged version. No Guardian article text or photos are included. The ZIP holds the plain caption, alt text, HTML, CSV, DOCX and, where a browser is available, PDF and PNG.</small></p>
        </section>
        {facts.length > 0 && <section className="boxed boxed--soft"><LabelBar label="Key facts" /><ul>{facts.map((f, i) => <li key={i}>{f.text} <em>({f.status})</em> {f.sourceUrl && <a href={f.sourceUrl} rel="noopener noreferrer" target="_blank">source</a>}</li>)}</ul></section>}
        {caveats.length > 0 && <section className="boxed boxed--soft"><LabelBar label="Caveats" /><ul>{caveats.map((c, i) => <li key={i}>{c}</li>)}</ul></section>}
        <section className="boxed boxed--soft"><LabelBar label="History" />
          <ul>{reviews.map((r) => <li key={`r${r.id}`}><strong>{r.decision.replace("_", " ")}</strong> · {r.createdAt.slice(0, 16).replace("T", " ")}{r.comment ? ` — ${r.comment}` : ""}</li>)}
            {revisions.map((r) => <li key={`v${r.id}`}>Earlier caption saved · {r.createdAt.slice(0, 16).replace("T", " ")}{r.note ? ` — ${r.note}` : ""}</li>)}</ul>
          {reviews.length + revisions.length === 0 && <p>Nothing yet.</p>}
        </section>
      </div>
    </main>
  );
}

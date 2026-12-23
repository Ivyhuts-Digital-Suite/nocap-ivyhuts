import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, notInArray, isNotNull } from "drizzle-orm";
import { Notice, LabelBar } from "@/components/newspaper/furniture";
import { Wordmark } from "@/components/shared/Wordmark";
import { StartDraft } from "@/components/review/StartDraft";
import { getSession } from "@/lib/auth/guard";
import { getDb } from "@/lib/db/client";
import { drafts, stories } from "@/lib/db/schema";
import { listDrafts, lintOf } from "@/lib/review/store";

export const dynamic = "force-dynamic";
const label = (s: string) => s.replace("_", " ");

export default async function Review() {
  const session = await getSession(); if (!session) redirect("/login?next=/review");
  const db = await getDb(); const rows = await listDrafts(db);
  const used = rows.map((r) => r.storyId).filter((x): x is string => !!x);
  const free = await db.select().from(stories).where(used.length ? notInArray(stories.id, used) : isNotNull(stories.id)).orderBy(desc(stories.publishedAt)).limit(20);
  return (
    <main className="sheet paper" style={{ margin: "32px auto" }}>
      <div className="page-inner settings-grid">
        <div><Wordmark size="small" href="/" /> <Link href="/" className="linkish" style={{ marginLeft: 12 }}>← Back to the edition</Link></div>
        <h1 className="hl hl--xl">Review desk</h1>
        {session.role !== "writer" && <p><a href="/api/export/tracker">Download tracker (CSV)</a></p>}
        {rows.length === 0 ? <Notice kicker="Desk" title="No drafts yet">Drafts appear here after a run with an Anthropic key, or when you start a caption template below.</Notice> : (
          <section className="boxed boxed--soft"><LabelBar label="Drafts" />
            <table><thead><tr><th>Title</th><th>Market</th><th>Status</th><th>Errors</th></tr></thead><tbody>
              {rows.map((d) => <tr key={d.id}><td><Link href={`/review/${d.id}`}>{d.workingTitle}</Link></td><td>{d.market}</td><td>{label(d.status)}</td><td>{lintOf(d).filter((l) => l.severity === "error").length}</td></tr>)}
            </tbody></table></section>
        )}
        <section className="boxed"><LabelBar label="Stories without a draft" />
          {free.length === 0 ? <p>None stored yet. Print an edition with a Guardian key first.</p> : <table><tbody>{free.map((s) => <tr key={s.id}><td>{s.title}<br /><small>{s.market} · {s.source}</small></td><td><StartDraft storyId={s.id} /></td></tr>)}</tbody></table>}
        </section>
      </div>
    </main>
  );
}

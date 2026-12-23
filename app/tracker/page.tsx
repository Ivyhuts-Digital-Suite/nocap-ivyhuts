import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { LabelBar, Notice } from "@/components/newspaper/furniture";
import { Wordmark } from "@/components/shared/Wordmark";
import { MetricsForm } from "@/components/tracker/MetricsForm";
import { getSession, hasRole } from "@/lib/auth/guard";
import { getDb } from "@/lib/db/client";
import { metrics } from "@/lib/db/schema";
import { listDrafts } from "@/lib/review/store";

export const dynamic = "force-dynamic";
const ORDER = ["in_review", "changes_required", "draft", "approved", "published", "on_hold", "rejected"];

export default async function Tracker() {
  const s = await getSession(); if (!s) redirect("/login?next=/tracker");
  if (!hasRole(s, "editor")) return <main className="sheet paper" style={{ margin: "32px auto" }}><div className="page-inner"><Notice kicker="Tracker" title="Editors and above">Ask an editor. <Link href="/">Back</Link></Notice></div></main>;
  const db = await getDb(); const rows = (await listDrafts(db)).sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  const latest = new Map<string, typeof metrics.$inferSelect>();
  for (const d of rows.filter((r) => r.status === "published")) { const m = (await db.select().from(metrics).where(eq(metrics.draftId, d.id)).orderBy(desc(metrics.id)).limit(1))[0]; if (m) latest.set(d.id, m); }
  return (
    <main className="sheet paper" style={{ margin: "32px auto" }}>
      <div className="page-inner settings-grid">
        <div><Wordmark size="small" href="/" /> <Link href="/review" className="linkish" style={{ marginLeft: 12 }}>Review desk</Link> · <Link href="/report" className="linkish">Weekly report</Link></div>
        <h1 className="hl hl--xl">Tracker</h1>
        <p><a href="/api/export/tracker">Download tracker (CSV)</a></p>
        <section className="boxed boxed--soft"><LabelBar label="All drafts" />
          {rows.length === 0 ? <p>No drafts yet.</p> : <table><thead><tr><th>Title</th><th>Market</th><th>Status</th><th>Planned</th><th>Posted</th></tr></thead><tbody>
            {rows.map((d) => <tr key={d.id}><td><Link href={`/review/${d.id}`}>{d.workingTitle}</Link></td><td>{d.market}</td><td>{d.status.replace("_", " ")}</td><td>{d.plannedDate ?? ""}</td><td>{d.actualDate ? (d.liveUrl ? <a href={d.liveUrl} rel="noopener noreferrer" target="_blank">{d.actualDate}</a> : d.actualDate) : ""}</td></tr>)}
          </tbody></table>}
        </section>
        <section className="boxed"><LabelBar label="Engagement (typed in from LinkedIn)" />
          {rows.filter((d) => d.status === "published").length === 0 ? <p>Nothing posted yet. Mark a draft as posted on its review page first.</p> :
            rows.filter((d) => d.status === "published").map((d) => { const m = latest.get(d.id); return (
              <div key={d.id} style={{ borderTop: "1px solid var(--rule)", padding: "8px 0" }}>
                <strong>{d.workingTitle}</strong>{" "}<small>{m ? `Latest: ${m.impressions ?? "–"} impressions, ${m.reactions ?? "–"} reactions, ${m.comments ?? "–"} comments, ${m.reposts ?? "–"} reposts, ${m.linkClicks ?? "–"} clicks, ${m.enquiries ?? "–"} enquiries (${m.recordedAt.slice(0, 10)})` : "No figures yet."}</small>
                <MetricsForm id={d.id} />
              </div>); })}
          <p><small>Each reading is stored. The weekly report uses the latest reading per post. Nothing is pulled from LinkedIn automatically.</small></p>
        </section>
      </div>
    </main>
  );
}

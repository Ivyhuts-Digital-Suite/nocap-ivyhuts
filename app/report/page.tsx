import Link from "next/link";
import { redirect } from "next/navigation";
import { LabelBar, Notice } from "@/components/newspaper/furniture";
import { Wordmark } from "@/components/shared/Wordmark";
import { getSession, hasRole } from "@/lib/auth/guard";
import { getDb } from "@/lib/db/client";
import { addDays, loadSnapshot, weekStart, weeklyReport } from "@/lib/report/weekly";

export const dynamic = "force-dynamic";
export default async function Report({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const s = await getSession(); if (!s) redirect("/login?next=/report");
  if (!hasRole(s, "editor")) return <main className="sheet paper" style={{ margin: "32px auto" }}><div className="page-inner"><Notice kicker="Report" title="Editors and above">Ask an editor. <Link href="/">Back</Link></Notice></div></main>;
  const q = (await searchParams).week; const start = weekStart(q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : new Date());
  const db = await getDb(); const thisWeek = weekStart(new Date());
  const snap = start < thisWeek ? await loadSnapshot(db, start) : null;
  const r = snap ?? await weeklyReport(db, start);
  const list = (o: Record<string, number>) => Object.entries(o).map(([k, v]) => `${k} ${v}`).join(", ") || "none";
  return (
    <main className="sheet paper" style={{ margin: "32px auto" }}>
      <div className="page-inner settings-grid">
        <div><Wordmark size="small" href="/" /> <Link href="/tracker" className="linkish" style={{ marginLeft: 12 }}>Tracker</Link></div>
        <h1 className="hl hl--xl">Weekly report</h1>
        <p><Link href={`/report?week=${addDays(start, -7)}`}>← Previous week</Link> · <strong>{r.weekStart} to {r.weekEnd}</strong> · {start < thisWeek && <Link href={`/report?week=${addDays(start, 7)}`}>Next week →</Link>} · <a href={`/api/export/report?week=${start}`}>Download (Markdown)</a> · <small>{snap ? `Saved snapshot from ${snap.generatedAt.slice(0, 10)}` : "Live figures"}</small></p>
        <section className="boxed boxed--soft"><LabelBar label="Pipeline" />
          <table><tbody>
            <tr><th>Editions stored</th><td>{r.editions}</td></tr><tr><th>Stories stored</th><td>{r.storiesScanned}</td></tr>
            <tr><th>Removed by relevance filter</th><td>{r.rejectedByFilter}</td></tr><tr><th>Average SOP score</th><td>{r.avgScore ?? "n/a"} ({r.scored} scored)</td></tr>
            <tr><th>Drafts created</th><td>{r.drafts.created} ({list(r.drafts.byStatus)})</td></tr>
            <tr><th>AI use (estimate)</th><td>{r.ai.calls} calls, {r.ai.searches} searches, about ${r.ai.costUsd}</td></tr>
          </tbody></table></section>
        <section className="boxed"><LabelBar label="Published" />
          {r.published.length === 0 ? <p>Nothing was posted this week.</p> : <ul>{r.published.map((p) => <li key={p.id}>{p.date} · {p.market} · <Link href={`/review/${p.id}`}>{p.title}</Link>{p.liveUrl && <> · <a href={p.liveUrl} rel="noopener noreferrer" target="_blank">post</a></>}</li>)}</ul>}
          <p>Markets: {list(r.byMarket)}. Pillars: {list(r.byPillar)}.</p>
          <p>Engagement (latest reading, {r.engagement.posts} post(s) with figures): {r.engagement.impressions} impressions, {r.engagement.reactions} reactions, {r.engagement.comments} comments, {r.engagement.reposts} reposts, {r.engagement.linkClicks} link clicks, {r.engagement.enquiries} enquiries.</p>
        </section>
        {r.notes.length > 0 && <section className="boxed" role="note"><LabelBar label="Notes" /><ul>{r.notes.map((n, i) => <li key={i}>{n}</li>)}</ul></section>}
      </div>
    </main>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { Colophon, LabelBar, Notice } from "@/components/newspaper/furniture";
import { Wordmark } from "@/components/shared/Wordmark";
import { guardianClient } from "@/lib/news/guardian/client";
import { licenceWarning } from "@/lib/edition/today";
import { QueryEditor } from "@/components/settings/QueryEditor";
import { getSession, hasRole } from "@/lib/auth/guard";
import { getDb } from "@/lib/db/client";
import { listQueryRows } from "@/lib/db/queries";
import { ClaimsFlags } from "@/components/settings/ClaimsFlags";
import { loadClaimFlags } from "@/lib/ai/pipeline";

export const dynamic = "force-dynamic";

export default async function Settings() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!hasRole(session, "admin")) return <main className="sheet paper" style={{ margin: "32px auto" }}><div className="page-inner"><Notice kicker="Settings" title="Admins only">Ask an admin to change settings. <Link href="/">Back</Link></Notice></div></main>;
  const rows = (await listQueryRows(await getDb())).map((r) => ({ id: r.id, label: r.label, q: r.q, sections: JSON.parse(r.sectionsJson) as string[], enabled: r.enabled }));
  const c = guardianClient();
  const warn = licenceWarning();
  const keyType = process.env.GUARDIAN_KEY_TYPE || "developer";
  const q = c?.quota;
  return (
    <main className="sheet paper" style={{ margin: "32px auto" }}>
      <div className="page-inner settings-grid">
        <div><Wordmark size="small" href="/" /> <Link href="/" className="linkish" style={{ marginLeft: 12 }}>← Back to the edition</Link></div>
        <h1 className="hl hl--xl">Settings</h1>
        {warn && <div className="boxed" role="alert"><div className="kicker">Licence warning</div><p>{warn}</p></div>}
        <section className="boxed boxed--soft">
          <LabelBar label="Company claims by market" />
          <ClaimsFlags initial={(await loadClaimFlags(await getDb())) as Record<string, boolean>} />
        </section>
        <section className="boxed boxed--soft">
          <LabelBar label="Guardian" />
          <table><tbody>
            <tr><th>Mode</th><td>{c ? "Live (key present, never shown)" : "Demo (no GUARDIAN_API_KEY)"}</td></tr>
            <tr><th>Key type</th><td>{keyType}</td></tr>
            <tr><th>Requests today</th><td>{q ? `${q.used} used, ${q.remaining} left of ${q.budget} (counted by this app)` : "n/a"}</td></tr>
            <tr><th>Rate-limit headers</th><td>{q && Object.keys(q.rateLimitHeaders).length ? <code>{JSON.stringify(q.rateLimitHeaders)}</code> : "None seen yet in this server session."}</td></tr>
            <tr><th>Content TTL</th><td>{process.env.GUARDIAN_CONTENT_TTL_HOURS || 24} hours (unconfirmed against the terms)</td></tr>
            <tr><th>Guardian text to AI</th><td>{process.env.GUARDIAN_AI_PROCESSING === "true" ? "ON" : "OFF (default)"}</td></tr>
            <tr><th>Guardian images</th><td>{process.env.GUARDIAN_SHOW_IMAGES === "true" ? "Shown" : "Hidden until the image terms are confirmed (GUARDIAN_SHOW_IMAGES=true)"}</td></tr>
          </tbody></table>
        </section>
        <section>
          <LabelBar label="Query plan" meta="Stored in the database" />
          <QueryEditor rows={rows} />
          <p className="muted" style={{ fontSize: 14 }}>Section IDs are checked against the Guardian sections list on each run; unknown ones are skipped, not guessed.</p>
        </section>
        {!c && <Notice kicker="Demo mode" title="No Guardian key">Add GUARDIAN_API_KEY to .env.local to print a live edition. Until then every story is fictional and approval stays disabled.</Notice>}
        <Colophon />
      </div>
    </main>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { Colophon, LabelBar, Notice } from "@/components/newspaper/furniture";
import { Wordmark } from "@/components/shared/Wordmark";
import { getSession } from "@/lib/auth/guard";
import { getDb } from "@/lib/db/client";
import { listEditions } from "@/lib/db/editions";
import { longDate } from "@/lib/utils/dates";

export const dynamic = "force-dynamic";
export default async function Archive() {
  if (!(await getSession())) redirect("/login");
  const list = await listEditions(await getDb());
  return (
    <main className="sheet paper" style={{ margin: "32px auto" }}>
      <div className="page-inner">
        <div><Wordmark size="small" href="/" /> <Link href="/" className="linkish" style={{ marginLeft: 12 }}>← Today&apos;s edition</Link></div>
        <h1 className="hl hl--xl" style={{ margin: "16px 0" }}>Archive</h1>
        <LabelBar label="Past editions" meta={`${list.length} stored`} />
        {list.length === 0 ? <Notice kicker="Archive" title="No editions stored yet">Editions are stored when a live edition is printed. Demo editions are never stored.</Notice> : (
          <ul className="index-list" style={{ maxWidth: 720 }}>
            {list.map((e) => <li key={e.date}><Link href={`/edition/${e.date}`} className="story-link" style={{ width: "auto" }}>{longDate(e.date)}</Link><span className="dots" /><span className="pg">{e.stories} stories · <a href={`/api/export/edition/${e.date}?format=pdf`}>PDF</a> · <a href={`/api/export/edition/${e.date}?format=csv`}>CSV</a></span></li>)}
          </ul>
        )}
        <p className="muted" style={{ fontSize: 14, marginTop: 20 }}>Archived editions keep our summaries, scores and links to the original. Guardian text and images are removed after the licence period.</p>
        <Colophon />
      </div>
    </main>
  );
}

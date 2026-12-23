import Link from "next/link";
import { redirect } from "next/navigation";
import { Notice } from "@/components/newspaper/furniture";
import { Wordmark } from "@/components/shared/Wordmark";
import { PrintButton } from "@/components/shared/PrintButton";
import { PostActions } from "@/components/posts/PostActions";
import { getSession } from "@/lib/auth/guard";
import { loadEdition } from "@/lib/edition/load";
import { latestDraft } from "@/lib/post/load";
import { shareCaption, usableCaption } from "@/lib/post/card";

export const dynamic = "force-dynamic";
export default async function Posts({ searchParams }: { searchParams: Promise<{ story?: string }> }) {
  if (!(await getSession())) redirect("/login?next=/posts");
  const { story } = await searchParams;
  const l = await loadEdition();
  const all = "edition" in l ? l.edition.pages.flatMap((p) => p.articleIds).filter((id, i, ids) => ids.indexOf(id) === i).map((id) => l.edition.articles[id]).filter(Boolean) : [];
  const list = story && all.some((a) => a.id === story) ? all.filter((a) => a.id === story) : all;
  const items = await Promise.all(list.map(async (a) => { const d = a.demo ? null : await latestDraft(a.id); return { a, caption: shareCaption(a, d?.caption), written: !!usableCaption(d?.caption), approved: d?.status === "approved" || d?.status === "published" }; }));
  return (
    <main className="sheet paper" style={{ margin: "32px auto" }}>
      <div className="page-inner settings-grid">
        <div><Wordmark size="small" href="/" /> <Link href="/" className="linkish" style={{ marginLeft: 12 }}>← Today&apos;s edition</Link>{story && <> · <Link href="/posts" className="linkish">All posts</Link></>}</div>
        <h1 className="hl hl--xl">LinkedIn posts</h1>
        <p>Download the image, copy the caption, and post both on LinkedIn yourself. Read the caption and the source before you post.</p>
        {items.length === 0 ? <><Notice kicker="Today" title="Today's edition is not printed yet">{"error" in l ? l.error : "Print it first, then come back here."}</Notice><PrintButton /></> : (
          <div className="post-grid">
            {items.map(({ a, caption, written, approved }) => (
              <article key={a.id} className="boxed boxed--soft">
                <PostActions id={a.id} caption={caption} title={a.title} />
                <pre className="post-caption">{caption}</pre>
                <p><small>{a.demo ? "Demo story: fictional. Do not post it." : written ? (approved ? "Caption from an approved draft." : "Caption from a draft that is not approved yet. Check every fact.") : "Caption gives only the headline, publisher, date and link."}{a.sourceUrl && <> <a href={a.sourceUrl} target="_blank" rel="noopener noreferrer">Open the source</a></>}</small></p>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

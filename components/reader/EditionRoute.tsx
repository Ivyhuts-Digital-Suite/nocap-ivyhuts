import Link from "next/link";
import { redirect } from "next/navigation";
import { Reader } from "./Reader";
import { LoadError } from "@/components/shared/LoadError";
import { PrintButton } from "@/components/shared/PrintButton";
import { Notice } from "@/components/newspaper/furniture";
import { getSession, hasRole } from "@/lib/auth/guard";
import { loadEdition } from "@/lib/edition/load";
import { licenceWarning } from "@/lib/edition/today";
import { longDate } from "@/lib/utils/dates";

export async function EditionRoute({ date, sp }: { date?: string; sp: { page?: string; article?: string } }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const loaded = await loadEdition(date);
  if ("error" in loaded) return <LoadError message={loaded.error} />;
  if ("unprinted" in loaded) {
    const canPrint = hasRole(session, "editor");
    return (
      <main className="sheet paper" style={{ margin: "40px auto" }}>
        <div className="page-inner" style={{ textAlign: "center" }}>
          <Notice kicker="Not printed" title={`No edition for ${longDate(loaded.unprinted)}`}>
            {canPrint && !date ? "Today's edition has not been printed yet." : "No edition was stored for this date."}
          </Notice>
          {canPrint && !date && <PrintButton />}
          <p style={{ marginTop: 20 }}><Link href="/edition" className="linkish">Open the archive</Link></p>
        </div>
      </main>
    );
  }
  const edition = loaded.edition;
  const n = parseInt(sp.page ?? "1", 10);
  const page = Number.isFinite(n) ? Math.min(Math.max(1, n), edition.pages.length) : 1;
  return <Reader warning={licenceWarning()} user={{ name: session.name, role: session.role }} edition={edition} initialPage={page} initialArticle={sp.article && edition.articles[sp.article] ? sp.article : null} />;
}

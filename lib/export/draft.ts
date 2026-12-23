import "server-only";
import { eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { drafts } from "@/lib/db/schema";
import { lintOf } from "@/lib/review/store";
import { contentHash } from "@/lib/review/workflow";
import { DRAFT_LABEL } from "@/lib/verify/claims-guard";
import type { LintIssue } from "@/lib/verify/lint";

export interface ExportDraft {
  id: string; title: string; status: string; market: string; pillar: string; caption: string;
  sourcePublisher: string; sourceUrl: string; sourceDate: string;
  keyFacts: { text: string; status: string; sourceUrl?: string }[]; caveats: string[];
  creativeDirection: string; altText: string; hashtags: string[];
  lint: LintIssue[]; approvedVersion: boolean; label: string;
}
const arr = <T,>(s: string | null, d: T[]): T[] => { try { const v = JSON.parse(s ?? "[]"); return Array.isArray(v) ? v : d; } catch { return d; } };

/** Only our own drafted text, verified facts and source links. Never Guardian body text, trail text or photos. */
export async function loadExportDraft(db: Db, id: string): Promise<ExportDraft | null> {
  const d = (await db.select().from(drafts).where(eq(drafts.id, id)).limit(1))[0]; if (!d) return null;
  const approvedVersion = (d.status === "approved" || d.status === "published") && !!d.approvedHash && d.approvedHash === contentHash(d);
  return {
    id: d.id, title: d.workingTitle, status: d.status, market: d.market ?? "", pillar: d.pillar ?? "", caption: d.caption,
    sourcePublisher: d.sourcePublisher ?? "", sourceUrl: d.sourceUrl ?? "", sourceDate: d.sourcePublishedAt ?? "",
    keyFacts: arr(d.keyFacts, []), caveats: arr<string>(d.caveats, []), creativeDirection: d.creativeDirection ?? "", altText: d.altText ?? "", hashtags: arr<string>(d.hashtags, []),
    lint: lintOf(d), approvedVersion, label: DRAFT_LABEL,
  };
}
export const safeName = (s: string) => (s.normalize("NFKD").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").slice(0, 60) || "draft");

import "server-only";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { drafts } from "@/lib/db/schema";
import { loadEdition } from "@/lib/edition/load";

export async function latestDraft(storyId: string) {
  return (await (await getDb()).select().from(drafts).where(eq(drafts.storyId, storyId)).orderBy(desc(drafts.updatedAt)).limit(1))[0] ?? null;
}
export async function loadPostStory(id: string, date?: string) {
  const l = await loadEdition(date); if (!("edition" in l)) return null;
  const article = l.edition.articles[id]; if (!article) return null;
  return { article, draft: article.demo ? null : await latestDraft(id), date: l.edition.date };
}

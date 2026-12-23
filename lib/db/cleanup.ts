import "server-only";
import { lte, sql } from "drizzle-orm";
import type { Db } from "./client";
import { storyContent } from "./schema";

/** Deletes expired Guardian text and images. IDs, URLs, headlines, our summaries, scores and drafts stay. */
export async function cleanupExpired(db: Db, now = new Date()): Promise<number> {
  const before = await db.select({ n: sql<number>`count(*)` }).from(storyContent).where(lte(storyContent.expiresAt, now.toISOString()));
  await db.delete(storyContent).where(lte(storyContent.expiresAt, now.toISOString()));
  return Number(before[0]?.n ?? 0);
}

import "server-only";
import { desc, eq } from "drizzle-orm";
import crypto from "node:crypto";
import type { Db } from "@/lib/db/client";
import { runs } from "@/lib/db/schema";
import { printEdition, isDemoMode } from "@/lib/edition/today";

const STALE_MS = 15 * 60_000;

export async function runStatus(db: Db) {
  const last = (await db.select().from(runs).orderBy(desc(runs.startedAt)).limit(1))[0];
  return { demo: isDemoMode(), last: last ? { id: last.id, status: last.status, stage: last.stage, message: last.message, startedAt: last.startedAt, finishedAt: last.finishedAt } : null };
}

/** One run at a time. A run still marked "running" after 15 minutes is treated as crashed. Each stage is saved. */
export async function startRun(db: Db, triggeredBy: string): Promise<{ started: boolean; ok?: boolean; message: string }> {
  const last = (await db.select().from(runs).orderBy(desc(runs.startedAt)).limit(1))[0];
  if (last?.status === "running" && Date.now() - new Date(last.startedAt).getTime() < STALE_MS) return { started: false, message: "A run is already in progress." };
  const id = crypto.randomUUID();
  await db.insert(runs).values({ id, startedAt: new Date().toISOString(), status: "running", stage: "start", triggeredBy });
  try {
    const e = await printEdition(db, id, async (stage) => { await db.update(runs).set({ stage }).where(eq(runs.id, id)); });
    const n = Object.keys(e.articles).length;
    const message = e.demo ? `Demo edition shown (${n} fictional stories). Nothing stored.` : `Printed ${n} stories.`;
    await db.update(runs).set({ status: "done", stage: "done", finishedAt: new Date().toISOString(), message, statsJson: JSON.stringify({ stories: n, notes: e.notes }) }).where(eq(runs.id, id));
    return { started: true, ok: true, message };
  } catch (err) {
    const message = err instanceof Error ? err.message : "The press stopped.";
    await db.update(runs).set({ status: "failed", finishedAt: new Date().toISOString(), message }).where(eq(runs.id, id));
    return { started: true, ok: false, message };
  }
}

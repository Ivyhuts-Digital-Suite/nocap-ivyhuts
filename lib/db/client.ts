import "server-only";
import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

export type Db = LibSQLDatabase<typeof schema>;

export function makeDb(url: string, authToken?: string): { db: Db; client: Client } {
  if (url.startsWith("file:") && !url.includes(":memory:")) fs.mkdirSync(path.dirname(url.slice(5)), { recursive: true });
  const client = createClient({ url, authToken: authToken || undefined });
  return { db: drizzle(client, { schema }), client };
}
export const MIGRATIONS = path.join(process.cwd(), "drizzle");
export async function migrateDb(db: Db) { await migrate(db, { migrationsFolder: MIGRATIONS }); }

let shared: Promise<Db> | null = null;
/** Lazily opens the database from DATABASE_URL and applies migrations once per process. */
export function getDb(): Promise<Db> {
  shared ??= (async () => {
    const { db } = makeDb(process.env.DATABASE_URL || "file:./data/ivyhuts.db", process.env.DATABASE_AUTH_TOKEN);
    await migrateDb(db);
    return db;
  })().catch((e) => { shared = null; throw e; });
  return shared;
}

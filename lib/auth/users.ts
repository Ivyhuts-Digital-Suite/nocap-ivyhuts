import "server-only";
import { eq } from "drizzle-orm";
import crypto from "node:crypto";
import type { Db } from "@/lib/db/client";
import { auditLog, users, type Role } from "@/lib/db/schema";
import { DUMMY_HASH, hashPassword, passwordProblem, verifyPassword } from "./password";

export async function createUser(db: Db, input: { email: string; name: string; password: string; role: Role; extraRoles?: string[] }) {
  const bad = passwordProblem(input.password); if (bad) throw new Error(bad);
  const id = crypto.randomUUID();
  await db.insert(users).values({ id, email: input.email.trim().toLowerCase(), name: input.name.trim(), passwordHash: await hashPassword(input.password), role: input.role, extraRoles: JSON.stringify(input.extraRoles ?? []) });
  return id;
}

/** Creates the first admin from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD when the table is empty. */
export async function ensureSeedAdmin(db: Db): Promise<void> {
  const email = process.env.SEED_ADMIN_EMAIL, password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) return;
  if ((await db.select({ id: users.id }).from(users).limit(1)).length) return;
  await createUser(db, { email, name: "Admin", password, role: "admin" });
}

export async function authenticate(db: Db, email: string, password: string) {
  const row = (await db.select().from(users).where(eq(users.email, email.trim().toLowerCase())).limit(1))[0];
  const ok = await verifyPassword(password, row?.passwordHash ?? DUMMY_HASH);
  if (!row || !ok || row.disabled) {
    await db.insert(auditLog).values({ action: "login_failed", detail: email.trim().toLowerCase().slice(0, 120) });
    return null;
  }
  await db.insert(auditLog).values({ userId: row.id, action: "login" });
  return { id: row.id, name: row.name, role: row.role };
}

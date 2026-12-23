import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { users, type Role } from "@/lib/db/schema";
import { COOKIE, verifySession } from "./session";
import { loginRequired } from "./open";

export const RANK: Record<Role, number> = { writer: 1, editor: 2, approver: 3, admin: 4 };
export interface Session { id: string; name: string; role: Role; extra: string[] }
const extras = (j: string): string[] => { try { const v = JSON.parse(j); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; } };

/** Server-side session: the cookie is verified, then the user is re-read so disabled or demoted users lose access at once. */
export async function getSession(): Promise<Session | null> {
  if (!loginRequired()) return { id: "local", name: "Team", role: "admin", extra: [] };
  const p = verifySession((await cookies()).get(COOKIE)?.value);
  if (!p) return null;
  const row = (await (await getDb()).select().from(users).where(eq(users.id, p.sub)).limit(1))[0];
  if (!row || row.disabled) return null;
  return { id: row.id, name: row.name, role: row.role, extra: extras(row.extraRoles) };
}
export const hasRole = (s: Session | null, min: Role) => !!s && RANK[s.role] >= RANK[min];

/** For route handlers: returns the session, or a ready 401/403 response. */
export async function requireRole(min: Role = "writer"): Promise<{ session: Session } | { denied: NextResponse }> {
  const s = await getSession();
  if (!s) return { denied: NextResponse.json({ error: "Login required." }, { status: 401 }) };
  if (!hasRole(s, min)) return { denied: NextResponse.json({ error: "Your role cannot do this." }, { status: 403 }) };
  return { session: s };
}

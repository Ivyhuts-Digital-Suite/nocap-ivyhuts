import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { authenticate, ensureSeedAdmin } from "@/lib/auth/users";
import { COOKIE, cookieOptions, safeNext, signSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";
const B = z.object({ email: z.string().email().max(200), password: z.string().min(1).max(200), next: z.string().max(300).optional() });

export async function POST(req: NextRequest) {
  const b = B.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });
  const db = await getDb();
  await ensureSeedAdmin(db);
  const u = await authenticate(db, b.data.email, b.data.password);
  if (!u) return NextResponse.json({ error: "Email or password is not right." }, { status: 401 });
  let token: string;
  try { token = signSession({ sub: u.id, role: u.role, name: u.name }); }
  catch { return NextResponse.json({ error: "The server has no AUTH_SECRET configured." }, { status: 503 }); }
  const res = NextResponse.json({ ok: true, next: safeNext(b.data.next) });
  res.cookies.set(COOKIE, token, cookieOptions());
  return res;
}

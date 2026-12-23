import { NextResponse } from "next/server";
import { COOKIE, cookieOptions } from "@/lib/auth/session";
export async function POST() { const r = NextResponse.json({ ok: true }); r.cookies.set(COOKIE, "", cookieOptions(0)); return r; }

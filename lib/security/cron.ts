import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { safeEqual } from "@/lib/auth/session";

/** Cron routes need `Authorization: Bearer <CRON_SECRET>`. No secret configured means closed. */
export function requireCron(req: NextRequest): NextResponse | null {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return NextResponse.json({ error: "CRON_SECRET is not configured." }, { status: 503 });
  const got = req.headers.get("authorization") ?? "";
  return got.startsWith("Bearer ") && safeEqual(got.slice(7), secret) ? null : NextResponse.json({ error: "Unauthorized." }, { status: 401 });
}

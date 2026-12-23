import crypto from "node:crypto";
import type { Role } from "@/lib/db/schema";

/** Stateless signed session cookie. The proxy verifies it without touching the database. */
export const COOKIE = "ivy_session";
export const SESSION_HOURS = 8;
export interface SessionPayload { sub: string; role: Role; name: string; exp: number }

export function authSecret(): string {
  const s = process.env.AUTH_SECRET;
  if (s && s.length >= 16) return s;
  if (process.env.NODE_ENV !== "production") return "dev-only-insecure-secret-change-me";
  throw new Error("AUTH_SECRET must be set (16+ characters) in production.");
}
const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const mac = (data: string, secret: string) => crypto.createHmac("sha256", secret).update(data).digest();

export function signSession(p: Omit<SessionPayload, "exp">, now = Date.now(), secret = authSecret()): string {
  const body = b64(JSON.stringify({ ...p, exp: Math.floor(now / 1000) + SESSION_HOURS * 3600 }));
  return `${body}.${b64(mac(body, secret))}`;
}
export function verifySession(token: string | undefined, now = Date.now(), secret?: string): SessionPayload | null {
  if (!token) return null;
  let sec: string; try { sec = secret ?? authSecret(); } catch { return null; }
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const want = mac(body, sec); let got: Buffer;
  try { got = Buffer.from(sig, "base64url"); } catch { return null; }
  if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString()) as SessionPayload;
    return typeof p.exp === "number" && p.exp * 1000 > now && p.sub && p.role ? p : null;
  } catch { return null; }
}
export const cookieOptions = (maxAge = SESSION_HOURS * 3600) => ({ httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge });

/** Only same-site relative paths are allowed as a post-login target. */
export function safeNext(n: string | null | undefined): string {
  return n && n.startsWith("/") && !n.startsWith("//") && !n.includes("\\") ? n : "/";
}
export function safeEqual(a: string, b: string): boolean {
  const x = crypto.createHash("sha256").update(a).digest(), y = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(x, y);
}

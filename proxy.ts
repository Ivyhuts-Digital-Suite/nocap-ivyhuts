import { NextResponse, type NextRequest } from "next/server";
import { BAD_UA, MAX_BODY, MAX_UPLOAD, SCANNER_PATH, hit, limitFor } from "@/lib/security/limits";
import { COOKIE, verifySession } from "@/lib/auth/session";
import { isLocalHost, loginRequired } from "@/lib/auth/open";

const PUBLIC = [/^\/login$/, /^\/api\/auth\/login$/, /^\/api\/cron\//, /^\/robots\.txt$/, /^\/icon\.svg$/, /^\/brand\//];

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (SCANNER_PATH.test(pathname)) return new NextResponse(null, { status: 404 });

  const isApi = pathname.startsWith("/api");
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const { max, windowMs } = limitFor(pathname);
  const r = hit(`${ip}:${isApi ? pathname.split("/").slice(0, 3).join("/") : "page"}`, max, windowMs);
  if (!r.ok) return new NextResponse("Too many requests", { status: 429, headers: { "Retry-After": String(r.retryAfter) } });

  if (isApi) {
    if (BAD_UA.test(req.headers.get("user-agent") ?? "")) return new NextResponse(null, { status: 403 });
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && !pathname.startsWith("/api/cron")) {
      const origin = req.headers.get("origin");
      let host = ""; try { host = origin ? new URL(origin).host : ""; } catch { /* bad origin */ }
      if (!host || host !== req.nextUrl.host) return new NextResponse("Bad origin", { status: 403 });
      const limit = /^\/api\/(drafts\/[^/]+\/creative|posts\/[^/]+)$/.test(pathname) ? MAX_UPLOAD + 64 * 1024 : MAX_BODY;
      if (Number(req.headers.get("content-length") ?? 0) > limit) return new NextResponse("Payload too large", { status: 413 });
    }
  }

  if (!loginRequired()) {
    if (!pathname.startsWith("/api/cron") && !isLocalHost(req.headers.get("host") ?? req.nextUrl.host)) return new NextResponse("Login is off, so this app only answers on its own computer. Set REQUIRE_LOGIN=true to share it.", { status: 403 });
    return NextResponse.next();
  }

  // Login on every page and route except the public ones. The cookie signature is checked here; routes re-check the user.
  if (!PUBLIC.some((p) => p.test(pathname))) {
    if (!verifySession(req.cookies.get(COOKIE)?.value)) {
      if (isApi) return NextResponse.json({ error: "Login required." }, { status: 401 });
      const url = req.nextUrl.clone(); url.pathname = "/login"; url.search = ""; url.searchParams.set("next", pathname + req.nextUrl.search);
      return NextResponse.redirect(url);
    }
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };

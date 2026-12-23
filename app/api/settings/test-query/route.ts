import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth/guard";
import { guardianClient, GuardianError } from "@/lib/news/guardian/client";

export const dynamic = "force-dynamic";
const B = z.object({ q: z.string().trim().min(2).max(300) });
export async function POST(req: NextRequest) {
  const a = await requireRole("admin"); if ("denied" in a) return a.denied;
  const body = B.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Provide a query of 2 to 300 characters." }, { status: 400 });
  const c = guardianClient();
  if (!c) return NextResponse.json({ error: "No GUARDIAN_API_KEY set (demo mode)." }, { status: 400 });
  try {
    const r = await c.search({ q: body.data.q, "page-size": 5, "show-fields": "headline" });
    return NextResponse.json({ total: r.total, titles: r.results.map((x) => x.webTitle), quota: c.quota });
  } catch (e) { return NextResponse.json({ error: e instanceof GuardianError ? e.message : "Test failed." }, { status: 502 }); }
}

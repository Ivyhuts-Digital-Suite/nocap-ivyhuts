import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/guard";
import { searchArchive } from "@/lib/db/editions";

export const dynamic = "force-dynamic";
const Q = z.object({ q: z.string().trim().min(2).max(120) });
export async function GET(req: NextRequest) {
  const a = await requireRole("writer"); if ("denied" in a) return a.denied;
  const p = Q.safeParse({ q: req.nextUrl.searchParams.get("q") ?? "" });
  if (!p.success) return NextResponse.json({ error: "Query must be 2 to 120 characters." }, { status: 400 });
  const rows = await searchArchive(await getDb(), p.data.q);
  return NextResponse.json({ stories: rows.map((r) => ({ id: r.id, title: r.title, source: r.source, url: r.url, date: r.date })) });
}

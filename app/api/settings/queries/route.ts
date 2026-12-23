import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/guard";
import { updateQuery } from "@/lib/db/queries";
import { auditLog } from "@/lib/db/schema";

export const dynamic = "force-dynamic";
const B = z.object({ id: z.string().min(1).max(60), q: z.string().trim().min(2).max(500).optional(), sections: z.array(z.string().regex(/^[a-z0-9-]{1,60}$/)).max(20).optional(), enabled: z.boolean().optional() });
export async function PUT(req: NextRequest) {
  const a = await requireRole("admin"); if ("denied" in a) return a.denied;
  const b = B.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: "Invalid query settings." }, { status: 400 });
  const db = await getDb();
  await updateQuery(db, b.data.id, b.data);
  await db.insert(auditLog).values({ userId: a.session.id, action: "query_updated", detail: b.data.id });
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/guard";
import { settings, auditLog } from "@/lib/db/schema";
import { loadClaimFlags } from "@/lib/ai/pipeline";

export const dynamic = "force-dynamic";
const MARKETS = ["SG", "MY", "BN", "UK", "AU", "CA", "US", "NZ", "IE", "GLOBAL"] as const;
export async function GET() { const a = await requireRole("admin"); if ("denied" in a) return a.denied; return NextResponse.json(await loadClaimFlags(await getDb())); }
/** Admin only. Flags are off by default; each market is switched on explicitly. */
export async function PUT(req: Request) {
  const a = await requireRole("admin"); if ("denied" in a) return a.denied;
  const p = z.partialRecord(z.enum(MARKETS), z.boolean()).safeParse(await req.json().catch(() => null)); if (!p.success) return NextResponse.json({ error: "Invalid flags." }, { status: 400 });
  const db = await getDb(); const v = JSON.stringify(p.data);
  await db.insert(settings).values({ key: "company_claims", valueJson: v }).onConflictDoUpdate({ target: settings.key, set: { valueJson: v } });
  await db.insert(auditLog).values({ userId: a.session.id, action: "company_claims_changed", detail: v });
  return NextResponse.json(p.data);
}

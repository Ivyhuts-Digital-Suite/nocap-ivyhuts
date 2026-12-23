import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/guard";
export const dynamic = "force-dynamic";
export async function GET() { const s = await getSession(); return s ? NextResponse.json({ name: s.name, role: s.role }) : NextResponse.json({ error: "Login required." }, { status: 401 }); }

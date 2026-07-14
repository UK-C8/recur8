import { NextRequest, NextResponse } from "next/server";
import { computeAndSaveSnapshot, getLatestSnapshot, getSnapshotHistory } from "@/lib/analytics";

export async function GET(req: NextRequest) {
  const tenantId = req.nextUrl.searchParams.get("tenantId");
  if (!tenantId) return NextResponse.json({ error: "tenantId required" }, { status: 400 });

  const [latest, history] = await Promise.all([
    getLatestSnapshot(tenantId),
    getSnapshotHistory(tenantId),
  ]);
  return NextResponse.json({ latest, history });
}

export async function POST(req: NextRequest) {
  const { tenantId, currency } = await req.json();
  if (!tenantId) return NextResponse.json({ error: "tenantId required" }, { status: 400 });
  await computeAndSaveSnapshot(tenantId, currency ?? "INR");
  return NextResponse.json({ ok: true });
}

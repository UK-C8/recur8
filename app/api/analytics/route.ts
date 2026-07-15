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
  const ct = req.headers.get("content-type") ?? "";
  let tenantId: string | null, currency = "INR";
  if (ct.includes("application/json")) {
    const body = await req.json();
    tenantId = body.tenantId; currency = body.currency ?? "INR";
  } else {
    const fd = await req.formData();
    tenantId = fd.get("tenantId") as string | null;
  }
  if (!tenantId) return NextResponse.json({ error: "tenantId required" }, { status: 400 });
  await computeAndSaveSnapshot(tenantId, currency);
  return NextResponse.redirect(new URL(`/analytics?tenantId=${tenantId}`, req.url));
}

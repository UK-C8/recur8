import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { runReconciliation } from "@/lib/reconciliation";

export async function GET(req: NextRequest) {
  const tenantId = req.nextUrl.searchParams.get("tenantId");
  if (!tenantId) return NextResponse.json({ error: "tenantId required" }, { status: 400 });

  const runs = await prisma.reconciliationRun.findMany({
    where: { tenant_id: tenantId },
    include: { mismatches: true },
    orderBy: { ran_at: "desc" },
    take: 20,
  });
  return NextResponse.json(runs);
}

export async function POST(req: NextRequest) {
  const { tenantId } = await req.json();
  if (!tenantId) return NextResponse.json({ error: "tenantId required" }, { status: 400 });
  const runId = await runReconciliation(tenantId);
  return NextResponse.json({ runId });
}

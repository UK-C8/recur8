import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateChurnInsight } from "@/lib/advisory";

export async function GET(req: NextRequest) {
  const tenantId = req.nextUrl.searchParams.get("tenantId");
  if (!tenantId) return NextResponse.json({ error: "tenantId required" }, { status: 400 });

  const insights = await prisma.advisoryInsight.findMany({
    where: { tenant_id: tenantId },
    include: { subscription: { include: { customer: { select: { email: true } } } } },
    orderBy: { generated_at: "desc" },
    take: 50,
  });
  return NextResponse.json(insights);
}

export async function POST(req: NextRequest) {
  const { subscriptionId } = await req.json();
  if (!subscriptionId) return NextResponse.json({ error: "subscriptionId required" }, { status: 400 });
  const insight = await generateChurnInsight(subscriptionId);
  return NextResponse.json(insight);
}

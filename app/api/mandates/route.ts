import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireTenant, apiHandler } from "@/lib/api";

export const GET = apiHandler(async (req) => {
  const tenantId = requireTenant(req);
  const mandates = await prisma.mandate.findMany({
    where: { tenant_id: tenantId },
    include: { customer: { select: { email: true, name: true } } },
    orderBy: { created_at: "desc" },
  });
  return NextResponse.json(mandates);
});

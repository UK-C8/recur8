import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireTenant, ApiError, apiHandler } from "@/lib/api";

export const GET = apiHandler(async (req, { params }) => {
  const tenantId = requireTenant(req);
  const { id } = await params;
  const customer = await prisma.customer.findFirst({
    where: { id, tenant_id: tenantId },
    include: { subscriptions: { include: { plan: true } } },
  });
  if (!customer) throw new ApiError(404, "Customer not found");
  return NextResponse.json(customer);
});

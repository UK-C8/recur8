import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withTenant } from "@/lib/rls";
import { requireTenant, ApiError, apiHandler } from "@/lib/api";
import { stripeGateway } from "@/lib/payments/stripe";

export const GET = apiHandler(async (req) => {
  const tenantId = requireTenant(req);
  const customers = await prisma.customer.findMany({
    where: { tenant_id: tenantId },
    orderBy: { created_at: "desc" },
  });
  return NextResponse.json(customers);
});

export const POST = apiHandler(async (req) => {
  const tenantId = requireTenant(req);
  const { email, name, country } = await req.json();
  if (!email || !country) throw new ApiError(400, "email and country required");

  const stripeCustomer = await stripeGateway.createCustomer({ tenantId, email, name });

  const customer = await withTenant(tenantId, (tx) =>
    tx.customer.create({
      data: {
        tenant_id: tenantId,
        email,
        name,
        country: (country as string).toUpperCase().slice(0, 2),
        stripe_customer_id: stripeCustomer.id,
      },
    })
  );

  return NextResponse.json(customer, { status: 201 });
});

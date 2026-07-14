import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withTenant } from "@/lib/rls";
import { requireTenant, ApiError, apiHandler } from "@/lib/api";
import { stripeGateway } from "@/lib/payments/stripe";

export const GET = apiHandler(async (req) => {
  const tenantId = requireTenant(req);
  const subs = await prisma.subscription.findMany({
    where: { tenant_id: tenantId },
    include: { customer: true, plan: true },
    orderBy: { created_at: "desc" },
  });
  return NextResponse.json(subs);
});

// Creates a pending subscription record + Stripe Checkout session.
// The subscription becomes active when Stripe sends checkout.session.completed.
export const POST = apiHandler(async (req) => {
  const tenantId = requireTenant(req);
  const { customer_id, plan_id } = await req.json();
  if (!customer_id || !plan_id) throw new ApiError(400, "customer_id and plan_id required");

  const [customer, plan] = await Promise.all([
    prisma.customer.findFirst({ where: { id: customer_id, tenant_id: tenantId } }),
    prisma.plan.findFirst({ where: { id: plan_id, tenant_id: tenantId, is_active: true } }),
  ]);
  if (!customer) throw new ApiError(404, "Customer not found");
  if (!plan) throw new ApiError(404, "Plan not found");
  if (!customer.stripe_customer_id) throw new ApiError(400, "Customer has no Stripe ID");
  if (!plan.stripe_price_id) throw new ApiError(400, "Plan has no Stripe price");

  // Create pending subscription record so we have an ID for Stripe metadata
  const sub = await withTenant(tenantId, (tx) =>
    tx.subscription.create({
      data: {
        tenant_id: tenantId,
        customer_id,
        plan_id,
        plan_version: plan.version,
        status: "pending_checkout",
      },
    })
  );

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  const session = await stripeGateway.createCheckoutSession({
    tenantId,
    subscriptionId: sub.id,
    stripeCustomerId: customer.stripe_customer_id,
    stripePriceId: plan.stripe_price_id,
    successUrl: `${appUrl}/admin/subscriptions/${sub.id}?checkout=success`,
    cancelUrl: `${appUrl}/admin/subscriptions?checkout=cancel`,
  });

  return NextResponse.json({ subscription: sub, checkout_url: session.url }, { status: 201 });
});

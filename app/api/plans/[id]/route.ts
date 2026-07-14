import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withTenant } from "@/lib/rls";
import { requireTenant, ApiError, apiHandler } from "@/lib/api";
import { getStripe } from "@/lib/payments/stripe";
import type { PricingModel } from "@prisma/client";

export const GET = apiHandler(async (req, { params }) => {
  const tenantId = requireTenant(req);
  const { id } = await params;
  const plan = await prisma.plan.findFirst({ where: { id, tenant_id: tenantId } });
  if (!plan) throw new ApiError(404, "Plan not found");
  return NextResponse.json(plan);
});

// Immutable version pinning: PUT creates a new plan version, deactivates old
export const PUT = apiHandler(async (req, { params }) => {
  const tenantId = requireTenant(req);
  const { id } = await params;
  const body = await req.json();

  const old = await prisma.plan.findFirst({ where: { id, tenant_id: tenantId, is_active: true } });
  if (!old) throw new ApiError(404, "Plan not found or already inactive");

  const {
    name = old.name,
    pricing_model = old.pricing_model,
    currency = old.currency,
    billing_interval = old.billing_interval,
    unit_amount_minor = old.unit_amount_minor,
  } = body;

  if (!["flat", "per_seat"].includes(pricing_model)) {
    throw new ApiError(400, "Only flat and per_seat pricing models supported in Phase 1");
  }

  const stripe = getStripe();

  // New Stripe price on the same product (archive old price)
  const newPrice = await stripe.prices.create({
    product: old.stripe_product_id!,
    unit_amount: unit_amount_minor,
    currency: (currency as string).toLowerCase(),
    recurring: { interval: billing_interval as "day" | "week" | "month" | "year" },
    metadata: { tenant_id: tenantId },
  });
  if (old.stripe_price_id) {
    await stripe.prices.update(old.stripe_price_id, { active: false });
  }
  if (old.stripe_product_id && name !== old.name) {
    await stripe.products.update(old.stripe_product_id, { name });
  }

  const newPlan = await withTenant(tenantId, async (tx) => {
    await tx.plan.update({ where: { id }, data: { is_active: false } });
    return tx.plan.create({
      data: {
        tenant_id: tenantId,
        name,
        pricing_model: pricing_model as PricingModel,
        currency: (currency as string).toUpperCase(),
        billing_interval,
        unit_amount_minor,
        stripe_product_id: old.stripe_product_id,
        stripe_price_id: newPrice.id,
        version: old.version + 1,
        is_active: true,
      },
    });
  });

  return NextResponse.json(newPlan);
});

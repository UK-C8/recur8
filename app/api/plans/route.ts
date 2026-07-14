import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withTenant } from "@/lib/rls";
import { requireTenant, ApiError, apiHandler } from "@/lib/api";
import { getStripe } from "@/lib/payments/stripe";
import type { PricingModel } from "@prisma/client";

export const GET = apiHandler(async (req) => {
  const tenantId = requireTenant(req);
  const plans = await prisma.plan.findMany({
    where: { tenant_id: tenantId, is_active: true },
    orderBy: [{ name: "asc" }, { version: "desc" }],
  });
  return NextResponse.json(plans);
});

export const POST = apiHandler(async (req) => {
  const tenantId = requireTenant(req);
  const body = await req.json();
  const { name, pricing_model, currency, billing_interval, unit_amount_minor } = body;

  if (!name || !pricing_model || !currency || !billing_interval || unit_amount_minor == null) {
    throw new ApiError(400, "name, pricing_model, currency, billing_interval, unit_amount_minor required");
  }
  if (!["flat", "per_seat"].includes(pricing_model)) {
    throw new ApiError(400, "Only flat and per_seat pricing models supported in Phase 1");
  }

  const stripe = getStripe();

  // Create Stripe Product + Price
  const product = await stripe.products.create({ name, metadata: { tenant_id: tenantId } });
  const price = await stripe.prices.create({
    product: product.id,
    unit_amount: unit_amount_minor,
    currency: currency.toLowerCase(),
    recurring: { interval: billing_interval as "day" | "week" | "month" | "year" },
    metadata: { tenant_id: tenantId },
  });

  const plan = await withTenant(tenantId, (tx) =>
    tx.plan.create({
      data: {
        tenant_id: tenantId,
        name,
        pricing_model: pricing_model as PricingModel,
        currency: currency.toUpperCase(),
        billing_interval,
        unit_amount_minor,
        stripe_product_id: product.id,
        stripe_price_id: price.id,
        version: 1,
        is_active: true,
      },
    })
  );

  return NextResponse.json(plan, { status: 201 });
});

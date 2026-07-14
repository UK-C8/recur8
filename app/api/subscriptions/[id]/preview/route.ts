import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireTenant, ApiError, apiHandler } from "@/lib/api";
import { stripeGateway } from "@/lib/payments/stripe";

// GET /api/subscriptions/:id/preview?plan_id=xxx
// Returns the exact proration amount Stripe would charge for the upgrade/downgrade.
export const GET = apiHandler(async (req, { params }) => {
  const tenantId = requireTenant(req);
  const { id } = await params;
  const planId = req.nextUrl.searchParams.get("plan_id");
  if (!planId) throw new ApiError(400, "plan_id query param required");

  const sub = await prisma.subscription.findFirst({
    where: { id, tenant_id: tenantId },
  });
  if (!sub) throw new ApiError(404, "Subscription not found");
  if (!sub.stripe_subscription_id) throw new ApiError(400, "Subscription not active in Stripe");

  const newPlan = await prisma.plan.findFirst({
    where: { id: planId, tenant_id: tenantId, is_active: true },
  });
  if (!newPlan) throw new ApiError(404, "Target plan not found");
  if (!newPlan.stripe_price_id) throw new ApiError(400, "Target plan has no Stripe price");

  const preview = await stripeGateway.previewProration({
    stripeSubscriptionId: sub.stripe_subscription_id,
    newStripePriceId: newPlan.stripe_price_id,
  });

  return NextResponse.json(preview);
});

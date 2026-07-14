import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withTenant } from "@/lib/rls";
import { requireTenant, ApiError, apiHandler } from "@/lib/api";
import { stripeGateway } from "@/lib/payments/stripe";

export const GET = apiHandler(async (req, { params }) => {
  const tenantId = requireTenant(req);
  const { id } = await params;
  const sub = await prisma.subscription.findFirst({
    where: { id, tenant_id: tenantId },
    include: { customer: true, plan: true, invoices: { orderBy: { created_at: "desc" } } },
  });
  if (!sub) throw new ApiError(404, "Subscription not found");
  return NextResponse.json(sub);
});

// PATCH actions: upgrade | downgrade | cancel_now | cancel_eot
export const PATCH = apiHandler(async (req, { params }) => {
  const tenantId = requireTenant(req);
  const { id } = await params;
  const body = await req.json();
  const { action, plan_id } = body;

  const sub = await prisma.subscription.findFirst({
    where: { id, tenant_id: tenantId },
    include: { plan: true },
  });
  if (!sub) throw new ApiError(404, "Subscription not found");
  if (!sub.stripe_subscription_id) throw new ApiError(400, "Subscription not active in Stripe");

  if (action === "cancel_now") {
    await stripeGateway.cancelSubscription(sub.stripe_subscription_id);
    // Webhook will set status=cancelled; optimistically update for UX
    await withTenant(tenantId, (tx) =>
      tx.subscription.update({
        where: { id },
        data: { status: "cancelled", cancelled_at: new Date() },
      })
    );
    return NextResponse.json({ ok: true });
  }

  if (action === "cancel_eot") {
    await stripeGateway.updateSubscription({
      stripeSubscriptionId: sub.stripe_subscription_id,
      cancelAtPeriodEnd: true,
    });
    await withTenant(tenantId, (tx) =>
      tx.subscription.update({ where: { id }, data: { cancel_at_period_end: true } })
    );
    return NextResponse.json({ ok: true });
  }

  if (action === "upgrade" || action === "downgrade") {
    if (!plan_id) throw new ApiError(400, "plan_id required for upgrade/downgrade");
    const newPlan = await prisma.plan.findFirst({ where: { id: plan_id, tenant_id: tenantId, is_active: true } });
    if (!newPlan) throw new ApiError(404, "New plan not found");
    if (!newPlan.stripe_price_id) throw new ApiError(400, "New plan has no Stripe price");

    const prorationDate = Math.floor(Date.now() / 1000);
    await stripeGateway.updateSubscription({
      stripeSubscriptionId: sub.stripe_subscription_id,
      newStripePriceId: newPlan.stripe_price_id,
      prorationDate,
    });
    // Webhook updates period + status; update plan reference now
    await withTenant(tenantId, (tx) =>
      tx.subscription.update({
        where: { id },
        data: { plan_id: newPlan.id, plan_version: newPlan.version },
      })
    );
    return NextResponse.json({ ok: true });
  }

  if (action === "pause") {
    if (sub.stripe_subscription_id) {
      await stripeGateway.updateSubscription({
        stripeSubscriptionId: sub.stripe_subscription_id,
        // ponytail: Stripe pause sets uncollectible; swap to void or keep_as_draft if needed
        pauseCollection: { behavior: "mark_uncollectible" },
      });
    }
    await withTenant(tenantId, (tx) =>
      tx.subscription.update({ where: { id }, data: { status: "paused", paused_at: new Date() } })
    );
    return NextResponse.json({ ok: true });
  }

  if (action === "resume") {
    if (sub.stripe_subscription_id) {
      await stripeGateway.updateSubscription({
        stripeSubscriptionId: sub.stripe_subscription_id,
        pauseCollection: null,
      });
    }
    await withTenant(tenantId, (tx) =>
      tx.subscription.update({ where: { id }, data: { status: "active", paused_at: null } })
    );
    return NextResponse.json({ ok: true });
  }

  throw new ApiError(400, "action must be one of: upgrade, downgrade, cancel_now, cancel_eot, pause, resume");
});

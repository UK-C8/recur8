import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withTenant } from "@/lib/rls";
import { requireTenant, ApiError, apiHandler } from "@/lib/api";
import { stripeGateway } from "@/lib/payments/stripe";
import { razorpayGateway } from "@/lib/payments/razorpay";
import { selectGateway } from "@/lib/billing";

export const GET = apiHandler(async (req) => {
  const tenantId = requireTenant(req);
  const subs = await prisma.subscription.findMany({
    where: { tenant_id: tenantId },
    include: { customer: true, plan: true },
    orderBy: { created_at: "desc" },
  });
  return NextResponse.json(subs);
});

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

  const gateway = selectGateway(customer, plan);

  const sub = await withTenant(tenantId, (tx) =>
    tx.subscription.create({
      data: {
        tenant_id: tenantId,
        customer_id,
        plan_id,
        plan_version: plan.version,
        status: "pending_checkout",
        gateway,
      },
    })
  );

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  if (gateway === "razorpay") {
    // Ensure Razorpay customer exists
    let rzpCustomerId = customer.razorpay_customer_id;
    if (!rzpCustomerId) {
      const rzpCustomer = await razorpayGateway.createCustomer({
        tenantId,
        email: customer.email,
        name: customer.name ?? undefined,
      });
      rzpCustomerId = rzpCustomer.id;
      await prisma.customer.update({ where: { id: customer_id }, data: { razorpay_customer_id: rzpCustomerId } });
    }

    const config = await prisma.tenantConfig.findFirst({ where: { id: tenantId } });

    const result = await razorpayGateway.createSubscription({
      tenantId,
      subscriptionId: sub.id,
      razorpayCustomerId: rzpCustomerId,
      amountMinor: plan.unit_amount_minor,
      currency: plan.currency,
      interval: plan.billing_interval,
      razorpayPlanId: plan.razorpay_plan_id ?? undefined,
    });

    // Cache Razorpay plan ID
    if (!plan.razorpay_plan_id) {
      await prisma.plan.update({ where: { id: plan_id }, data: { razorpay_plan_id: result.razorpayPlanId } });
    }

    await prisma.mandate.create({
      data: {
        tenant_id: tenantId,
        customer_id,
        subscription_id: sub.id,
        external_mandate_id: result.razorpaySubscriptionId,
        status: "pending",
        max_amount_minor: config?.afa_exempt_ceiling_default ?? 1500000,
        currency: plan.currency,
        auth_type: "upi",
      },
    });

    await prisma.subscription.update({
      where: { id: sub.id },
      data: { razorpay_subscription_id: result.razorpaySubscriptionId },
    });

    return NextResponse.json({ subscription: sub, checkout_url: result.checkoutUrl }, { status: 201 });
  }

  // Stripe path — skip in demo mode or if credentials not configured
  const stripeReady = !process.env.DEMO_MODE &&
    customer.stripe_customer_id && plan.stripe_price_id &&
    process.env.STRIPE_SECRET_KEY && !process.env.STRIPE_SECRET_KEY.startsWith("sk_test_...");

  if (!stripeReady) {
    // Dummy checkout: immediately activate the subscription
    const now = new Date();
    const periodEnd = new Date(now);
    if (plan.billing_interval === "year") periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    else periodEnd.setMonth(periodEnd.getMonth() + 1);

    await prisma.subscription.update({
      where: { id: sub.id },
      data: { status: "active", current_period_start: now, current_period_end: periodEnd },
    });

    const maxSeq = await prisma.invoice.aggregate({ where: { tenant_id: tenantId }, _max: { sequential_number: true } });
    await prisma.invoice.create({
      data: {
        id: require("crypto").randomUUID(),
        tenant_id: tenantId,
        subscription_id: sub.id,
        amount_minor: plan.unit_amount_minor,
        currency: plan.currency,
        status: "paid",
        sequential_number: (maxSeq._max.sequential_number ?? 0) + 1,
        gst_metadata: {},
      },
    });

    return NextResponse.json({
      subscription: sub,
      checkout_url: `${appUrl}/subscriptions/${sub.id}?checkout=success&dummy=1`,
    }, { status: 201 });
  }

  const session = await stripeGateway.createCheckoutSession({
    tenantId,
    subscriptionId: sub.id,
    stripeCustomerId: customer.stripe_customer_id!,
    stripePriceId: plan.stripe_price_id!,
    successUrl: `${appUrl}/subscriptions/${sub.id}?checkout=success`,
    cancelUrl: `${appUrl}/subscriptions?checkout=cancel`,
  });

  return NextResponse.json({ subscription: sub, checkout_url: session.url }, { status: 201 });
});

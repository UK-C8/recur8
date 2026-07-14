import type Stripe from "stripe";
import { prisma } from "./prisma";
import { StripeGateway } from "./payments/stripe";
import { sendInvoiceEmail } from "./email";
import { triggerDunning } from "./billing";

// Returns true if processed, false if already seen (idempotent duplicate).
export async function handleStripeWebhook(event: Stripe.Event): Promise<boolean> {
  const tenantId = extractTenantId(event);
  if (!tenantId) {
    console.warn(`Stripe event ${event.id} has no tenant_id — skipping`);
    return false;
  }

  try {
    await prisma.$transaction(async (tx) => {
      // Unique constraint on idempotency_key throws P2002 on duplicate
      await tx.outboxEvent.create({
        data: {
          tenant_id: tenantId,
          event_type: event.type,
          payload: event as unknown as Parameters<typeof tx.outboxEvent.create>[0]["data"]["payload"],
          idempotency_key: event.id,
        },
      });
      await dispatch(tx, event, tenantId);
    });
    return true;
  } catch (err: unknown) {
    if (isUniqueViolation(err)) return false;
    throw err;
  }
}

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

async function dispatch(tx: Tx, event: Stripe.Event, tenantId: string) {
  switch (event.type) {
    case "checkout.session.completed":
      return onCheckoutComplete(tx, event.data.object as Stripe.Checkout.Session, tenantId);
    case "customer.subscription.updated":
      return onSubscriptionUpdated(tx, event.data.object as Stripe.Subscription, tenantId);
    case "customer.subscription.deleted":
      return onSubscriptionDeleted(tx, event.data.object as Stripe.Subscription, tenantId);
    case "invoice.paid":
      return onInvoicePaid(tx, event.data.object as Stripe.Invoice, tenantId);
    case "invoice.payment_failed":
      return onInvoicePaymentFailed(tx, event.data.object as Stripe.Invoice, tenantId, event.created);
    default:
      break;
  }
}

async function onCheckoutComplete(tx: Tx, session: Stripe.Checkout.Session, tenantId: string) {
  const subscriptionId = session.metadata?.subscription_id;
  const stripeSubId = typeof session.subscription === "string"
    ? session.subscription
    : session.subscription?.id;

  if (!subscriptionId || !stripeSubId) return;

  await tx.subscription.update({
    where: { id: subscriptionId, tenant_id: tenantId },
    data: { status: "active", stripe_subscription_id: stripeSubId },
  });
}

async function onSubscriptionUpdated(tx: Tx, sub: Stripe.Subscription, tenantId: string) {
  const existing = await tx.subscription.findFirst({
    where: { stripe_subscription_id: sub.id, tenant_id: tenantId },
  });
  if (!existing) return;

  // Period dates now live on subscription items in Stripe v2026
  const period = StripeGateway.getPeriod(sub);

  await tx.subscription.update({
    where: { id: existing.id },
    data: {
      status: stripeStatusToLocal(sub.status),
      current_period_start: period.start,
      current_period_end: period.end,
      cancel_at_period_end: sub.cancel_at_period_end,
      cancelled_at: sub.canceled_at ? new Date(sub.canceled_at * 1000) : null,
    },
  });
}

async function onSubscriptionDeleted(tx: Tx, sub: Stripe.Subscription, tenantId: string) {
  const existing = await tx.subscription.findFirst({
    where: { stripe_subscription_id: sub.id, tenant_id: tenantId },
  });
  if (!existing) return;

  await tx.subscription.update({
    where: { id: existing.id },
    data: { status: "cancelled", cancelled_at: new Date() },
  });
}

async function onInvoicePaid(tx: Tx, stripeInvoice: Stripe.Invoice, tenantId: string) {
  // In Stripe v2026, invoice.parent.subscription_details.subscription has the sub id
  const stripeSubId = StripeGateway.getInvoiceSubscriptionId(stripeInvoice);
  if (!stripeSubId) return;

  const sub = await tx.subscription.findFirst({
    where: { stripe_subscription_id: stripeSubId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!sub) return;

  const last = await tx.invoice.findFirst({
    where: { tenant_id: tenantId },
    orderBy: { sequential_number: "desc" },
    select: { sequential_number: true },
  });

  await tx.invoice.create({
    data: {
      tenant_id: tenantId,
      subscription_id: sub.id,
      amount_minor: stripeInvoice.amount_paid,
      currency: stripeInvoice.currency,
      status: "paid",
      sequential_number: (last?.sequential_number ?? 0) + 1,
      stripe_invoice_id: stripeInvoice.id,
    },
  });
}

async function onInvoicePaymentFailed(tx: Tx, stripeInvoice: Stripe.Invoice, tenantId: string, eventTimestamp: number) {
  const stripeSubId = StripeGateway.getInvoiceSubscriptionId(stripeInvoice);
  if (!stripeSubId) return;

  const sub = await tx.subscription.findFirst({
    where: { stripe_subscription_id: stripeSubId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!sub) return;

  await tx.subscription.update({ where: { id: sub.id }, data: { status: "past_due" } });
  await triggerDunning(tx, sub.id, tenantId, eventTimestamp);
}

// invoice.paid fires outside the transaction once the row is committed
// We can't easily pass the invoice id from inside the tx, so we re-query after
export async function afterInvoicePaid(tenantId: string, stripeInvoiceId: string) {
  const inv = await prisma.invoice.findFirst({
    where: { stripe_invoice_id: stripeInvoiceId, tenant_id: tenantId },
    select: { id: true },
  });
  if (inv) sendInvoiceEmail(inv.id).catch(console.error);
}

function extractTenantId(event: Stripe.Event): string | null {
  const obj = event.data.object as {
    metadata?: Record<string, string>;
    subscription_data?: { metadata?: Record<string, string> };
  };
  return obj.metadata?.tenant_id ?? obj.subscription_data?.metadata?.tenant_id ?? null;
}

function stripeStatusToLocal(
  status: Stripe.Subscription.Status
): "active" | "past_due" | "paused" | "cancelled" | "trialing" {
  const map: Record<string, "active" | "past_due" | "paused" | "cancelled" | "trialing"> = {
    active: "active",
    past_due: "past_due",
    paused: "paused",
    canceled: "cancelled",
    trialing: "trialing",
    incomplete: "past_due",
    incomplete_expired: "cancelled",
    unpaid: "past_due",
  };
  return map[status] ?? "active";
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" && err !== null && "code" in err &&
    (err as { code: string }).code === "P2002"
  );
}

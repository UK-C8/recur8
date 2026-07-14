import Stripe from "stripe";
import type {
  PaymentGateway,
  CreateCustomerParams,
  CreateCheckoutSessionParams,
  ChargeRecurringParams,
  RefundParams,
  GatewayCustomer,
  GatewayCheckoutSession,
  GatewayCharge,
  GatewayRefund,
} from "./gateway";

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY not set");
  return new Stripe(key, { apiVersion: "2026-06-24.dahlia" });
}

export class StripeGateway implements PaymentGateway {
  private stripe = getStripe();

  async createCustomer(params: CreateCustomerParams): Promise<GatewayCustomer> {
    const customer = await this.stripe.customers.create({
      email: params.email,
      name: params.name,
      metadata: { tenant_id: params.tenantId, ...params.metadata },
    });
    return { id: customer.id, email: customer.email ?? params.email };
  }

  async createCheckoutSession(
    params: CreateCheckoutSessionParams
  ): Promise<GatewayCheckoutSession> {
    const session = await this.stripe.checkout.sessions.create({
      mode: "subscription",
      customer: params.stripeCustomerId,
      line_items: [{ price: params.stripePriceId, quantity: params.quantity ?? 1 }],
      success_url: params.successUrl,
      cancel_url: params.cancelUrl,
      payment_method_types: ["card"],
      subscription_data: {
        metadata: {
          tenant_id: params.tenantId,
          subscription_id: params.subscriptionId,
        },
      },
      metadata: {
        tenant_id: params.tenantId,
        subscription_id: params.subscriptionId,
      },
    });
    if (!session.url) throw new Error("Stripe session has no URL");
    return { id: session.id, url: session.url };
  }

  async chargeRecurring(params: ChargeRecurringParams): Promise<GatewayCharge> {
    const pi = await this.stripe.paymentIntents.create(
      {
        amount: params.amountMinor,
        currency: params.currency,
        customer: params.stripeCustomerId,
        payment_method: params.paymentMethodId,
        off_session: true,
        confirm: true,
        description: params.description,
      },
      { idempotencyKey: params.idempotencyKey }
    );
    return {
      id: pi.id,
      amountMinor: pi.amount,
      currency: pi.currency,
      status: pi.status,
    };
  }

  async refund(params: RefundParams): Promise<GatewayRefund> {
    const refund = await this.stripe.refunds.create({
      charge: params.chargeId,
      amount: params.amountMinor,
      reason: (params.reason as Stripe.RefundCreateParams.Reason) ?? "requested_by_customer",
    });
    return {
      id: refund.id,
      amountMinor: refund.amount,
      status: refund.status ?? "unknown",
    };
  }

  verifyWebhookSignature(payload: string | Buffer, sig: string): Stripe.Event {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) throw new Error("STRIPE_WEBHOOK_SECRET not set");
    return this.stripe.webhooks.constructEvent(payload, sig, secret);
  }

  // Proration preview using Stripe's own calculation (stripe.invoices.createPreview)
  async previewProration(params: {
    stripeSubscriptionId: string;
    newStripePriceId: string;
    quantity?: number;
    prorationDate?: number;
  }) {
    const sub = await this.stripe.subscriptions.retrieve(params.stripeSubscriptionId);
    const prorationDate = params.prorationDate ?? Math.floor(Date.now() / 1000);
    const preview = await this.stripe.invoices.createPreview({
      subscription: params.stripeSubscriptionId,
      subscription_details: {
        items: [
          {
            id: sub.items.data[0].id,
            price: params.newStripePriceId,
            quantity: params.quantity ?? sub.items.data[0].quantity,
          },
        ],
        proration_date: prorationDate,
      },
    });
    return {
      amount_due: preview.amount_due,
      currency: preview.currency,
      lines: preview.lines.data.map((l) => ({
        description: l.description,
        amount: l.amount,
        period: l.period,
      })),
      proration_date: prorationDate,
    };
  }

  async updateSubscription(params: {
    stripeSubscriptionId: string;
    newStripePriceId?: string;
    quantity?: number;
    prorationDate?: number;
    cancelAtPeriodEnd?: boolean;
    pauseCollection?: { behavior: "mark_uncollectible" | "keep_as_draft" | "void" } | null;
  }) {
    const sub = await this.stripe.subscriptions.retrieve(params.stripeSubscriptionId);
    return this.stripe.subscriptions.update(params.stripeSubscriptionId, {
      items: params.newStripePriceId
        ? [{ id: sub.items.data[0].id, price: params.newStripePriceId, quantity: params.quantity ?? 1 }]
        : undefined,
      proration_behavior: params.newStripePriceId ? "create_prorations" : undefined,
      proration_date: params.prorationDate,
      cancel_at_period_end: params.cancelAtPeriodEnd,
      ...(params.pauseCollection !== undefined
        ? { pause_collection: params.pauseCollection === null ? "" : params.pauseCollection }
        : {}),
    });
  }

  async cancelSubscription(stripeSubscriptionId: string) {
    return this.stripe.subscriptions.cancel(stripeSubscriptionId);
  }

  // Helper: get period dates from subscription items (Stripe v2026+ field location)
  static getPeriod(sub: Stripe.Subscription): { start: Date; end: Date } {
    const item = sub.items.data[0];
    return {
      start: new Date((item?.current_period_start ?? 0) * 1000),
      end: new Date((item?.current_period_end ?? 0) * 1000),
    };
  }

  // Helper: get subscription id from invoice parent (Stripe v2026+ field location)
  static getInvoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
    const sub = invoice.parent?.subscription_details?.subscription;
    if (!sub) return null;
    return typeof sub === "string" ? sub : sub.id;
  }
}

export const stripeGateway = new StripeGateway();

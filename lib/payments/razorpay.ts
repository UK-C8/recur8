import crypto from "crypto";
import Razorpay from "razorpay";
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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type RzpAny = any;

function getRzp(): Razorpay {
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID!,
    key_secret: process.env.RAZORPAY_KEY_SECRET!,
  });
}

export interface RazorpaySubscriptionResult {
  razorpaySubscriptionId: string;
  checkoutUrl: string;
  razorpayPlanId: string;
}

const INTERVAL_MAP: Record<string, string> = {
  month: "monthly",
  year: "yearly",
  week: "weekly",
  day: "daily",
};

export class RazorpayGateway implements PaymentGateway {
  private rzp = getRzp() as RzpAny;

  async createCustomer(p: CreateCustomerParams): Promise<GatewayCustomer> {
    const c = await this.rzp.customers.create({
      name: p.name ?? p.email,
      email: p.email,
      notes: { tenant_id: p.tenantId },
    });
    return { id: c.id, email: c.email };
  }

  // Creates Razorpay plan + subscription (= UPI Autopay / card mandate).
  // Returns short_url as the checkout URL for mandate registration (AFA step).
  async createSubscription(params: {
    tenantId: string;
    subscriptionId: string;
    razorpayCustomerId: string;
    amountMinor: number;
    currency: string;
    interval: string;
    razorpayPlanId?: string;
    notes?: Record<string, string>;
  }): Promise<RazorpaySubscriptionResult> {
    let razorpayPlanId = params.razorpayPlanId;

    if (!razorpayPlanId) {
      const plan = await this.rzp.plans.create({
        period: INTERVAL_MAP[params.interval] ?? "monthly",
        interval: 1,
        item: {
          name: "Subscription",
          amount: params.amountMinor,
          currency: params.currency,
        },
      });
      razorpayPlanId = plan.id;
    }

    const sub = await this.rzp.subscriptions.create({
      plan_id: razorpayPlanId,
      customer_notify: 1,
      quantity: 1,
      total_count: 120, // ~10yr — effectively indefinite
      start_at: Math.floor(Date.now() / 1000) + 3600,
      notes: {
        tenant_id: params.tenantId,
        subscription_id: params.subscriptionId,
        ...params.notes,
      },
    });

    return {
      razorpaySubscriptionId: sub.id,
      checkoutUrl: sub.short_url,
      razorpayPlanId: razorpayPlanId!,
    };
  }

  async cancelSubscription(razorpaySubId: string, atCycleEnd = false): Promise<void> {
    await this.rzp.subscriptions.cancel(razorpaySubId, atCycleEnd);
  }

  verifyWebhookSignature(body: string, signature: string, secret: string): boolean {
    const expected = crypto.createHmac("sha256", secret).update(body).digest("hex");
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  }

  // PaymentGateway interface compliance — Razorpay uses mandate flow, not checkout sessions
  async createCheckoutSession(_p: CreateCheckoutSessionParams): Promise<GatewayCheckoutSession> {
    throw new Error("Use createSubscription for Razorpay mandate flow");
  }
  async chargeRecurring(_p: ChargeRecurringParams): Promise<GatewayCharge> {
    throw new Error("Razorpay recurring charges are auto-deducted via mandate");
  }
  async refund(p: RefundParams): Promise<GatewayRefund> {
    const r = await this.rzp.payments.refund(p.chargeId, { amount: p.amountMinor });
    return { id: r.id, amountMinor: r.amount, status: r.status };
  }
}

export const razorpayGateway = new RazorpayGateway();

import Stripe from "stripe";
import type {
  PaymentGateway,
  CreateCustomerParams,
  CreateCheckoutSessionParams,
  ChargeRecurringParams,
  RefundParams,
  WebhookVerificationParams,
  GatewayCustomer,
  GatewayCheckoutSession,
  GatewayCharge,
  GatewayRefund,
} from "./gateway";

function stripeClient(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY not set");
  return new Stripe(key, { apiVersion: "2026-06-24.dahlia" });
}

export class StripeGateway implements PaymentGateway {
  async createCustomer(params: CreateCustomerParams): Promise<GatewayCustomer> {
    // TODO Phase 1: implement
    throw new Error("StripeGateway.createCustomer not implemented");
  }

  async createCheckoutSession(
    params: CreateCheckoutSessionParams
  ): Promise<GatewayCheckoutSession> {
    // TODO Phase 2: implement hosted checkout
    throw new Error("StripeGateway.createCheckoutSession not implemented");
  }

  async chargeRecurring(params: ChargeRecurringParams): Promise<GatewayCharge> {
    // TODO Phase 2: implement recurring charge via saved payment method
    throw new Error("StripeGateway.chargeRecurring not implemented");
  }

  async refund(params: RefundParams): Promise<GatewayRefund> {
    // TODO Phase 2: implement refund
    throw new Error("StripeGateway.refund not implemented");
  }

  verifyWebhookSignature(params: WebhookVerificationParams): boolean {
    // TODO Phase 1: implement webhook signature verification
    throw new Error("StripeGateway.verifyWebhookSignature not implemented");
  }
}

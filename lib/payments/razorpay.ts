import Razorpay from "razorpay";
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

function razorpayClient(): Razorpay {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) throw new Error("RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET not set");
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

export class RazorpayGateway implements PaymentGateway {
  async createCustomer(params: CreateCustomerParams): Promise<GatewayCustomer> {
    // TODO Phase 1: implement
    throw new Error("RazorpayGateway.createCustomer not implemented");
  }

  async createCheckoutSession(
    params: CreateCheckoutSessionParams
  ): Promise<GatewayCheckoutSession> {
    // TODO Phase 2: implement hosted checkout / subscription link
    throw new Error("RazorpayGateway.createCheckoutSession not implemented");
  }

  async chargeRecurring(params: ChargeRecurringParams): Promise<GatewayCharge> {
    // TODO Phase 2: implement e-mandate debit
    throw new Error("RazorpayGateway.chargeRecurring not implemented");
  }

  async refund(params: RefundParams): Promise<GatewayRefund> {
    // TODO Phase 2: implement refund
    throw new Error("RazorpayGateway.refund not implemented");
  }

  verifyWebhookSignature(params: WebhookVerificationParams): boolean {
    // TODO Phase 1: implement webhook signature verification
    throw new Error("RazorpayGateway.verifyWebhookSignature not implemented");
  }
}

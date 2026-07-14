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

// ponytail: stubs only — Razorpay Phase 2, implement when India rail needed
export class RazorpayGateway implements PaymentGateway {
  async createCustomer(_p: CreateCustomerParams): Promise<GatewayCustomer> {
    throw new Error("RazorpayGateway not implemented");
  }
  async createCheckoutSession(_p: CreateCheckoutSessionParams): Promise<GatewayCheckoutSession> {
    throw new Error("RazorpayGateway not implemented");
  }
  async chargeRecurring(_p: ChargeRecurringParams): Promise<GatewayCharge> {
    throw new Error("RazorpayGateway not implemented");
  }
  async refund(_p: RefundParams): Promise<GatewayRefund> {
    throw new Error("RazorpayGateway not implemented");
  }
}

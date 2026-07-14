export interface CreateCustomerParams {
  tenantId: string;
  email: string;
  name?: string;
  metadata?: Record<string, string>;
}

export interface CreateCheckoutSessionParams {
  tenantId: string;
  subscriptionId: string;
  stripeCustomerId: string;
  stripePriceId: string;
  quantity?: number;
  successUrl: string;
  cancelUrl: string;
}

export interface ChargeRecurringParams {
  tenantId: string;
  stripeCustomerId: string;
  paymentMethodId: string;
  amountMinor: number;
  currency: string;
  idempotencyKey: string;
  description?: string;
}

export interface RefundParams {
  tenantId: string;
  chargeId: string;
  amountMinor?: number;
  reason?: string;
}

export interface WebhookVerificationParams {
  payload: string | Buffer;
  signature: string;
  secret: string;
}

export interface GatewayCustomer {
  id: string;
  email: string;
}

export interface GatewayCheckoutSession {
  id: string;
  url: string;
}

export interface GatewayCharge {
  id: string;
  amountMinor: number;
  currency: string;
  status: string;
}

export interface GatewayRefund {
  id: string;
  amountMinor: number;
  status: string;
}

export interface PaymentGateway {
  createCustomer(params: CreateCustomerParams): Promise<GatewayCustomer>;
  createCheckoutSession(params: CreateCheckoutSessionParams): Promise<GatewayCheckoutSession>;
  chargeRecurring(params: ChargeRecurringParams): Promise<GatewayCharge>;
  refund(params: RefundParams): Promise<GatewayRefund>;
}

export interface CreateCustomerParams {
  tenantId: string;
  email: string;
  name?: string;
  metadata?: Record<string, string>;
}

export interface CreateCheckoutSessionParams {
  tenantId: string;
  customerId: string;
  planId: string;
  successUrl: string;
  cancelUrl: string;
  metadata?: Record<string, string>;
}

export interface ChargeRecurringParams {
  tenantId: string;
  customerId: string;
  amountMinor: number;
  currency: string;
  idempotencyKey: string;
  description?: string;
}

export interface RefundParams {
  tenantId: string;
  chargeId: string;
  amountMinor?: number; // partial refund if set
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
  verifyWebhookSignature(params: WebhookVerificationParams): boolean;
}

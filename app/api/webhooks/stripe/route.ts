import { NextRequest, NextResponse } from "next/server";
import { stripeGateway } from "@/lib/payments/stripe";
import { handleStripeWebhook, afterInvoicePaid } from "@/lib/stripe-webhook";

export async function POST(req: NextRequest) {
  const sig = req.headers.get("stripe-signature");
  if (!sig) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  const rawBody = Buffer.from(await req.arrayBuffer());

  let event;
  try {
    event = stripeGateway.verifyWebhookSignature(rawBody, sig);
  } catch (err) {
    console.error("Stripe webhook signature failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    const processed = await handleStripeWebhook(event);

    // Send invoice email after commit (fire-and-forget)
    if (processed && event.type === "invoice.paid") {
      const tenantId = (event.data.object as { metadata?: Record<string, string> }).metadata?.tenant_id;
      const stripeInvoiceId = (event.data.object as { id: string }).id;
      if (tenantId) afterInvoicePaid(tenantId, stripeInvoiceId);
    }

    return NextResponse.json({ received: true, processed });
  } catch (err) {
    console.error("Webhook handler error:", err);
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }
}

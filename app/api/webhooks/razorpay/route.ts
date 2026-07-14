import { NextRequest, NextResponse } from "next/server";
import { razorpayGateway } from "@/lib/payments/razorpay";
import { handleRazorpayWebhook, type RazorpayWebhookEvent } from "@/lib/razorpay-webhook";

export const POST = async (req: NextRequest) => {
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET ?? "";

  if (!secret || !razorpayGateway.verifyWebhookSignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  let event: RazorpayWebhookEvent;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  await handleRazorpayWebhook(event);
  return NextResponse.json({ ok: true });
};

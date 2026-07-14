import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireTenant, ApiError, apiHandler } from "@/lib/api";
import { razorpayGateway } from "@/lib/payments/razorpay";

// PATCH action: revoke | cancel
export const PATCH = apiHandler(async (req, { params }) => {
  const tenantId = requireTenant(req);
  const { id } = await params;
  const { action } = await req.json();

  const mandate = await prisma.mandate.findFirst({ where: { id, tenant_id: tenantId } });
  if (!mandate) throw new ApiError(404, "Mandate not found");
  if (!mandate.external_mandate_id) throw new ApiError(400, "Mandate not yet active in Razorpay");

  if (action === "revoke" || action === "cancel") {
    await razorpayGateway.cancelSubscription(mandate.external_mandate_id, false);
    await prisma.mandate.update({ where: { id }, data: { status: "cancelled" } });
    await prisma.subscription.update({
      where: { id: mandate.subscription_id },
      data: { status: "cancelled", cancelled_at: new Date() },
    });
    return NextResponse.json({ ok: true });
  }

  throw new ApiError(400, "action must be: revoke or cancel");
});

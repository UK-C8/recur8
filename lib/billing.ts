import type { PrismaClient } from "@prisma/client";

type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];

export function selectGateway(
  customer: { country: string },
  plan: { currency: string }
): "stripe" | "razorpay" {
  return customer.country === "IN" && plan.currency === "INR" ? "razorpay" : "stripe";
}

export async function scheduleJob(
  tx: Tx,
  opts: { type: string; payload: object; runAt: Date; idempotencyKey: string }
) {
  try {
    await tx.job.create({
      data: {
        type: opts.type,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        payload: opts.payload as any,
        next_attempt_at: opts.runAt,
        idempotency_key: opts.idempotencyKey,
      },
    });
  } catch (err: unknown) {
    // P2002 = already scheduled with this idempotency key
    if (isP2002(err)) return;
    throw err;
  }
}

export async function triggerDunning(
  tx: Tx,
  subscriptionId: string,
  tenantId: string,
  eventTimestamp: number
) {
  await scheduleJob(tx, {
    type: "dunning_retry",
    payload: { subscription_id: subscriptionId, tenant_id: tenantId, attempt: 1 },
    runAt: new Date(),
    idempotencyKey: `dunning:${subscriptionId}:1:${eventTimestamp}`,
  });
}

function isP2002(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code: string }).code === "P2002"
  );
}

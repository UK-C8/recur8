import { prisma } from "./prisma";
import { scheduleJob, triggerDunning } from "./billing";

export interface RazorpayWebhookEvent {
  entity: string;
  event: string;
  created_at: number;
  payload: {
    subscription?: { entity: RzpSubscription };
    payment?: { entity: RzpPayment };
  };
}

interface RzpSubscription {
  id: string;
  status: string;
  charge_at: number;
  current_start?: number;
  current_end?: number;
  notes: Record<string, string>;
}

interface RzpPayment {
  id: string;
  amount: number;
  currency: string;
}

export async function handleRazorpayWebhook(event: RazorpayWebhookEvent): Promise<boolean> {
  const rzpSub = event.payload.subscription?.entity;
  const tenantId = rzpSub?.notes?.tenant_id;
  const ourSubId = rzpSub?.notes?.subscription_id;

  if (!tenantId || !ourSubId) return false;

  const idempotencyKey = `rzp:${event.event}:${rzpSub?.id ?? ""}:${event.created_at}`;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.outboxEvent.create({
        data: {
          tenant_id: tenantId,
          event_type: event.event,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          payload: event as any,
          idempotency_key: idempotencyKey,
        },
      });

      switch (event.event) {
        case "subscription.authenticated":
        case "subscription.activated": {
          await tx.subscription.updateMany({
            where: { id: ourSubId, tenant_id: tenantId },
            data: {
              status: "active",
              razorpay_subscription_id: rzpSub!.id,
              current_period_start: rzpSub!.current_start
                ? new Date(rzpSub!.current_start * 1000)
                : new Date(),
              current_period_end: rzpSub!.current_end
                ? new Date(rzpSub!.current_end * 1000)
                : new Date(Date.now() + 30 * 86400000),
            },
          });
          await tx.mandate.updateMany({
            where: { subscription_id: ourSubId },
            data: { status: "active", next_charge_at: new Date(rzpSub!.charge_at * 1000) },
          });
          await schedulePreDebitNotice(tx, ourSubId, tenantId, rzpSub!);
          break;
        }

        case "subscription.charged": {
          const payment = event.payload.payment?.entity;
          if (payment) {
            const last = await tx.invoice.findFirst({
              where: { tenant_id: tenantId },
              orderBy: { sequential_number: "desc" },
              select: { sequential_number: true },
            });
            await tx.invoice.create({
              data: {
                tenant_id: tenantId,
                subscription_id: ourSubId,
                amount_minor: payment.amount,
                currency: payment.currency.toUpperCase(),
                status: "paid",
                sequential_number: (last?.sequential_number ?? 0) + 1,
              },
            });
          }
          if (rzpSub!.current_start && rzpSub!.current_end) {
            await tx.subscription.updateMany({
              where: { id: ourSubId, tenant_id: tenantId },
              data: {
                current_period_start: new Date(rzpSub!.current_start * 1000),
                current_period_end: new Date(rzpSub!.current_end * 1000),
              },
            });
          }
          await tx.mandate.updateMany({
            where: { subscription_id: ourSubId },
            data: { next_charge_at: new Date(rzpSub!.charge_at * 1000) },
          });
          // Schedule next pre-debit notice and immediate post-debit notice
          await schedulePreDebitNotice(tx, ourSubId, tenantId, rzpSub!);
          await scheduleJob(tx, {
            type: "post_debit_notice",
            payload: {
              subscription_id: ourSubId,
              tenant_id: tenantId,
              amount_minor: event.payload.payment?.entity?.amount,
              currency: event.payload.payment?.entity?.currency,
            },
            runAt: new Date(),
            idempotencyKey: `post_debit:${rzpSub!.id}:${rzpSub!.charge_at}`,
          });
          break;
        }

        case "subscription.halted": {
          await tx.subscription.updateMany({
            where: { id: ourSubId, tenant_id: tenantId },
            data: { status: "past_due" },
          });
          await tx.mandate.updateMany({
            where: { subscription_id: ourSubId },
            data: { status: "halted" },
          });
          await triggerDunning(tx, ourSubId, tenantId, event.created_at);
          break;
        }

        case "subscription.cancelled": {
          await tx.subscription.updateMany({
            where: { id: ourSubId, tenant_id: tenantId },
            data: { status: "cancelled", cancelled_at: new Date() },
          });
          await tx.mandate.updateMany({
            where: { subscription_id: ourSubId },
            data: { status: "cancelled" },
          });
          break;
        }
      }
    });
    return true;
  } catch (err: unknown) {
    if (isP2002(err)) return false;
    throw err;
  }
}

async function schedulePreDebitNotice(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  subscriptionId: string,
  tenantId: string,
  rzpSub: RzpSubscription
) {
  const chargeAt = rzpSub.charge_at;
  const noticeAt = new Date(chargeAt * 1000 - 24 * 3600 * 1000);
  if (noticeAt <= new Date()) return;
  await scheduleJob(tx, {
    type: "pre_debit_notice",
    payload: { subscription_id: subscriptionId, tenant_id: tenantId, charge_at: chargeAt },
    runAt: noticeAt,
    idempotencyKey: `pre_debit:${rzpSub.id}:${chargeAt}`,
  });
}

function isP2002(err: unknown): boolean {
  return (
    typeof err === "object" && err !== null && "code" in err &&
    (err as { code: string }).code === "P2002"
  );
}

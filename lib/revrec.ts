import { prisma } from "./prisma";
import { randomUUID } from "crypto";

export async function buildRevrecSchedule(invoiceId: string) {
  const invoice = await prisma.invoice.findUniqueOrThrow({
    where: { id: invoiceId },
    include: { subscription: { include: { plan: true } } },
  });

  const existing = await prisma.revrecSchedule.findUnique({ where: { invoice_id: invoiceId } });
  if (existing) return existing;

  const periodStart = invoice.subscription.current_period_start;
  const periodEnd = invoice.subscription.current_period_end;

  const daysTotal = Math.max(1, (periodEnd.getTime() - periodStart.getTime()) / 86400000);
  const daysElapsed = Math.min(
    daysTotal,
    (Date.now() - periodStart.getTime()) / 86400000,
  );
  const recognized = Math.round((daysElapsed / daysTotal) * invoice.amount_minor);
  const deferred = invoice.amount_minor - recognized;

  return prisma.revrecSchedule.create({
    data: {
      id: randomUUID(),
      tenant_id: invoice.tenant_id,
      invoice_id: invoiceId,
      subscription_id: invoice.subscription_id,
      period_start: periodStart,
      period_end: periodEnd,
      total_amount_minor: invoice.amount_minor,
      recognized_amount_minor: recognized,
      deferred_amount_minor: deferred,
      currency: invoice.currency,
    },
  });
}

export function scheduleToCSVRow(s: {
  id: string;
  invoice_id: string;
  subscription_id: string;
  period_start: Date;
  period_end: Date;
  total_amount_minor: number;
  recognized_amount_minor: number;
  deferred_amount_minor: number;
  currency: string;
}) {
  return [
    s.id,
    s.invoice_id,
    s.subscription_id,
    s.period_start.toISOString(),
    s.period_end.toISOString(),
    (s.total_amount_minor / 100).toFixed(2),
    (s.recognized_amount_minor / 100).toFixed(2),
    (s.deferred_amount_minor / 100).toFixed(2),
    s.currency,
  ].join(",");
}

export const CSV_HEADER =
  "id,invoice_id,subscription_id,period_start,period_end,total,recognized,deferred,currency";

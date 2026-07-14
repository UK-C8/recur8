import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { Resend } from "resend";
import { computeAndSaveSnapshot } from "../lib/analytics";
import { runReconciliation } from "../lib/reconciliation";

const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

const POLL_MS = 60_000;

// Atomically claim up to 10 due jobs with SKIP LOCKED, returns claimed rows
async function claimJobs() {
  return prisma.$queryRaw<
    Array<{ id: string; type: string; payload: Record<string, unknown>; attempt_count: number }>
  >`
    UPDATE jobs
    SET status = 'running', attempt_count = attempt_count + 1, updated_at = NOW()
    WHERE id IN (
      SELECT id FROM jobs
      WHERE status = 'pending' AND next_attempt_at <= NOW()
      ORDER BY next_attempt_at ASC
      LIMIT 10
      FOR UPDATE SKIP LOCKED
    )
    RETURNING id, type, payload, attempt_count
  `;
}

async function tick() {
  try {
    const jobs = await claimJobs();
    for (const job of jobs) {
      try {
        await dispatch(job.type, job.payload);
        await prisma.job.update({ where: { id: job.id }, data: { status: "completed" } });
      } catch (err) {
        console.error(`[worker] job ${job.id} (${job.type}) attempt ${job.attempt_count} failed:`, err);
        const nextAt = new Date(Date.now() + Math.min(60_000 * 2 ** job.attempt_count, 86_400_000));
        await prisma.job.update({
          where: { id: job.id },
          data: { status: job.attempt_count >= 5 ? "failed" : "pending", next_attempt_at: nextAt },
        });
      }
    }
  } catch (err) {
    console.error("[worker] poll error:", err);
  }
}

async function dispatch(type: string, payload: Record<string, unknown>) {
  switch (type) {
    case "pre_debit_notice": return handlePreDebitNotice(payload);
    case "post_debit_notice": return handlePostDebitNotice(payload);
    case "dunning_retry": return handleDunningRetry(payload);
    case "revenue_snapshot": return computeAndSaveSnapshot(payload.tenant_id as string, (payload.currency as string) ?? "INR");
    case "reconciliation": return runReconciliation(payload.tenant_id as string);
    default: console.warn(`[worker] unknown job type: ${type}`);
  }
}

async function handlePreDebitNotice(p: Record<string, unknown>) {
  const { subscription_id, tenant_id, charge_at } = p as { subscription_id: string; tenant_id: string; charge_at: number };

  const sub = await prisma.subscription.findFirst({
    where: { id: subscription_id, tenant_id },
    include: { customer: true, plan: true },
  });
  if (!sub || sub.status === "cancelled") return;

  const chargeDate = new Date(charge_at * 1000);
  const amount = (sub.plan.unit_amount_minor / 100).toFixed(2);

  await resend?.emails.send({
    from: "billing@recur8.app",
    to: sub.customer.email,
    subject: `Upcoming payment — ${sub.plan.currency} ${amount} on ${chargeDate.toDateString()}`,
    html: `<p>Hi ${sub.customer.name ?? sub.customer.email},</p>
<p>A recurring payment of <strong>${sub.plan.currency} ${amount}</strong> for your <strong>${sub.plan.name}</strong> subscription will be debited on <strong>${chargeDate.toDateString()}</strong>.</p>
<p>If you have any questions, contact support.</p>`,
  });
}

async function handlePostDebitNotice(p: Record<string, unknown>) {
  const { subscription_id, tenant_id, amount_minor, currency } = p as {
    subscription_id: string; tenant_id: string; amount_minor: number; currency: string;
  };

  const sub = await prisma.subscription.findFirst({
    where: { id: subscription_id, tenant_id },
    include: { customer: true, plan: true },
  });
  if (!sub) return;

  const cur = (currency ?? sub.plan.currency).toUpperCase();
  const amount = ((amount_minor ?? sub.plan.unit_amount_minor) / 100).toFixed(2);

  await resend?.emails.send({
    from: "billing@recur8.app",
    to: sub.customer.email,
    subject: `Payment of ${cur} ${amount} received`,
    html: `<p>Hi ${sub.customer.name ?? sub.customer.email},</p>
<p>A payment of <strong>${cur} ${amount}</strong> has been successfully debited for your <strong>${sub.plan.name}</strong> subscription.</p>`,
  });
}

async function handleDunningRetry(p: Record<string, unknown>) {
  const { subscription_id, tenant_id, attempt } = p as { subscription_id: string; tenant_id: string; attempt: number };

  const sub = await prisma.subscription.findFirst({
    where: { id: subscription_id, tenant_id },
    include: { customer: true, plan: true },
  });
  if (!sub || sub.status === "cancelled") return;

  const config = await prisma.tenantConfig.findFirst({ where: { id: tenant_id } });
  const maxAttempts = config?.max_dunning_attempts ?? 4;
  const schedule = (config?.dunning_schedule as number[] | null) ?? [1, 3, 5, 7];

  if ((attempt as number) > maxAttempts) {
    await prisma.subscription.update({
      where: { id: subscription_id },
      data: { status: "cancelled", cancelled_at: new Date() },
    });
    await resend?.emails.send({
      from: "billing@recur8.app",
      to: sub.customer.email,
      subject: "Your subscription has been cancelled",
      html: `<p>Hi ${sub.customer.name ?? sub.customer.email},</p>
<p>We were unable to collect payment for your <strong>${sub.plan.name}</strong> subscription after ${maxAttempts} attempts. It has been cancelled.</p>
<p>Please contact support to reactivate.</p>`,
    });
    return;
  }

  await resend?.emails.send({
    from: "billing@recur8.app",
    to: sub.customer.email,
    subject: `Action required — payment failed for ${sub.plan.name}`,
    html: `<p>Hi ${sub.customer.name ?? sub.customer.email},</p>
<p>We were unable to collect payment for your <strong>${sub.plan.name}</strong> subscription (attempt ${attempt} of ${maxAttempts}).</p>
<p>Please update your payment method to avoid cancellation.</p>`,
  });

  const daysDelay = schedule[(attempt as number) - 1] ?? schedule[schedule.length - 1];
  const nextAt = new Date(Date.now() + (daysDelay as number) * 86_400_000);

  try {
    await prisma.job.create({
      data: {
        type: "dunning_retry",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        payload: { subscription_id, tenant_id, attempt: (attempt as number) + 1 } as any,
        next_attempt_at: nextAt,
        idempotency_key: `dunning:${subscription_id}:${(attempt as number) + 1}`,
      },
    });
  } catch {
    // Already scheduled
  }
}

async function scheduleNightlyJobs() {
  const tenants = await prisma.tenant.findMany({ select: { id: true } });
  const tomorrow = new Date();
  tomorrow.setHours(2, 0, 0, 0);
  tomorrow.setDate(tomorrow.getDate() + 1);

  for (const t of tenants) {
    for (const type of ["revenue_snapshot", "reconciliation"]) {
      const key = `${type}:${t.id}:${tomorrow.toISOString().slice(0, 10)}`;
      try {
        await prisma.job.create({
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          data: { type, payload: { tenant_id: t.id } as any, next_attempt_at: tomorrow, idempotency_key: key },
        });
      } catch { /* already queued */ }
    }
  }
}

async function main() {
  console.log(`[worker] started, polling every ${POLL_MS / 1000}s`);
  await scheduleNightlyJobs();
  await tick();
  setInterval(tick, POLL_MS);
  // Re-schedule nightly jobs every 24h
  setInterval(scheduleNightlyJobs, 24 * 60 * 60 * 1000);
}

main().catch((err) => { console.error(err); process.exit(1); });

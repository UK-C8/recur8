import { prisma } from "./prisma";
import { randomUUID } from "crypto";

export async function computeAndSaveSnapshot(tenantId: string, currency = "INR") {
  const now = new Date();
  const periodStart = new Date(now);
  periodStart.setDate(periodStart.getDate() - 30);

  const activeSubs = await prisma.subscription.count({
    where: { tenant_id: tenantId, status: { in: ["active", "trialing"] } },
  });

  const newSubs = await prisma.subscription.count({
    where: { tenant_id: tenantId, created_at: { gte: periodStart } },
  });

  const churnedSubs = await prisma.subscription.count({
    where: {
      tenant_id: tenantId,
      status: "cancelled",
      cancelled_at: { gte: periodStart },
    },
  });

  // MRR: sum of unit_amount_minor for active subscriptions (normalise all to monthly)
  const activePlans = await prisma.subscription.findMany({
    where: { tenant_id: tenantId, status: { in: ["active", "trialing"] } },
    include: { plan: { select: { unit_amount_minor: true, billing_interval: true } } },
  });

  let mrrMinor = BigInt(0);
  for (const sub of activePlans) {
    const amount = sub.plan.unit_amount_minor;
    const interval = sub.plan.billing_interval;
    if (interval === "year") {
      mrrMinor += BigInt(Math.round(amount / 12));
    } else {
      mrrMinor += BigInt(amount);
    }
  }

  const arrMinor = mrrMinor * BigInt(12);
  const grossChurn = activeSubs > 0 ? churnedSubs / activeSubs : 0;

  await prisma.revenueSnapshot.create({
    data: {
      id: randomUUID(),
      tenant_id: tenantId,
      currency,
      mrr_minor: mrrMinor,
      arr_minor: arrMinor,
      active_subs: activeSubs,
      new_subs_period: newSubs,
      churned_subs_period: churnedSubs,
      gross_churn_rate: grossChurn,
      net_churn_rate: grossChurn,
    },
  });
}

export async function getLatestSnapshot(tenantId: string) {
  return prisma.revenueSnapshot.findFirst({
    where: { tenant_id: tenantId },
    orderBy: { snapshot_at: "desc" },
  });
}

export async function getSnapshotHistory(tenantId: string, limit = 30) {
  return prisma.revenueSnapshot.findMany({
    where: { tenant_id: tenantId },
    orderBy: { snapshot_at: "asc" },
    take: limit,
  });
}

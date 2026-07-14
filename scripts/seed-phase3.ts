import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { randomUUID } from "crypto";

const adapter = new PrismaNeon({ connectionString: process.env.DIRECT_DATABASE_URL! });
const prisma = new PrismaClient({ adapter } as never);

async function main() {
  // Get existing tenants
  const tenants = await prisma.tenant.findMany({ select: { id: true, name: true } });
  if (tenants.length === 0) throw new Error("No tenants found");
  console.log("Tenants:", tenants.map((t) => t.name).join(", "));

  const t1 = tenants[0];
  const t2 = tenants[1] ?? tenants[0];

  // ── 1. Revenue Snapshots ─────────────────────────────────
  const snapshotData = [
    { days: 30, mrr: 48500_00, arr: 582000_00, active: 12, newS: 4, churned: 1, churn: 0.0833 },
    { days: 20, mrr: 52000_00, arr: 624000_00, active: 13, newS: 2, churned: 0, churn: 0.0 },
    { days: 10, mrr: 55500_00, arr: 666000_00, active: 14, newS: 2, churned: 1, churn: 0.0714 },
    { days: 0,  mrr: 61200_00, arr: 734400_00, active: 15, newS: 3, churned: 0, churn: 0.0 },
  ];
  for (const s of snapshotData) {
    const snapshotAt = new Date(Date.now() - s.days * 86400000);
    try {
      await prisma.revenueSnapshot.create({
        data: {
          id: randomUUID(), tenant_id: t1.id, snapshot_at: snapshotAt,
          currency: "INR", mrr_minor: BigInt(s.mrr), arr_minor: BigInt(s.arr),
          active_subs: s.active, new_subs_period: s.newS, churned_subs_period: s.churned,
          gross_churn_rate: s.churn, net_churn_rate: s.churn,
        },
      });
    } catch { /* already exists */ }
  }
  console.log("✓ Revenue snapshots");

  // ── 2. Plans ─────────────────────────────────────────────
  const existingPlans = await prisma.plan.findMany({ where: { tenant_id: t1.id } });
  let plan1 = existingPlans[0];
  let plan2 = existingPlans[1];

  if (!plan1) {
    plan1 = await prisma.plan.create({ data: {
      id: randomUUID(), tenant_id: t1.id, name: "Starter Monthly",
      pricing_model: "flat", currency: "INR", billing_interval: "month",
      unit_amount_minor: 2999_00,
    }});
  }
  if (!plan2) {
    plan2 = await prisma.plan.create({ data: {
      id: randomUUID(), tenant_id: t1.id, name: "Pro Annual",
      pricing_model: "flat", currency: "INR", billing_interval: "year",
      unit_amount_minor: 24999_00,
    }});
  }
  console.log("✓ Plans");

  // ── 3. Customers ─────────────────────────────────────────
  const existingCustomers = await prisma.customer.findMany({ where: { tenant_id: t1.id } });
  let cust1 = existingCustomers[0];
  let cust2 = existingCustomers[1];
  let cust3 = existingCustomers[2];

  if (!cust1) {
    cust1 = await prisma.customer.create({ data: {
      id: randomUUID(), tenant_id: t1.id, email: "priya@lenscraft.in",
      name: "Priya Sharma", country: "IN",
    }});
  }
  if (!cust2) {
    cust2 = await prisma.customer.create({ data: {
      id: randomUUID(), tenant_id: t1.id, email: "arjun@buildco.io",
      name: "Arjun Mehta", country: "IN",
    }});
  }
  if (!cust3) {
    cust3 = await prisma.customer.create({ data: {
      id: randomUUID(), tenant_id: t1.id, email: "sara@velox.com",
      name: "Sara Okonkwo", country: "GB",
    }});
  }
  console.log("✓ Customers");

  // ── 4. Subscriptions ─────────────────────────────────────
  const existingSubs = await prisma.subscription.findMany({ where: { tenant_id: t1.id } });
  let sub1 = existingSubs[0];
  let sub2 = existingSubs[1];

  const periodStart = new Date(Date.now() - 15 * 86400000);
  const periodEnd = new Date(Date.now() + 15 * 86400000);

  if (!sub1) {
    sub1 = await prisma.subscription.create({ data: {
      id: randomUUID(), tenant_id: t1.id, customer_id: cust1.id,
      plan_id: plan1.id, plan_version: 1, status: "active",
      gateway: "stripe", current_period_start: periodStart, current_period_end: periodEnd,
    }});
  }
  if (!sub2) {
    sub2 = await prisma.subscription.create({ data: {
      id: randomUUID(), tenant_id: t1.id, customer_id: cust2.id,
      plan_id: plan2.id, plan_version: 1, status: "past_due",
      gateway: "stripe", current_period_start: periodStart, current_period_end: periodEnd,
    }});
  }
  console.log("✓ Subscriptions");

  // ── 5. Invoices ──────────────────────────────────────────
  const existingInvoices = await prisma.invoice.findMany({ where: { tenant_id: t1.id } });
  let inv1 = existingInvoices.find(i => i.status === "paid");
  let inv2 = existingInvoices.find(i => i.status === "open");

  const maxSeq = await prisma.invoice.aggregate({ where: { tenant_id: t1.id }, _max: { sequential_number: true } });
  let nextSeq = (maxSeq._max.sequential_number ?? 0) + 1;

  if (!inv1) {
    inv1 = await prisma.invoice.create({ data: {
      id: randomUUID(), tenant_id: t1.id, subscription_id: sub1.id,
      amount_minor: 2999_00, currency: "INR", status: "paid",
      sequential_number: nextSeq++, gst_metadata: {},
    }});
  }
  if (!inv2) {
    inv2 = await prisma.invoice.create({ data: {
      id: randomUUID(), tenant_id: t1.id, subscription_id: sub2.id,
      amount_minor: 24999_00, currency: "INR", status: "open",
      sequential_number: nextSeq++, gst_metadata: {},
    }});
  }

  // Third invoice - void
  const existingVoid = existingInvoices.find(i => i.status === "void");
  if (!existingVoid) {
    await prisma.invoice.create({ data: {
      id: randomUUID(), tenant_id: t1.id, subscription_id: sub1.id,
      amount_minor: 1500_00, currency: "INR", status: "void",
      sequential_number: nextSeq++, gst_metadata: {},
    }});
  }
  console.log("✓ Invoices");

  // ── 6. Rev-Rec Schedules ─────────────────────────────────
  try {
    await prisma.revrecSchedule.create({ data: {
      id: randomUUID(), tenant_id: t1.id, invoice_id: inv1.id,
      subscription_id: sub1.id, period_start: periodStart, period_end: periodEnd,
      total_amount_minor: 2999_00, recognized_amount_minor: 1499_00,
      deferred_amount_minor: 1500_00, currency: "INR",
    }});
    await prisma.revrecSchedule.create({ data: {
      id: randomUUID(), tenant_id: t1.id, invoice_id: inv2.id,
      subscription_id: sub2.id,
      period_start: new Date(Date.now() - 60 * 86400000),
      period_end: new Date(Date.now() + 305 * 86400000),
      total_amount_minor: 24999_00, recognized_amount_minor: 3082_00,
      deferred_amount_minor: 21917_00, currency: "INR",
    }});
  } catch { /* unique constraint - already exists */ }
  console.log("✓ Rev-Rec schedules");

  // ── 7. Advisory Insights ─────────────────────────────────
  const insights = [
    {
      subscription_id: sub1.id, type: "churn_risk",
      confidence: 0.18, model: "claude-haiku-4-5-20251001",
      reasoning: "Customer has been on the Starter plan for 15 days with no failed payments. Low churn risk.",
      suggestion: "No immediate action required. Consider upsell to Pro at day 45.",
    },
    {
      subscription_id: sub2.id, type: "churn_risk",
      confidence: 0.79, model: "claude-haiku-4-5-20251001",
      reasoning: "Subscription is past_due with an open invoice of ₹24,999. High churn probability.",
      suggestion: "Send personalised dunning email immediately. Offer 7-day payment extension or partial plan downgrade.",
    },
  ];
  for (const ins of insights) {
    try {
      await prisma.advisoryInsight.create({ data: {
        id: randomUUID(), tenant_id: t1.id, ...ins,
        raw_output: { seeded: true }, generated_at: new Date(),
      }});
    } catch { /* skip */ }
  }
  console.log("✓ Advisory insights");

  // ── 8. Reconciliation run ────────────────────────────────
  try {
    const run = await prisma.reconciliationRun.create({ data: {
      id: randomUUID(), tenant_id: t1.id, status: "green",
      ledger_total_minor: BigInt(2999_00), gateway_total_minor: BigInt(2999_00),
      variance_pct: 0.000, mismatch_count: 0,
    }});

    // Second run with a mismatch
    const run2 = await prisma.reconciliationRun.create({ data: {
      id: randomUUID(), tenant_id: t1.id,
      ran_at: new Date(Date.now() - 86400000),
      status: "mismatch", ledger_total_minor: BigInt(28998_00),
      gateway_total_minor: BigInt(27498_00), variance_pct: 0.546, mismatch_count: 1,
    }});
    await prisma.reconciliationMismatch.create({ data: {
      id: randomUUID(), run_id: run2.id,
      invoice_id: inv2.id, external_invoice_id: "in_DEMO_stripe_123",
      ledger_amount_minor: 24999_00, gateway_amount_minor: 23499_00,
      reason: "Amount mismatch — ledger has original price, Stripe has prorated amount",
    }});
  } catch { /* skip */ }
  console.log("✓ Reconciliation runs + mismatch");

  // ── 9. Fleet products ────────────────────────────────────
  const fleetData = [
    { tenant_id: t1.id, product_name: "LucidCarat", category: "Diamond Grading SaaS", status: "production", pricing_note: "Per-certificate pricing, monthly billing" },
    { tenant_id: t2.id, product_name: "Sentinel8", category: "Security Monitoring", status: "test", pricing_note: "Per-seat per-month" },
  ];
  for (const f of fleetData) {
    try {
      await prisma.fleetProduct.create({ data: { id: randomUUID(), ...f } });
    } catch { /* unique — update instead */
      await prisma.fleetProduct.update({ where: { tenant_id: f.tenant_id }, data: f });
    }
  }
  console.log("✓ Fleet products");

  console.log("\n✅ All seed data inserted successfully!");
  await (prisma as PrismaClient).$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });

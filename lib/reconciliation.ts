import Stripe from "stripe";
import { prisma } from "./prisma";
import { randomUUID } from "crypto";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? "", { apiVersion: "2026-06-24.dahlia" });

export async function runReconciliation(tenantId: string) {
  const run = await prisma.reconciliationRun.create({
    data: { id: randomUUID(), tenant_id: tenantId, status: "running" },
  });

  try {
    // Ledger total: sum of paid invoices in DB for this tenant
    const ledgerAgg = await prisma.invoice.aggregate({
      where: { tenant_id: tenantId, status: "paid" },
      _sum: { amount_minor: true },
    });
    const ledgerTotal = BigInt(ledgerAgg._sum.amount_minor ?? 0);

    // Stripe total: fetch charges for tenant's Stripe customers
    const customers = await prisma.customer.findMany({
      where: { tenant_id: tenantId, stripe_customer_id: { not: null } },
      select: { stripe_customer_id: true },
    });

    let gatewayTotal = BigInt(0);
    const mismatches: Array<{ invoice_id?: string; external_invoice_id?: string; ledger?: number; gateway?: number; reason: string }> = [];

    for (const cust of customers) {
      if (!cust.stripe_customer_id) continue;
      const invoices = await stripe.invoices.list({ customer: cust.stripe_customer_id, status: "paid", limit: 100 });
      for (const inv of invoices.data) {
        gatewayTotal += BigInt(inv.amount_paid);

        // Cross-check against our DB by stripe_invoice_id
        const localInv = await prisma.invoice.findFirst({
          where: { stripe_invoice_id: inv.id },
        });
        if (!localInv) {
          mismatches.push({ external_invoice_id: inv.id, gateway: inv.amount_paid, reason: "Missing in Recur8 ledger" });
        } else if (localInv.amount_minor !== inv.amount_paid) {
          mismatches.push({
            invoice_id: localInv.id,
            external_invoice_id: inv.id,
            ledger: localInv.amount_minor,
            gateway: inv.amount_paid,
            reason: "Amount mismatch",
          });
        }
      }
    }

    const variancePct = gatewayTotal > BigInt(0)
      ? Number(((ledgerTotal - gatewayTotal) * BigInt(10000)) / gatewayTotal) / 100
      : 0;

    if (mismatches.length > 0) {
      await prisma.reconciliationMismatch.createMany({
        data: mismatches.map((m) => ({
          id: randomUUID(),
          run_id: run.id,
          invoice_id: m.invoice_id,
          external_invoice_id: m.external_invoice_id,
          ledger_amount_minor: m.ledger ?? null,
          gateway_amount_minor: m.gateway ?? null,
          reason: m.reason,
        })),
      });
    }

    await prisma.reconciliationRun.update({
      where: { id: run.id },
      data: {
        status: mismatches.length === 0 ? "green" : "mismatch",
        ledger_total_minor: ledgerTotal,
        gateway_total_minor: gatewayTotal,
        variance_pct: variancePct,
        mismatch_count: mismatches.length,
      },
    });

    return run.id;
  } catch (err) {
    await prisma.reconciliationRun.update({
      where: { id: run.id },
      data: { status: "failed" },
    });
    throw err;
  }
}

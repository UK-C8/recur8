import { Resend } from "resend";
import { prisma } from "./prisma";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendInvoiceEmail(invoiceId: string) {
  if (!process.env.RESEND_API_KEY) return; // skip in local dev without key

  const invoice = await prisma.invoice.findUniqueOrThrow({
    where: { id: invoiceId },
    include: {
      subscription: { include: { customer: true, plan: true } },
    },
  });

  const customer = invoice.subscription.customer;
  const plan = invoice.subscription.plan;
  const amount = (invoice.amount_minor / 100).toFixed(2);

  await resend.emails.send({
    from: "billing@recur8.app",
    to: customer.email,
    subject: `Invoice #${String(invoice.sequential_number).padStart(4, "0")} — ${plan.name}`,
    html: `
      <p>Hi ${customer.name ?? customer.email},</p>
      <p>Your invoice #${String(invoice.sequential_number).padStart(4, "0")} for
         <strong>${plan.name}</strong> has been paid:
         <strong>${invoice.currency.toUpperCase()} ${amount}</strong>.</p>
      <p>Download your invoice:
         <a href="${process.env.NEXT_PUBLIC_APP_URL}/api/invoices/${invoiceId}/pdf">PDF</a></p>
      <p>Thank you.</p>
    `,
  });
}

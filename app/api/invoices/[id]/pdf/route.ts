import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withTenant } from "@/lib/rls";
import { ApiError, apiHandler } from "@/lib/api";
import { renderInvoicePdf } from "@/lib/invoice-pdf";

export const GET = apiHandler(async (req, { params }) => {
  const { id } = await params;
  const tenantId = req.headers.get("x-tenant-id");

  const invoice = await prisma.invoice.findFirst({
    where: { id, ...(tenantId ? { tenant_id: tenantId } : {}) },
    include: {
      subscription: { include: { customer: true, plan: true } },
    },
  });
  if (!invoice) throw new ApiError(404, "Invoice not found");

  const pdfBuffer = await renderInvoicePdf(invoice);

  // Cache pdf_url for future requests (fire-and-forget)
  if (!invoice.pdf_url && tenantId) {
    withTenant(tenantId, (tx) =>
      tx.invoice.update({ where: { id }, data: { pdf_url: `/api/invoices/${id}/pdf` } })
    ).catch(console.error);
  }

  return new NextResponse(pdfBuffer as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="invoice-${String(invoice.sequential_number).padStart(4, "0")}.pdf"`,
    },
  });
});

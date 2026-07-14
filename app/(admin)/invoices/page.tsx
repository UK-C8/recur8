import { prisma } from "@/lib/prisma";

export const revalidate = 0;

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ tenantId?: string }>;
}) {
  const { tenantId } = await searchParams;

  const invoices = tenantId
    ? await prisma.invoice.findMany({
        where: { tenant_id: tenantId },
        include: { subscription: { include: { customer: true, plan: true } } },
        orderBy: { sequential_number: "desc" },
      })
    : [];

  const tenants = await prisma.tenant.findMany({ select: { id: true, name: true } });

  return (
    <div>
      <h1 className="text-xl font-bold mb-6">Invoices</h1>

      {!tenantId && (
        <form className="mb-6">
          <label className="text-sm text-gray-600 mr-2">Tenant:</label>
          <select name="tenantId" defaultValue="" className="border border-gray-300 rounded px-3 py-2 text-sm">
            <option value="" disabled>Select a tenant</option>
            {tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <button type="submit" className="ml-2 text-sm text-blue-600 hover:underline">Go</button>
        </form>
      )}

      {invoices.length > 0 && (
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-gray-200 text-left text-gray-500">
              <th className="pb-2 font-medium">#</th>
              <th className="pb-2 font-medium">Customer</th>
              <th className="pb-2 font-medium">Plan</th>
              <th className="pb-2 font-medium">Amount</th>
              <th className="pb-2 font-medium">Status</th>
              <th className="pb-2 font-medium">Date</th>
              <th className="pb-2 font-medium">PDF</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((inv) => (
              <tr key={inv.id} className="border-b border-gray-100">
                <td className="py-2 font-mono">{String(inv.sequential_number).padStart(4, "0")}</td>
                <td className="py-2">{inv.subscription.customer.email}</td>
                <td className="py-2 text-gray-500">{inv.subscription.plan.name}</td>
                <td className="py-2">{inv.currency.toUpperCase()} {(inv.amount_minor / 100).toFixed(2)}</td>
                <td className="py-2">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${inv.status === "paid" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                    {inv.status}
                  </span>
                </td>
                <td className="py-2 text-gray-500">{inv.created_at.toISOString().slice(0, 10)}</td>
                <td className="py-2">
                  <a href={`/api/invoices/${inv.id}/pdf`} target="_blank" className="text-blue-600 hover:underline text-xs">
                    PDF
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

import { prisma } from "@/lib/prisma";
import Link from "next/link";

export const revalidate = 0;

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ tenantId?: string }>;
}) {
  const { tenantId } = await searchParams;

  const customers = tenantId
    ? await prisma.customer.findMany({
        where: { tenant_id: tenantId },
        orderBy: { created_at: "desc" },
      })
    : [];

  const tenants = await prisma.tenant.findMany({ select: { id: true, name: true } });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold">Customers</h1>
        {tenantId && (
          <Link
            href={`/customers/new?tenantId=${tenantId}`}
            className="bg-gray-900 text-white px-4 py-2 rounded text-sm"
          >
            + New customer
          </Link>
        )}
      </div>

      {!tenantId && (
        <form className="mb-6">
          <label className="text-sm text-gray-600 mr-2">Tenant:</label>
          <select name="tenantId" defaultValue="" className="border border-gray-300 rounded px-3 py-2 text-sm">
            <option value="" disabled>Select a tenant</option>
            {tenants.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <button type="submit" className="ml-2 text-sm text-blue-600 hover:underline">Go</button>
        </form>
      )}

      {customers.length > 0 && (
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-gray-200 text-left text-gray-500">
              <th className="pb-2 font-medium">Email</th>
              <th className="pb-2 font-medium">Name</th>
              <th className="pb-2 font-medium">Country</th>
              <th className="pb-2 font-medium">Stripe ID</th>
              <th className="pb-2 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id} className="border-b border-gray-100">
                <td className="py-2">{c.email}</td>
                <td className="py-2 text-gray-500">{c.name ?? "—"}</td>
                <td className="py-2 text-gray-500">{c.country}</td>
                <td className="py-2 font-mono text-xs text-gray-400">{c.stripe_customer_id ?? "—"}</td>
                <td className="py-2">
                  <Link
                    href={`/subscriptions/new?tenantId=${tenantId}&customerId=${c.id}`}
                    className="text-blue-600 hover:underline text-xs"
                  >
                    Subscribe
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

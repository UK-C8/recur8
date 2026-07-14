import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { redirect } from "next/navigation";

export const revalidate = 0;

export default async function PlansPage({
  searchParams,
}: {
  searchParams: Promise<{ tenantId?: string }>;
}) {
  const { tenantId } = await searchParams;

  const plans = tenantId
    ? await prisma.plan.findMany({
        where: { tenant_id: tenantId },
        orderBy: [{ name: "asc" }, { version: "desc" }],
      })
    : [];

  const tenants = await prisma.tenant.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold">Plans</h1>
        {tenantId && (
          <Link
            href={`/plans/new?tenantId=${tenantId}`}
            className="bg-gray-900 text-white px-4 py-2 rounded text-sm"
          >
            + New plan
          </Link>
        )}
      </div>

      {!tenantId && (
        <form className="mb-6">
          <label className="text-sm text-gray-600 mr-2">Tenant:</label>
          <select
            name="tenantId"
            defaultValue=""
            className="border border-gray-300 rounded px-3 py-2 text-sm"
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
              // handled via form submit
            }}
          >
            <option value="" disabled>Select a tenant</option>
            {tenants.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <button type="submit" className="ml-2 text-sm text-blue-600 hover:underline">Go</button>
        </form>
      )}

      {tenantId && plans.length === 0 && (
        <p className="text-gray-500 text-sm">No plans yet. Create one above.</p>
      )}

      {plans.length > 0 && (
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-gray-200 text-left text-gray-500">
              <th className="pb-2 font-medium">Name</th>
              <th className="pb-2 font-medium">Model</th>
              <th className="pb-2 font-medium">Price</th>
              <th className="pb-2 font-medium">Interval</th>
              <th className="pb-2 font-medium">Ver.</th>
              <th className="pb-2 font-medium">Active</th>
              <th className="pb-2 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {plans.map((p) => (
              <tr key={p.id} className="border-b border-gray-100">
                <td className="py-2 font-medium">{p.name}</td>
                <td className="py-2 text-gray-500">{p.pricing_model}</td>
                <td className="py-2">
                  {p.currency} {(p.unit_amount_minor / 100).toFixed(2)}
                </td>
                <td className="py-2 text-gray-500">{p.billing_interval}</td>
                <td className="py-2 text-gray-400">v{p.version}</td>
                <td className="py-2">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${p.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                    {p.is_active ? "active" : "inactive"}
                  </span>
                </td>
                <td className="py-2">
                  {p.is_active && (
                    <Link href={`/plans/new?tenantId=${tenantId}&editId=${p.id}`} className="text-blue-600 hover:underline text-xs">
                      Edit (new version)
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

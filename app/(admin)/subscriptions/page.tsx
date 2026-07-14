import { prisma } from "@/lib/prisma";
import Link from "next/link";

export const revalidate = 0;

const statusColors: Record<string, string> = {
  active: "bg-green-100 text-green-700",
  past_due: "bg-red-100 text-red-700",
  cancelled: "bg-gray-100 text-gray-500",
  trialing: "bg-blue-100 text-blue-700",
  pending_checkout: "bg-yellow-100 text-yellow-700",
  paused: "bg-orange-100 text-orange-700",
};

export default async function SubscriptionsPage({
  searchParams,
}: {
  searchParams: Promise<{ tenantId?: string }>;
}) {
  const { tenantId } = await searchParams;

  const subs = tenantId
    ? await prisma.subscription.findMany({
        where: { tenant_id: tenantId },
        include: { customer: true, plan: true },
        orderBy: { created_at: "desc" },
      })
    : [];

  const tenants = await prisma.tenant.findMany({ select: { id: true, name: true } });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-gray-900">Subscriptions</h1>
        {tenantId && (
          <Link href={`/subscriptions/new?tenantId=${tenantId}`} className="bg-gray-900 text-white px-4 py-2 rounded text-sm">
            + New subscription
          </Link>
        )}
      </div>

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

      {subs.length > 0 && (
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-gray-200 text-left text-gray-500">
              <th className="pb-2 font-medium">Customer</th>
              <th className="pb-2 font-medium">Plan</th>
              <th className="pb-2 font-medium">Status</th>
              <th className="pb-2 font-medium">Period end</th>
              <th className="pb-2 font-medium">EOT cancel?</th>
              <th className="pb-2 font-medium">Detail</th>
            </tr>
          </thead>
          <tbody>
            {subs.map((s) => (
              <tr key={s.id} className="border-b border-gray-100">
                <td className="py-2">{s.customer.email}</td>
                <td className="py-2">{s.plan.name} <span className="text-gray-400 text-xs">v{s.plan_version}</span></td>
                <td className="py-2">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${statusColors[s.status] ?? "bg-gray-100"}`}>
                    {s.status}
                  </span>
                </td>
                <td className="py-2 text-gray-500">{s.current_period_end.toISOString().slice(0, 10)}</td>
                <td className="py-2 text-gray-500">{s.cancel_at_period_end ? "Yes" : "—"}</td>
                <td className="py-2">
                  <Link href={`/subscriptions/${s.id}?tenantId=${tenantId}`} className="text-blue-600 hover:underline text-xs">
                    View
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

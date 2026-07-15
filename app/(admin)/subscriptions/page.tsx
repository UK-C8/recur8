import { prisma } from "@/lib/prisma";
import Link from "next/link";

export const revalidate = 0;

const statusBadge: Record<string, string> = {
  active: "badge-success",
  past_due: "badge-danger",
  cancelled: "badge-neutral",
  trialing: "badge-accent",
  pending_checkout: "badge-warning",
  paused: "badge-warning",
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
      <div className="page-header">
        <div>
          <h1 className="page-title">Subscriptions</h1>
          <p className="page-subtitle">{subs.length} subscription{subs.length !== 1 ? "s" : ""}</p>
        </div>
        {tenantId && (
          <Link href={`/subscriptions/new?tenantId=${tenantId}`} className="btn btn-primary">
            + New subscription
          </Link>
        )}
      </div>

      {!tenantId && (
        <div className="card" style={{ marginBottom: 20, padding: 20 }}>
          <p style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 10 }}>Select workspace</p>
          <form style={{ display: "flex", gap: 8 }}>
            <select name="tenantId" defaultValue="" className="form-input" style={{ maxWidth: 260 }}>
              <option value="" disabled>Choose a tenant…</option>
              {tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <button type="submit" className="btn btn-secondary">Go</button>
          </form>
        </div>
      )}

      <div className="card">
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Plan</th>
                <th>Status</th>
                <th>Period end</th>
                <th>EOT cancel?</th>
                <th>Detail</th>
              </tr>
            </thead>
            <tbody>
              {subs.length === 0 ? (
                <tr><td colSpan={6}><div className="empty-state">No subscriptions yet.</div></td></tr>
              ) : subs.map((s) => (
                <tr key={s.id}>
                  <td>{s.customer.email}</td>
                  <td>{s.plan.name} <span className="text-tertiary" style={{ fontSize: 11 }}>v{s.plan_version}</span></td>
                  <td><span className={`badge ${statusBadge[s.status] ?? "badge-neutral"}`}>{s.status}</span></td>
                  <td className="text-mono">{s.current_period_end.toISOString().slice(0, 10)}</td>
                  <td className="text-secondary">{s.cancel_at_period_end ? "Yes" : "—"}</td>
                  <td>
                    <Link href={`/subscriptions/${s.id}?tenantId=${tenantId}`} className="table-link">
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

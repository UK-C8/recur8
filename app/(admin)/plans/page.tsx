import { prisma } from "@/lib/prisma";
import Link from "next/link";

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
      <div className="page-header">
        <div>
          <h1 className="page-title">Plans</h1>
          {tenantId && <p className="page-subtitle">{plans.length} plan{plans.length !== 1 ? "s" : ""}</p>}
        </div>
        {tenantId && (
          <Link href={`/plans/new?tenantId=${tenantId}`} className="btn btn-primary">
            + New plan
          </Link>
        )}
      </div>

      {!tenantId && (
        <div className="card" style={{ marginBottom: "20px", padding: "20px" }}>
          <p style={{ fontSize: "12.5px", fontWeight: 600, color: "var(--text-secondary)", marginBottom: "10px" }}>Select workspace</p>
          <form style={{ display: "flex", gap: "8px" }}>
            <select name="tenantId" defaultValue="" className="form-input" style={{ maxWidth: "260px" }}>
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
                <th>Name</th>
                <th>Model</th>
                <th>Price</th>
                <th>Interval</th>
                <th>Version</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {plans.length === 0 ? (
                <tr><td colSpan={7}><div className="empty-state">{tenantId ? "No plans yet — create one above." : "Select a tenant to view plans."}</div></td></tr>
              ) : plans.map((p) => (
                <tr key={p.id}>
                  <td style={{ fontWeight: 600 }}>{p.name}</td>
                  <td className="text-secondary">{p.pricing_model}</td>
                  <td style={{ fontWeight: 500 }}>{p.currency} {(p.unit_amount_minor / 100).toFixed(2)}</td>
                  <td className="text-secondary">{p.billing_interval}</td>
                  <td><span className="badge badge-neutral">v{p.version}</span></td>
                  <td>
                    <span className={`badge ${p.is_active ? "badge-success" : "badge-neutral"}`}>
                      {p.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td>
                    {p.is_active && (
                      <Link href={`/plans/new?tenantId=${tenantId}&editId=${p.id}`} className="table-link">
                        Edit →
                      </Link>
                    )}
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

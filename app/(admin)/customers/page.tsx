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
      <div className="page-header">
        <div>
          <h1 className="page-title">Customers</h1>
          {tenantId && <p className="page-subtitle">{customers.length} customer{customers.length !== 1 ? "s" : ""}</p>}
        </div>
        {tenantId && (
          <Link href={`/customers/new?tenantId=${tenantId}`} className="btn btn-primary">
            + New customer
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
                <th>Email</th>
                <th>Name</th>
                <th>Country</th>
                <th>Stripe ID</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {customers.length === 0 ? (
                <tr><td colSpan={5}><div className="empty-state">{tenantId ? "No customers yet." : "Select a tenant to view customers."}</div></td></tr>
              ) : customers.map((c) => (
                <tr key={c.id}>
                  <td style={{ fontWeight: 500 }}>{c.email}</td>
                  <td className="text-secondary">{c.name ?? "—"}</td>
                  <td className="text-secondary">{c.country}</td>
                  <td><span className="text-mono">{c.stripe_customer_id ?? "—"}</span></td>
                  <td>
                    <Link href={`/subscriptions/new?tenantId=${tenantId}&customerId=${c.id}`} className="table-link">
                      Subscribe →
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

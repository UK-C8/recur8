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

  const statusBadge = (status: string) => {
    if (status === "paid") return "badge-success";
    if (status === "open") return "badge-warning";
    if (status === "void") return "badge-neutral";
    return "badge-danger";
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Invoices</h1>
          {tenantId && <p className="page-subtitle">{invoices.length} invoice{invoices.length !== 1 ? "s" : ""}</p>}
        </div>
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
                <th>#</th>
                <th>Customer</th>
                <th>Plan</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Date</th>
                <th>PDF</th>
              </tr>
            </thead>
            <tbody>
              {invoices.length === 0 ? (
                <tr><td colSpan={7}><div className="empty-state">{tenantId ? "No invoices yet." : "Select a tenant to view invoices."}</div></td></tr>
              ) : invoices.map((inv) => (
                <tr key={inv.id}>
                  <td><span className="text-mono">{String(inv.sequential_number).padStart(4, "0")}</span></td>
                  <td style={{ fontWeight: 500 }}>{inv.subscription.customer.email}</td>
                  <td className="text-secondary">{inv.subscription.plan.name}</td>
                  <td style={{ fontWeight: 500 }}>{inv.currency.toUpperCase()} {(inv.amount_minor / 100).toFixed(2)}</td>
                  <td><span className={`badge ${statusBadge(inv.status)}`}>{inv.status}</span></td>
                  <td className="text-secondary">{inv.created_at.toISOString().slice(0, 10)}</td>
                  <td>
                    <a href={`/api/invoices/${inv.id}/pdf`} target="_blank" className="table-link">
                      Download
                    </a>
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

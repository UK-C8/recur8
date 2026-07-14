import { prisma } from "@/lib/prisma";

export const revalidate = 0;

export default async function RevrecPage({
  searchParams,
}: {
  searchParams: Promise<{ tenantId?: string }>;
}) {
  const { tenantId } = await searchParams;
  const tenants = await prisma.tenant.findMany({ select: { id: true, name: true } });

  const schedules = tenantId
    ? await prisma.revrecSchedule.findMany({
        where: { tenant_id: tenantId },
        orderBy: { period_start: "desc" },
        take: 100,
      })
    : [];

  const fmt = (n: number, currency = "INR") =>
    currency.toUpperCase() + " " + (n / 100).toFixed(2);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Revenue Recognition</h1>
          <p className="page-subtitle">ASC-606 straight-line schedules</p>
        </div>
        {tenantId && (
          <a href={`/api/revrec?tenantId=${tenantId}&format=csv`} className="btn btn-secondary btn-sm">
            Export CSV
          </a>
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
                <th>Invoice</th>
                <th>Period</th>
                <th>Total</th>
                <th>Recognized</th>
                <th>Deferred</th>
              </tr>
            </thead>
            <tbody>
              {schedules.length === 0 ? (
                <tr><td colSpan={5}><div className="empty-state">{tenantId ? "No rev-rec schedules. Schedules are created per invoice on payment." : "Select a tenant."}</div></td></tr>
              ) : schedules.map((s) => (
                <tr key={s.id}>
                  <td><span className="text-mono">{s.invoice_id.slice(-8)}</span></td>
                  <td className="text-secondary">
                    {s.period_start.toISOString().slice(0, 10)} → {s.period_end.toISOString().slice(0, 10)}
                  </td>
                  <td>{fmt(s.total_amount_minor, s.currency)}</td>
                  <td><span className="badge badge-success">{fmt(s.recognized_amount_minor, s.currency)}</span></td>
                  <td><span className="badge badge-warning">{fmt(s.deferred_amount_minor, s.currency)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

import { prisma } from "@/lib/prisma";
import { getLatestSnapshot, getSnapshotHistory } from "@/lib/analytics";

export const revalidate = 0;

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ tenantId?: string }>;
}) {
  const { tenantId } = await searchParams;

  const tenants = await prisma.tenant.findMany({ select: { id: true, name: true } });
  const latest = tenantId ? await getLatestSnapshot(tenantId) : null;
  const history = tenantId ? await getSnapshotHistory(tenantId) : [];

  const fmt = (n: bigint | number) =>
    "₹" + (Number(n) / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Revenue Analytics</h1>
          <p className="page-subtitle">MRR · ARR · Churn</p>
        </div>
        {tenantId && (
          <form method="POST" action="/api/analytics">
            <input type="hidden" name="tenantId" value={tenantId} />
            <button type="submit" className="btn btn-secondary btn-sm">Refresh snapshot</button>
          </form>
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

      {latest && (
        <div className="kpi-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px", marginBottom: "24px" }}>
          {[
            { label: "MRR", value: fmt(latest.mrr_minor) },
            { label: "ARR", value: fmt(latest.arr_minor) },
            { label: "Active Subs", value: String(latest.active_subs) },
            { label: "New (30d)", value: String(latest.new_subs_period) },
            { label: "Churned (30d)", value: String(latest.churned_subs_period) },
            { label: "Gross Churn", value: (Number(latest.gross_churn_rate) * 100).toFixed(1) + "%" },
          ].map((kpi) => (
            <div key={kpi.label} className="card" style={{ padding: "20px" }}>
              <p style={{ fontSize: "11px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px", color: "var(--text-tertiary)", margin: "0 0 6px" }}>{kpi.label}</p>
              <p style={{ fontSize: "24px", fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>{kpi.value}</p>
            </div>
          ))}
        </div>
      )}

      {history.length > 0 && (
        <div className="card">
          <div className="card-header"><h2 className="card-title">Snapshot history</h2></div>
          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>MRR</th>
                  <th>ARR</th>
                  <th>Active</th>
                  <th>Churn %</th>
                </tr>
              </thead>
              <tbody>
                {[...history].reverse().map((s) => (
                  <tr key={s.id}>
                    <td className="text-mono">{s.snapshot_at.toISOString().slice(0, 16).replace("T", " ")}</td>
                    <td>{fmt(s.mrr_minor)}</td>
                    <td>{fmt(s.arr_minor)}</td>
                    <td>{s.active_subs}</td>
                    <td>{(Number(s.gross_churn_rate) * 100).toFixed(2)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tenantId && !latest && (
        <div className="card"><div className="empty-state">No snapshots yet. Click "Refresh snapshot" to compute the first one.</div></div>
      )}
    </div>
  );
}

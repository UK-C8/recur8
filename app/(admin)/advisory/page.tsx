import { prisma } from "@/lib/prisma";

export const revalidate = 0;

export default async function AdvisoryPage({
  searchParams,
}: {
  searchParams: Promise<{ tenantId?: string }>;
}) {
  const { tenantId } = await searchParams;
  const tenants = await prisma.tenant.findMany({ select: { id: true, name: true } });

  const insights = tenantId
    ? await prisma.advisoryInsight.findMany({
        where: { tenant_id: tenantId },
        include: { subscription: { include: { customer: { select: { email: true } } } } },
        orderBy: { generated_at: "desc" },
        take: 50,
      })
    : [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">AI Advisory</h1>
          <p className="page-subtitle">Churn risk & dunning suggestions</p>
        </div>
      </div>

      <div className="alert-error" style={{ marginBottom: "16px", display: "flex", gap: "8px", alignItems: "center" }}>
        <strong>⚠ Advisory / Unverified</strong> — These insights are AI-generated estimates. They do not modify billing state and must not replace human judgement or CA review.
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
                <th>Customer</th>
                <th>Type</th>
                <th>Confidence</th>
                <th>Reasoning</th>
                <th>Suggestion</th>
                <th>Generated</th>
                <th>Model</th>
              </tr>
            </thead>
            <tbody>
              {insights.length === 0 ? (
                <tr><td colSpan={7}><div className="empty-state">{tenantId ? "No insights yet. Trigger via API or worker." : "Select a tenant."}</div></td></tr>
              ) : insights.map((ins) => {
                const conf = Number(ins.confidence);
                const badgeCls = conf > 0.7 ? "badge-danger" : conf > 0.4 ? "badge-warning" : "badge-success";
                return (
                  <tr key={ins.id}>
                    <td style={{ fontWeight: 500 }}>{ins.subscription.customer.email}</td>
                    <td><span className="badge badge-accent">{ins.type}</span></td>
                    <td><span className={`badge ${badgeCls}`}>{(conf * 100).toFixed(0)}%</span></td>
                    <td style={{ maxWidth: "240px", color: "var(--text-secondary)", fontSize: "12.5px" }}>{ins.reasoning}</td>
                    <td style={{ maxWidth: "200px", fontSize: "12.5px" }}>{ins.suggestion}</td>
                    <td className="text-secondary text-mono">{ins.generated_at.toISOString().slice(0, 16)}</td>
                    <td><span className="text-mono" style={{ fontSize: "11px" }}>{ins.model}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

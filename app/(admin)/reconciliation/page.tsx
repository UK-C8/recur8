import { prisma } from "@/lib/prisma";

export const revalidate = 0;

export default async function ReconciliationPage({
  searchParams,
}: {
  searchParams: Promise<{ tenantId?: string }>;
}) {
  const { tenantId } = await searchParams;
  const tenants = await prisma.tenant.findMany({ select: { id: true, name: true } });

  const runs = tenantId
    ? await prisma.reconciliationRun.findMany({
        where: { tenant_id: tenantId },
        include: { mismatches: true },
        orderBy: { ran_at: "desc" },
        take: 20,
      })
    : [];

  const statusBadge = (s: string) => {
    if (s === "green") return "badge-success";
    if (s === "mismatch") return "badge-danger";
    if (s === "running") return "badge-accent";
    return "badge-neutral";
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reconciliation</h1>
          <p className="page-subtitle">Ledger vs Stripe/Razorpay — nightly</p>
        </div>
        {tenantId && (
          <form method="POST" action="/api/reconciliation">
            <input type="hidden" name="tenantId" value={tenantId} />
            <button type="submit" className="btn btn-secondary btn-sm">Run now</button>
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

      <div className="card">
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Ran at</th>
                <th>Status</th>
                <th>Ledger total</th>
                <th>Gateway total</th>
                <th>Variance</th>
                <th>Mismatches</th>
              </tr>
            </thead>
            <tbody>
              {runs.length === 0 ? (
                <tr><td colSpan={6}><div className="empty-state">{tenantId ? "No reconciliation runs yet." : "Select a tenant."}</div></td></tr>
              ) : runs.map((r) => (
                <tr key={r.id}>
                  <td className="text-mono">{r.ran_at.toISOString().slice(0, 16).replace("T", " ")}</td>
                  <td><span className={`badge ${statusBadge(r.status)}`}>{r.status}</span></td>
                  <td>{(Number(r.ledger_total_minor) / 100).toFixed(2)}</td>
                  <td>{(Number(r.gateway_total_minor) / 100).toFixed(2)}</td>
                  <td>{r.variance_pct !== null ? Number(r.variance_pct).toFixed(3) + "%" : "—"}</td>
                  <td>
                    {r.mismatch_count === 0
                      ? <span className="badge badge-success">0</span>
                      : <span className="badge badge-danger">{r.mismatch_count}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {runs.some((r) => r.mismatches.length > 0) && (
          <>
            <div className="card-header" style={{ marginTop: "1px" }}><h2 className="card-title">Mismatch details</h2></div>
            <div style={{ overflowX: "auto" }}>
              <table className="data-table">
                <thead>
                  <tr><th>Run</th><th>Invoice ID</th><th>External ID</th><th>Ledger</th><th>Gateway</th><th>Reason</th></tr>
                </thead>
                <tbody>
                  {runs.flatMap((r) =>
                    r.mismatches.map((m) => (
                      <tr key={m.id}>
                        <td className="text-mono">{r.id.slice(-6)}</td>
                        <td className="text-mono">{m.invoice_id?.slice(-8) ?? "—"}</td>
                        <td className="text-mono">{m.external_invoice_id?.slice(-12) ?? "—"}</td>
                        <td>{m.ledger_amount_minor !== null ? (m.ledger_amount_minor / 100).toFixed(2) : "—"}</td>
                        <td>{m.gateway_amount_minor !== null ? (m.gateway_amount_minor / 100).toFixed(2) : "—"}</td>
                        <td className="text-secondary">{m.reason}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

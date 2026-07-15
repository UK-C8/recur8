import { prisma } from "@/lib/prisma";

export const revalidate = 0;

const FLEET_PRODUCTS = [
  { name: "LucidCarat", category: "Diamond Grading SaaS", pricingNote: "Per-certificate pricing, monthly billing" },
  { name: "Sentinel8", category: "Security Monitoring", pricingNote: "Per-seat per-month" },
  { name: "Voice Receptionist", category: "AI Telephony", pricingNote: "Per-minute usage + base fee" },
  { name: "SiteScore / RAG", category: "SEO Intelligence", pricingNote: "Per-domain, annual or monthly" },
];

export default async function FleetPage({
  searchParams,
}: {
  searchParams: Promise<{ tenantId?: string }>;
}) {
  const { tenantId } = await searchParams;
  const tenants = await prisma.tenant.findMany({ select: { id: true, name: true } });

  const existing = tenantId
    ? await prisma.fleetProduct.findUnique({ where: { tenant_id: tenantId } })
    : null;

  const allFleet = await prisma.fleetProduct.findMany({ orderBy: { onboarded_at: "desc" } });

  const statusBadge = (s: string) =>
    s === "production" ? "badge-success" : s === "test" ? "badge-warning" : "badge-neutral";

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Fleet Onboarding</h1>
          <p className="page-subtitle">Register fleet products for billing</p>
        </div>
      </div>

      <div className="fleet-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px", marginBottom: "24px" }}>
        <div className="card" style={{ padding: "24px" }}>
          <h2 style={{ fontSize: "14px", fontWeight: 700, margin: "0 0 16px", color: "var(--text-primary)" }}>Onboard product</h2>
          <form action="/api/fleet" method="POST" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div className="form-group">
              <label className="form-label">Workspace (tenant)</label>
              <select name="tenantId" defaultValue={tenantId ?? ""} className="form-input" required>
                <option value="" disabled>Select tenant…</option>
                {tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Fleet product</label>
              <select name="productName" defaultValue="" className="form-input" required>
                <option value="" disabled>Select product…</option>
                {FLEET_PRODUCTS.map((p) => <option key={p.name} value={p.name}>{p.name} — {p.category}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Status</label>
              <select name="status" defaultValue="test" className="form-input">
                <option value="test">Test mode</option>
                <option value="production">Production</option>
              </select>
            </div>
            <button type="submit" className="btn btn-primary" style={{ alignSelf: "flex-start" }}>Register product</button>
          </form>
        </div>

        <div className="card" style={{ padding: "24px" }}>
          <h2 style={{ fontSize: "14px", fontWeight: 700, margin: "0 0 16px", color: "var(--text-primary)" }}>Product catalogue</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {FLEET_PRODUCTS.map((p) => (
              <div key={p.name} style={{ padding: "12px", background: "var(--surface-raised)", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-subtle)" }}>
                <p style={{ margin: "0 0 2px", fontWeight: 600, fontSize: "13px", color: "var(--text-primary)" }}>{p.name}</p>
                <p style={{ margin: "0 0 2px", fontSize: "11.5px", color: "var(--text-secondary)" }}>{p.category}</p>
                <p style={{ margin: 0, fontSize: "11px", color: "var(--text-tertiary)" }}>{p.pricingNote}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header"><h2 className="card-title">Registered fleet products ({allFleet.length})</h2></div>
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Tenant</th>
                <th>Status</th>
                <th>Pricing</th>
                <th>Onboarded</th>
              </tr>
            </thead>
            <tbody>
              {allFleet.length === 0 ? (
                <tr><td colSpan={6}><div className="empty-state">No fleet products registered yet.</div></td></tr>
              ) : allFleet.map((f) => {
                const tenant = tenants.find((t) => t.id === f.tenant_id);
                return (
                  <tr key={f.id}>
                    <td style={{ fontWeight: 600 }}>{f.product_name}</td>
                    <td className="text-secondary">{f.category}</td>
                    <td className="text-secondary">{tenant?.name ?? f.tenant_id.slice(0, 8)}</td>
                    <td><span className={`badge ${statusBadge(f.status)}`}>{f.status}</span></td>
                    <td className="text-secondary" style={{ fontSize: "12px" }}>{f.pricing_note ?? "—"}</td>
                    <td className="text-mono">{f.onboarded_at.toISOString().slice(0, 10)}</td>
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

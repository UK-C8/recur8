"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";

type Sub = {
  id: string;
  status: string;
  gateway: string;
  cancel_at_period_end: boolean;
  current_period_end: string;
  plan_version: number;
  stripe_subscription_id: string | null;
  razorpay_subscription_id: string | null;
  customer: { email: string; name: string | null };
  plan: { id: string; name: string; unit_amount_minor: number; currency: string; billing_interval: string };
  invoices: { id: string; sequential_number: number; amount_minor: number; currency: string; status: string; created_at: string }[];
  mandate: { id: string; status: string; next_charge_at: string | null } | null;
};

type Plan = { id: string; name: string; unit_amount_minor: number; currency: string; billing_interval: string };

function SubscriptionDetail() {
  const { id } = useParams<{ id: string }>();
  const sp = useSearchParams();
  const tenantId = sp.get("tenantId") ?? "";

  const [sub, setSub] = useState<Sub | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [newPlanId, setNewPlanId] = useState("");
  const [preview, setPreview] = useState<{ amount_due: number; currency: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const headers = { "x-tenant-id": tenantId };

  async function load() {
    const r = await fetch(`/api/subscriptions/${id}`, { headers });
    if (r.ok) setSub(await r.json());
    const pr = await fetch("/api/plans", { headers });
    if (pr.ok) setPlans(await pr.json());
  }

  useEffect(() => { load(); }, [id]);

  async function fetchPreview(planId: string) {
    if (!planId || !sub?.stripe_subscription_id) return;
    const r = await fetch(`/api/subscriptions/${id}/preview?plan_id=${planId}`, { headers });
    if (r.ok) setPreview(await r.json());
  }

  async function action(act: string, planId?: string) {
    setLoading(true);
    setError("");
    const res = await fetch(`/api/subscriptions/${id}`, {
      method: "PATCH",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ action: act, plan_id: planId }),
    });
    const data = await res.json();
    if (!res.ok) { setError(data.error ?? "Failed"); setLoading(false); return; }
    await load();
    setLoading(false);
  }

  if (!sub) return <p className="text-secondary" style={{ fontSize: 13.5 }}>Loading…</p>;

  const otherPlans = plans.filter((p) => p.id !== sub.plan.id);
  const selectedPlan = plans.find((p) => p.id === newPlanId);
  const isUpgrade = selectedPlan && selectedPlan.unit_amount_minor > sub.plan.unit_amount_minor;

  const statusBadge: Record<string, string> = {
    active: "badge-success", past_due: "badge-danger", cancelled: "badge-neutral",
    trialing: "badge-accent", pending_checkout: "badge-warning", paused: "badge-warning",
  };

  return (
    <div style={{ maxWidth: 640 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Subscription</h1>
          <p className="page-subtitle text-mono">{sub.id}</p>
        </div>
        <Link href={`/subscriptions?tenantId=${tenantId}`} className="btn btn-secondary btn-sm">← Back</Link>
      </div>

      {sp.get("checkout") === "success" && (
        <div className="alert-success" style={{ marginBottom: 16 }}>
          Checkout complete — subscription is now active.
        </div>
      )}

      {error && <div className="alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header"><h2 className="card-title">Details</h2></div>
        <div style={{ padding: "16px 20px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, fontSize: 13.5 }}>
          <div><p className="text-secondary" style={{ fontSize: 11, marginBottom: 2 }}>Customer</p><p style={{ fontWeight: 600 }}>{sub.customer.email}</p></div>
          <div><p className="text-secondary" style={{ fontSize: 11, marginBottom: 2 }}>Status</p><span className={`badge ${statusBadge[sub.status] ?? "badge-neutral"}`}>{sub.status}</span></div>
          <div><p className="text-secondary" style={{ fontSize: 11, marginBottom: 2 }}>Plan</p><p style={{ fontWeight: 600 }}>{sub.plan.name} <span className="text-tertiary">v{sub.plan_version}</span></p></div>
          <div><p className="text-secondary" style={{ fontSize: 11, marginBottom: 2 }}>Price</p><p>{sub.plan.currency.toUpperCase()} {(sub.plan.unit_amount_minor / 100).toFixed(2)}/{sub.plan.billing_interval}</p></div>
          <div><p className="text-secondary" style={{ fontSize: 11, marginBottom: 2 }}>Period end</p><p className="text-mono">{new Date(sub.current_period_end).toISOString().slice(0, 10)}</p></div>
          <div><p className="text-secondary" style={{ fontSize: 11, marginBottom: 2 }}>Cancel at EOT</p><p>{sub.cancel_at_period_end ? "Yes" : "No"}</p></div>
          <div><p className="text-secondary" style={{ fontSize: 11, marginBottom: 2 }}>Gateway</p><p style={{ textTransform: "capitalize" }}>{sub.gateway}</p></div>
          {sub.mandate && (
            <div><p className="text-secondary" style={{ fontSize: 11, marginBottom: 2 }}>Mandate</p><p style={{ textTransform: "capitalize" }}>{sub.mandate.status}{sub.mandate.next_charge_at ? ` · next ${new Date(sub.mandate.next_charge_at).toLocaleDateString()}` : ""}</p></div>
          )}
        </div>
      </div>

      {sub.status !== "cancelled" && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-header"><h2 className="card-title">Actions</h2></div>
          <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
            {otherPlans.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ display: "flex", gap: 8 }}>
                  <select
                    value={newPlanId}
                    onChange={(e) => { setNewPlanId(e.target.value); setPreview(null); fetchPreview(e.target.value); }}
                    className="form-input"
                    style={{ flex: 1 }}
                  >
                    <option value="">Select plan to switch to…</option>
                    {otherPlans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — {p.currency} {(p.unit_amount_minor / 100).toFixed(2)}/{p.billing_interval}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => action(isUpgrade ? "upgrade" : "downgrade", newPlanId)}
                    disabled={!newPlanId || loading}
                    className="btn btn-primary"
                  >
                    {isUpgrade ? "Upgrade" : "Downgrade"}
                  </button>
                </div>
                {preview && (
                  <p style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                    Proration preview: {preview.currency.toUpperCase()} {(preview.amount_due / 100).toFixed(2)} due now
                  </p>
                )}
              </div>
            )}

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {sub.status === "active" && (
                <button onClick={() => action("pause")} disabled={loading} className="btn btn-secondary">Pause</button>
              )}
              {sub.status === "paused" && (
                <button onClick={() => action("resume")} disabled={loading} className="btn btn-secondary">Resume</button>
              )}
              <button
                onClick={() => action("cancel_eot")}
                disabled={loading || sub.cancel_at_period_end || sub.gateway !== "stripe"}
                title={sub.gateway !== "stripe" ? "Use Mandates page to revoke Razorpay subscriptions" : undefined}
                className="btn btn-secondary"
              >
                Cancel at period end
              </button>
              <button
                onClick={() => { if (confirm("Cancel immediately? This cannot be undone.")) action("cancel_now"); }}
                disabled={loading || sub.gateway !== "stripe"}
                title={sub.gateway !== "stripe" ? "Use Mandates page to revoke Razorpay subscriptions" : undefined}
                className="btn btn-danger"
              >
                Cancel immediately
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header"><h2 className="card-title">Invoices ({sub.invoices.length})</h2></div>
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Date</th>
                <th>PDF</th>
              </tr>
            </thead>
            <tbody>
              {sub.invoices.length === 0 ? (
                <tr><td colSpan={5}><div className="empty-state">No invoices yet.</div></td></tr>
              ) : sub.invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="text-mono">{String(inv.sequential_number).padStart(4, "0")}</td>
                  <td>{inv.currency.toUpperCase()} {(inv.amount_minor / 100).toFixed(2)}</td>
                  <td><span className={`badge ${inv.status === "paid" ? "badge-success" : "badge-neutral"}`}>{inv.status}</span></td>
                  <td className="text-mono">{new Date(inv.created_at).toISOString().slice(0, 10)}</td>
                  <td><a href={`/api/invoices/${inv.id}/pdf`} target="_blank" className="table-link">Download</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function SubscriptionDetailPage() {
  return <Suspense><SubscriptionDetail /></Suspense>;
}

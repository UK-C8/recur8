"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

function NewSubscriptionForm() {
  const sp = useSearchParams();
  const tenantId = sp.get("tenantId") ?? "";
  const presetCustomerId = sp.get("customerId") ?? "";

  const [customers, setCustomers] = useState<{ id: string; email: string }[]>([]);
  const [plans, setPlans] = useState<{ id: string; name: string; unit_amount_minor: number; currency: string; billing_interval: string }[]>([]);
  const [customerId, setCustomerId] = useState(presetCustomerId);
  const [planId, setPlanId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState<{ subscriptionId: string; dummy: boolean } | null>(null);

  useEffect(() => {
    if (!tenantId) return;
    const h = { "x-tenant-id": tenantId };
    fetch("/api/customers", { headers: h }).then((r) => r.json()).then(setCustomers);
    fetch("/api/plans", { headers: h }).then((r) => r.json()).then(setPlans);
  }, [tenantId]);

  const selectedPlan = plans.find((p) => p.id === planId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-tenant-id": tenantId },
      body: JSON.stringify({ customer_id: customerId, plan_id: planId }),
    });
    const data = await res.json();
    if (!res.ok) { setError(data.error ?? "Failed"); setLoading(false); return; }

    const url = new URL(data.checkout_url, window.location.origin);
    const isDummy = url.searchParams.get("dummy") === "1";
    const subId = url.pathname.split("/").at(-1) ?? "";

    if (isDummy) {
      setSuccess({ subscriptionId: subId, dummy: true });
      setLoading(false);
    } else {
      window.location.href = data.checkout_url;
    }
  }

  if (success) {
    const customer = customers.find((c) => c.id === customerId);
    return (
      <div>
        <div className="page-header">
          <div>
            <h1 className="page-title">Subscription created</h1>
            <p className="page-subtitle">Active immediately</p>
          </div>
        </div>
        <div className="card" style={{ maxWidth: 480, padding: "32px 28px" }}>
          <div style={{ textAlign: "center", marginBottom: 24 }}>
            <div style={{
              width: 56, height: 56, borderRadius: "50%",
              background: "var(--success-bg)", border: "2px solid var(--success-border)",
              display: "flex", alignItems: "center", justifyContent: "center",
              margin: "0 auto 16px",
            }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path d="M5 13l4 4L19 7" stroke="var(--success-text)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <h2 style={{ fontSize: 17, fontWeight: 700, color: "var(--text-primary)", margin: "0 0 6px" }}>
              Subscription active!
            </h2>
            <p style={{ fontSize: 13.5, color: "var(--text-secondary)", margin: 0 }}>
              {customer?.email} → {selectedPlan?.name}
            </p>
          </div>

          {success.dummy && (
            <div className="alert-success" style={{ marginBottom: 20, fontSize: 12.5 }}>
              <strong>Demo mode:</strong> Stripe Checkout skipped. Subscription marked active and a paid invoice created automatically.
            </div>
          )}

          <div style={{ display: "flex", gap: 10 }}>
            <Link
              href={`/subscriptions/${success.subscriptionId}?tenantId=${tenantId}`}
              className="btn btn-primary"
              style={{ flex: 1, justifyContent: "center" }}
            >
              View subscription
            </Link>
            <Link
              href={`/subscriptions?tenantId=${tenantId}`}
              className="btn btn-secondary"
              style={{ flex: 1, justifyContent: "center" }}
            >
              All subscriptions
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">New subscription</h1>
          <p className="page-subtitle">Create and activate a subscription</p>
        </div>
        <Link href={`/subscriptions?tenantId=${tenantId}`} className="btn btn-secondary btn-sm">
          ← Back
        </Link>
      </div>

      <div className="card" style={{ maxWidth: 480, padding: "24px" }}>
        {!tenantId && (
          <div className="alert-error" style={{ marginBottom: 16 }}>No workspace selected. Go back and select a tenant first.</div>
        )}
        {error && <div className="alert-error" style={{ marginBottom: 16 }}>{error}</div>}

        <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="form-group">
            <label className="form-label">Customer</label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              required
              className="form-input"
            >
              <option value="">Select customer…</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.email}</option>)}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Plan</label>
            <select
              value={planId}
              onChange={(e) => setPlanId(e.target.value)}
              required
              className="form-input"
            >
              <option value="">Select plan…</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {p.currency.toUpperCase()} {(p.unit_amount_minor / 100).toFixed(2)}/{p.billing_interval}
                </option>
              ))}
            </select>
          </div>

          {selectedPlan && (
            <div style={{ padding: "12px 14px", background: "var(--accent-subtle)", borderRadius: "var(--radius-sm)", fontSize: 13 }}>
              <p style={{ margin: "0 0 2px", fontWeight: 600, color: "var(--accent-text)" }}>{selectedPlan.name}</p>
              <p style={{ margin: 0, color: "var(--text-secondary)" }}>
                {selectedPlan.currency.toUpperCase()} {(selectedPlan.unit_amount_minor / 100).toFixed(2)} / {selectedPlan.billing_interval}
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !tenantId}
            className="btn btn-primary"
            style={{ marginTop: 4 }}
          >
            {loading ? "Creating…" : "Create subscription"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function NewSubscriptionPage() {
  return <Suspense><NewSubscriptionForm /></Suspense>;
}

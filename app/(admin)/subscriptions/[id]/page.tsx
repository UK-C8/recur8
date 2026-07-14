"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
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

  if (!sub) return <p className="text-gray-500 text-sm">Loading…</p>;

  const otherPlans = plans.filter((p) => p.id !== sub.plan.id);
  const selectedPlan = plans.find((p) => p.id === newPlanId);
  const isUpgrade = selectedPlan && selectedPlan.unit_amount_minor > sub.plan.unit_amount_minor;

  return (
    <div className="max-w-2xl">
      <div className="mb-4">
        <Link href={`/subscriptions?tenantId=${tenantId}`} className="text-blue-600 text-sm hover:underline">
          ← Back
        </Link>
      </div>
      <h1 className="text-xl font-bold mb-1 text-gray-900">Subscription</h1>
      <p className="text-sm text-gray-500 mb-6 font-mono">{sub.id}</p>

      {sp.get("checkout") === "success" && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded text-sm text-green-700">
          Checkout complete — waiting for Stripe webhook to activate.
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded p-4 mb-6 grid grid-cols-2 gap-4 text-sm">
        <div><p className="text-gray-500">Customer</p><p className="font-medium">{sub.customer.email}</p></div>
        <div><p className="text-gray-500">Status</p><p className="font-medium">{sub.status}</p></div>
        <div><p className="text-gray-500">Plan</p><p className="font-medium">{sub.plan.name} v{sub.plan_version}</p></div>
        <div><p className="text-gray-500">Price</p><p className="font-medium">{sub.plan.currency} {(sub.plan.unit_amount_minor / 100).toFixed(2)}/{sub.plan.billing_interval}</p></div>
        <div><p className="text-gray-500">Period end</p><p className="font-medium">{new Date(sub.current_period_end).toISOString().slice(0, 10)}</p></div>
        <div><p className="text-gray-500">Cancel at EOT</p><p className="font-medium">{sub.cancel_at_period_end ? "Yes" : "No"}</p></div>
        <div><p className="text-gray-500">Gateway</p><p className="font-medium capitalize">{sub.gateway}</p></div>
        {sub.mandate && (
          <div><p className="text-gray-500">Mandate</p><p className="font-medium capitalize">{sub.mandate.status}{sub.mandate.next_charge_at ? ` · next ${new Date(sub.mandate.next_charge_at).toLocaleDateString()}` : ""}</p></div>
        )}
      </div>

      {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

      {sub.status !== "cancelled" && (
        <div className="bg-white border border-gray-200 rounded p-4 mb-6 space-y-4">
          <h2 className="font-medium text-sm">Actions</h2>

          {otherPlans.length > 0 && (
            <div className="space-y-2">
              <div className="flex gap-2">
                <select
                  value={newPlanId}
                  onChange={(e) => { setNewPlanId(e.target.value); setPreview(null); fetchPreview(e.target.value); }}
                  className="border border-gray-300 rounded px-3 py-2 text-sm flex-1"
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
                  className="bg-blue-600 text-white px-4 py-2 rounded text-sm disabled:opacity-50"
                >
                  {isUpgrade ? "Upgrade" : "Downgrade"}
                </button>
              </div>
              {preview && (
                <p className="text-xs text-gray-600">
                  Proration preview: {preview.currency.toUpperCase()} {(preview.amount_due / 100).toFixed(2)} due now
                </p>
              )}
            </div>
          )}

          <div className="flex gap-2 flex-wrap">
            {sub.status === "active" && (
              <button
                onClick={() => action("pause")}
                disabled={loading}
                className="border border-gray-300 text-gray-700 px-4 py-2 rounded text-sm disabled:opacity-50"
              >
                Pause
              </button>
            )}
            {sub.status === "paused" && (
              <button
                onClick={() => action("resume")}
                disabled={loading}
                className="border border-gray-300 text-gray-700 px-4 py-2 rounded text-sm disabled:opacity-50"
              >
                Resume
              </button>
            )}
            <button
              onClick={() => action("cancel_eot")}
              disabled={loading || sub.cancel_at_period_end || sub.gateway !== "stripe"}
              title={sub.gateway !== "stripe" ? "Use Mandates page to revoke Razorpay subscriptions" : undefined}
              className="border border-gray-300 text-gray-700 px-4 py-2 rounded text-sm disabled:opacity-50"
            >
              Cancel at period end
            </button>
            <button
              onClick={() => { if (confirm("Cancel immediately? This cannot be undone.")) action("cancel_now"); }}
              disabled={loading || sub.gateway !== "stripe"}
              title={sub.gateway !== "stripe" ? "Use Mandates page to revoke Razorpay subscriptions" : undefined}
              className="border border-red-300 text-red-600 px-4 py-2 rounded text-sm disabled:opacity-50"
            >
              Cancel immediately
            </button>
          </div>
        </div>
      )}

      <h2 className="font-medium text-sm mb-3">Invoices</h2>
      {sub.invoices.length === 0 ? (
        <p className="text-sm text-gray-500">No invoices yet.</p>
      ) : (
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-gray-200 text-left text-gray-500">
              <th className="pb-2 font-medium">#</th>
              <th className="pb-2 font-medium">Amount</th>
              <th className="pb-2 font-medium">Status</th>
              <th className="pb-2 font-medium">Date</th>
              <th className="pb-2 font-medium">PDF</th>
            </tr>
          </thead>
          <tbody>
            {sub.invoices.map((inv) => (
              <tr key={inv.id} className="border-b border-gray-100">
                <td className="py-2">{String(inv.sequential_number).padStart(4, "0")}</td>
                <td className="py-2">{inv.currency.toUpperCase()} {(inv.amount_minor / 100).toFixed(2)}</td>
                <td className="py-2">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${inv.status === "paid" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                    {inv.status}
                  </span>
                </td>
                <td className="py-2 text-gray-500">{new Date(inv.created_at).toISOString().slice(0, 10)}</td>
                <td className="py-2">
                  <a href={`/api/invoices/${inv.id}/pdf`} target="_blank" className="text-blue-600 hover:underline text-xs">
                    Download
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default function SubscriptionDetailPage() {
  return <Suspense><SubscriptionDetail /></Suspense>;
}

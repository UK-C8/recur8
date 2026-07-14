"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function NewSubscriptionForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const tenantId = sp.get("tenantId") ?? "";
  const presetCustomerId = sp.get("customerId") ?? "";

  const [customers, setCustomers] = useState<{ id: string; email: string }[]>([]);
  const [plans, setPlans] = useState<{ id: string; name: string; unit_amount_minor: number; currency: string; billing_interval: string }[]>([]);
  const [customerId, setCustomerId] = useState(presetCustomerId);
  const [planId, setPlanId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!tenantId) return;
    const h = { "x-tenant-id": tenantId };
    fetch("/api/customers", { headers: h }).then((r) => r.json()).then(setCustomers);
    fetch("/api/plans", { headers: h }).then((r) => r.json()).then(setPlans);
  }, [tenantId]);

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
    window.location.href = data.checkout_url;
  }

  return (
    <div className="max-w-md">
      <h1 className="text-xl font-bold mb-6 text-gray-900">New subscription</h1>
      <form onSubmit={submit} className="space-y-4">
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <label className="block text-sm">
          <span className="text-gray-900">Customer</span>
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            required
            className="mt-1 block w-full border border-gray-300 rounded px-3 py-2 text-sm"
          >
            <option value="">Select customer</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.email}</option>)}
          </select>
        </label>
        <label className="block text-sm">
          <span className="text-gray-900">Plan</span>
          <select
            value={planId}
            onChange={(e) => setPlanId(e.target.value)}
            required
            className="mt-1 block w-full border border-gray-300 rounded px-3 py-2 text-sm"
          >
            <option value="">Select plan</option>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {p.currency} {(p.unit_amount_minor / 100).toFixed(2)}/{p.billing_interval}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={loading} className="bg-gray-900 text-white px-4 py-2 rounded text-sm disabled:opacity-50">
          {loading ? "Redirecting to Stripe…" : "Subscribe → Stripe Checkout"}
        </button>
      </form>
    </div>
  );
}

export default function NewSubscriptionPage() {
  return <Suspense><NewSubscriptionForm /></Suspense>;
}

"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function NewPlanForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const tenantId = sp.get("tenantId") ?? "";
  const editId = sp.get("editId");

  const [form, setForm] = useState({
    name: "",
    pricing_model: "flat",
    currency: "USD",
    billing_interval: "month",
    unit_amount_minor: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const url = editId ? `/api/plans/${editId}` : "/api/plans";
    const method = editId ? "PUT" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", "x-tenant-id": tenantId },
      body: JSON.stringify({ ...form, unit_amount_minor: Number(form.unit_amount_minor) }),
    });
    const data = await res.json();
    if (!res.ok) { setError(data.error ?? "Failed"); setLoading(false); return; }
    router.push(`/plans?tenantId=${tenantId}`);
  }

  return (
    <div className="max-w-md">
      <h1 className="text-xl font-bold mb-6 text-gray-900">{editId ? "Edit plan (new version)" : "New plan"}</h1>
      <form onSubmit={submit} className="space-y-4">
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <label className="block text-sm">
          <span className="text-gray-900">Name</span>
          <input
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            required
            className="mt-1 block w-full border border-gray-300 rounded px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-sm">
          <span className="text-gray-900">Pricing model</span>
          <select
            value={form.pricing_model}
            onChange={(e) => setForm((f) => ({ ...f, pricing_model: e.target.value }))}
            className="mt-1 block w-full border border-gray-300 rounded px-3 py-2 text-sm"
          >
            <option value="flat">Flat</option>
            <option value="per_seat">Per seat</option>
          </select>
        </label>
        <label className="block text-sm">
          <span className="text-gray-900">Currency</span>
          <select
            value={form.currency}
            onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
            className="mt-1 block w-full border border-gray-300 rounded px-3 py-2 text-sm"
          >
            <option value="USD">USD</option>
            <option value="INR">INR</option>
            <option value="GBP">GBP</option>
            <option value="EUR">EUR</option>
          </select>
        </label>
        <label className="block text-sm">
          <span className="text-gray-900">Billing interval</span>
          <select
            value={form.billing_interval}
            onChange={(e) => setForm((f) => ({ ...f, billing_interval: e.target.value }))}
            className="mt-1 block w-full border border-gray-300 rounded px-3 py-2 text-sm"
          >
            <option value="month">Monthly</option>
            <option value="year">Yearly</option>
            <option value="week">Weekly</option>
          </select>
        </label>
        <label className="block text-sm">
          <span className="text-gray-900">Price (minor units — e.g. 2999 = $29.99)</span>
          <input
            type="number"
            min={1}
            value={form.unit_amount_minor}
            onChange={(e) => setForm((f) => ({ ...f, unit_amount_minor: e.target.value }))}
            required
            className="mt-1 block w-full border border-gray-300 rounded px-3 py-2 text-sm"
          />
        </label>
        <button type="submit" disabled={loading} className="bg-gray-900 text-white px-4 py-2 rounded text-sm disabled:opacity-50">
          {loading ? "Saving…" : editId ? "Create new version" : "Create plan"}
        </button>
      </form>
    </div>
  );
}

export default function NewPlanPage() {
  return <Suspense><NewPlanForm /></Suspense>;
}

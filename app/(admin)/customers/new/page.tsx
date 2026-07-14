"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function NewCustomerForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const tenantId = sp.get("tenantId") ?? "";

  const [form, setForm] = useState({ email: "", name: "", country: "US" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-tenant-id": tenantId },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) { setError(data.error ?? "Failed"); setLoading(false); return; }
    router.push(`/customers?tenantId=${tenantId}`);
  }

  return (
    <div className="max-w-md">
      <h1 className="text-xl font-bold mb-6 text-gray-900">New customer</h1>
      <form onSubmit={submit} className="space-y-4">
        {error && <p className="text-red-600 text-sm">{error}</p>}
        {(["email", "name"] as const).map((f) => (
          <label key={f} className="block text-sm">
            <span className="text-gray-900 capitalize">{f}</span>
            <input
              value={form[f]}
              onChange={(e) => setForm((p) => ({ ...p, [f]: e.target.value }))}
              required={f === "email"}
              className="mt-1 block w-full border border-gray-300 rounded px-3 py-2 text-sm"
            />
          </label>
        ))}
        <label className="block text-sm">
          <span className="text-gray-900">Country (ISO 2)</span>
          <input
            value={form.country}
            onChange={(e) => setForm((p) => ({ ...p, country: e.target.value.toUpperCase().slice(0, 2) }))}
            maxLength={2}
            required
            className="mt-1 block w-full border border-gray-300 rounded px-3 py-2 text-sm"
          />
        </label>
        <button type="submit" disabled={loading} className="bg-gray-900 text-white px-4 py-2 rounded text-sm disabled:opacity-50">
          {loading ? "Creating…" : "Create customer"}
        </button>
      </form>
    </div>
  );
}

export default function NewCustomerPage() {
  return <Suspense><NewCustomerForm /></Suspense>;
}

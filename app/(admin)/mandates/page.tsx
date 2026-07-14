"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

type Mandate = {
  id: string;
  status: string;
  auth_type: string | null;
  currency: string;
  max_amount_minor: number | null;
  next_charge_at: string | null;
  external_mandate_id: string | null;
  customer: { email: string; name: string | null };
};

function MandateList() {
  const sp = useSearchParams();
  const tenantId = sp.get("tenantId") ?? "";
  const [mandates, setMandates] = useState<Mandate[]>([]);

  useEffect(() => {
    if (!tenantId) return;
    fetch("/api/mandates", { headers: { "x-tenant-id": tenantId } })
      .then((r) => r.json())
      .then(setMandates);
  }, [tenantId]);

  async function revoke(id: string) {
    if (!confirm("Revoke this mandate? This cancels the subscription.")) return;
    await fetch(`/api/mandates/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-tenant-id": tenantId },
      body: JSON.stringify({ action: "revoke" }),
    });
    setMandates((m) => m.filter((x) => x.id !== id));
  }

  return (
    <div>
      <h1 className="text-xl font-bold mb-6 text-gray-900">Mandates</h1>
      {mandates.length === 0 ? (
        <p className="text-sm text-gray-500">No mandates yet. India-rail (INR) subscriptions appear here.</p>
      ) : (
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-gray-200 text-left text-gray-500">
              <th className="pb-2 font-medium">Customer</th>
              <th className="pb-2 font-medium">Status</th>
              <th className="pb-2 font-medium">Auth</th>
              <th className="pb-2 font-medium">Cap</th>
              <th className="pb-2 font-medium">Next charge</th>
              <th className="pb-2 font-medium">Razorpay ID</th>
              <th className="pb-2 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {mandates.map((m) => (
              <tr key={m.id} className="border-b border-gray-100">
                <td className="py-2">{m.customer.name ?? m.customer.email}</td>
                <td className="py-2">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${m.status === "active" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                    {m.status}
                  </span>
                </td>
                <td className="py-2 text-gray-500">{m.auth_type ?? "—"}</td>
                <td className="py-2">
                  {m.max_amount_minor ? `${m.currency} ${(m.max_amount_minor / 100).toFixed(0)}` : "—"}
                </td>
                <td className="py-2 text-gray-500">
                  {m.next_charge_at ? new Date(m.next_charge_at).toLocaleDateString() : "—"}
                </td>
                <td className="py-2 font-mono text-xs text-gray-400">{m.external_mandate_id?.slice(0, 16) ?? "—"}</td>
                <td className="py-2">
                  {m.status === "active" && (
                    <button
                      onClick={() => revoke(m.id)}
                      className="text-red-500 text-xs hover:underline"
                    >
                      Revoke
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default function MandatesPage() {
  return <Suspense><MandateList /></Suspense>;
}

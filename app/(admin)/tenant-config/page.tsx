"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

type Config = {
  afa_exempt_ceiling_default: number;
  afa_exempt_ceiling_specified: number;
  dunning_schedule: number[];
  max_dunning_attempts: number;
  grace_period_days: number;
  notification_email: string | null;
  supplier_gstin: string | null;
  supplier_state_code: string | null;
  lut_active: boolean;
};

function TenantConfigForm() {
  const sp = useSearchParams();
  const tenantId = sp.get("tenantId") ?? "";
  const [form, setForm] = useState<Config>({
    afa_exempt_ceiling_default: 1500000,
    afa_exempt_ceiling_specified: 10000000,
    dunning_schedule: [1, 3, 5, 7],
    max_dunning_attempts: 4,
    grace_period_days: 7,
    notification_email: "",
    supplier_gstin: "",
    supplier_state_code: "",
    lut_active: false,
  });
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!tenantId) return;
    fetch("/api/tenant-config", { headers: { "x-tenant-id": tenantId } })
      .then((r) => r.json())
      .then((data) => setForm((f) => ({ ...f, ...data, dunning_schedule: data.dunning_schedule ?? [1, 3, 5, 7] })));
  }, [tenantId]);

  function set<K extends keyof Config>(key: K, value: Config[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    await fetch("/api/tenant-config", {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-tenant-id": tenantId },
      body: JSON.stringify(form),
    });
    setSaved(true);
    setLoading(false);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="max-w-lg">
      <h1 className="text-xl font-bold mb-6 text-gray-900">Tenant configuration</h1>

      <form onSubmit={save} className="space-y-6">
        <section>
          <h2 className="text-sm font-semibold text-gray-900 mb-3">RBI e-Mandate (India)</h2>
          <div className="space-y-3">
            <label className="block text-sm">
              <span className="text-gray-900">AFA-exempt ceiling — default (paise)</span>
              <span className="block text-xs text-gray-400">Default Rs 15,000 = 1500000 paise</span>
              <input
                type="number"
                value={form.afa_exempt_ceiling_default}
                onChange={(e) => set("afa_exempt_ceiling_default", Number(e.target.value))}
                className="mt-1 block w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="text-gray-900">AFA-exempt ceiling — specified categories (paise)</span>
              <span className="block text-xs text-gray-400">Rs 1,00,000 = 10000000 paise</span>
              <input
                type="number"
                value={form.afa_exempt_ceiling_specified}
                onChange={(e) => set("afa_exempt_ceiling_specified", Number(e.target.value))}
                className="mt-1 block w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </label>
          </div>
        </section>

        <section>
          <h2 className="text-sm font-semibold text-gray-900 mb-3">Dunning</h2>
          <div className="space-y-3">
            <label className="block text-sm">
              <span className="text-gray-900">Retry schedule (days after failure, comma-separated)</span>
              <input
                type="text"
                value={form.dunning_schedule.join(", ")}
                onChange={(e) => set("dunning_schedule", e.target.value.split(",").map((s) => parseInt(s.trim())).filter(Boolean))}
                className="mt-1 block w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="text-gray-900">Max dunning attempts</span>
              <input
                type="number"
                min={1}
                max={10}
                value={form.max_dunning_attempts}
                onChange={(e) => set("max_dunning_attempts", Number(e.target.value))}
                className="mt-1 block w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="text-gray-900">Grace period (days)</span>
              <input
                type="number"
                min={0}
                value={form.grace_period_days}
                onChange={(e) => set("grace_period_days", Number(e.target.value))}
                className="mt-1 block w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="text-gray-900">Operator notification email</span>
              <input
                type="email"
                value={form.notification_email ?? ""}
                onChange={(e) => set("notification_email", e.target.value)}
                className="mt-1 block w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </label>
          </div>
        </section>

        <section>
          <h2 className="text-sm font-semibold text-gray-900 mb-1">GST</h2>
          <p className="text-xs text-amber-600 mb-3">⚠ Pending CA sign-off — do not set for production billing until reviewed</p>
          <div className="space-y-3">
            <label className="block text-sm">
              <span className="text-gray-900">Supplier GSTIN</span>
              <input
                type="text"
                maxLength={15}
                value={form.supplier_gstin ?? ""}
                onChange={(e) => set("supplier_gstin", e.target.value.toUpperCase())}
                className="mt-1 block w-full border border-gray-300 rounded px-3 py-2 text-sm font-mono"
              />
            </label>
            <label className="block text-sm">
              <span className="text-gray-900">Supplier state code (2 digits)</span>
              <input
                type="text"
                maxLength={2}
                value={form.supplier_state_code ?? ""}
                onChange={(e) => set("supplier_state_code", e.target.value)}
                className="mt-1 block w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.lut_active}
                onChange={(e) => set("lut_active", e.target.checked)}
              />
              <span>LUT active (zero-rates exports)</span>
            </label>
          </div>
        </section>

        <button
          type="submit"
          disabled={loading}
          className="bg-gray-900 text-white px-4 py-2 rounded text-sm disabled:opacity-50"
        >
          {saved ? "Saved!" : loading ? "Saving…" : "Save configuration"}
        </button>
      </form>
    </div>
  );
}

export default function TenantConfigPage() {
  return <Suspense><TenantConfigForm /></Suspense>;
}

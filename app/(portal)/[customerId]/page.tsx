import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";

export default async function PortalPage({ params }: { params: Promise<{ customerId: string }> }) {
  const { customerId } = await params;

  const customer = await prisma.customer.findFirst({
    where: { id: customerId },
    include: {
      subscriptions: {
        include: {
          plan: true,
          invoices: { orderBy: { created_at: "desc" }, take: 10 },
          mandate: true,
        },
        orderBy: { created_at: "desc" },
      },
    },
  });

  if (!customer) notFound();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Your Billing</h1>
        <p className="text-sm text-gray-500 mt-1">{customer.email}</p>
      </div>

      {customer.subscriptions.length === 0 ? (
        <p className="text-sm text-gray-500">No active subscriptions.</p>
      ) : (
        customer.subscriptions.map((sub) => (
          <div key={sub.id} className="bg-white border border-gray-200 rounded-lg p-5 space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-semibold">{sub.plan.name}</p>
                <p className="text-sm text-gray-500 mt-0.5">
                  {sub.plan.currency} {(sub.plan.unit_amount_minor / 100).toFixed(2)} / {sub.plan.billing_interval}
                </p>
              </div>
              <StatusBadge status={sub.status} />
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-gray-500 text-xs">Period</p>
                <p>{new Date(sub.current_period_start).toLocaleDateString()} – {new Date(sub.current_period_end).toLocaleDateString()}</p>
              </div>
              <div>
                <p className="text-gray-500 text-xs">Gateway</p>
                <p className="capitalize">{sub.gateway}</p>
              </div>
              {sub.mandate && (
                <>
                  <div>
                    <p className="text-gray-500 text-xs">Mandate status</p>
                    <p className="capitalize">{sub.mandate.status}</p>
                  </div>
                  {sub.mandate.next_charge_at && (
                    <div>
                      <p className="text-gray-500 text-xs">Next charge</p>
                      <p>{new Date(sub.mandate.next_charge_at).toLocaleDateString()}</p>
                    </div>
                  )}
                </>
              )}
            </div>

            {sub.invoices.length > 0 && (
              <div>
                <p className="text-xs font-medium text-gray-500 mb-2">Invoices</p>
                <div className="space-y-1">
                  {sub.invoices.map((inv) => (
                    <div key={inv.id} className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">
                        #{String(inv.sequential_number).padStart(4, "0")} — {inv.currency.toUpperCase()} {(inv.amount_minor / 100).toFixed(2)}
                      </span>
                      <div className="flex items-center gap-3">
                        <StatusBadge status={inv.status} />
                        <a
                          href={`/api/invoices/${inv.id}/pdf`}
                          target="_blank"
                          className="text-blue-600 hover:underline text-xs"
                        >
                          PDF
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))
      )}

      <p className="text-xs text-gray-400 text-center">
        To update your payment method or cancel, contact support.
        {/* ponytail: payment method self-serve update deferred to Phase 3 (requires Stripe Customer Portal or Razorpay hosted page) */}
      </p>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colours: Record<string, string> = {
    active: "bg-green-100 text-green-700",
    paid: "bg-green-100 text-green-700",
    past_due: "bg-yellow-100 text-yellow-700",
    paused: "bg-blue-100 text-blue-700",
    cancelled: "bg-gray-100 text-gray-500",
    pending_checkout: "bg-gray-100 text-gray-500",
    open: "bg-yellow-100 text-yellow-700",
  };
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${colours[status] ?? "bg-gray-100 text-gray-500"}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}

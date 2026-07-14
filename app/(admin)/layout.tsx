import type { ReactNode } from "react";
import Link from "next/link";

const nav = [
  { href: "/tenants", label: "Tenants" },
  { href: "/plans", label: "Plans" },
  { href: "/customers", label: "Customers" },
  { href: "/subscriptions", label: "Subscriptions" },
  { href: "/invoices", label: "Invoices" },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex bg-gray-50">
      <aside className="w-52 bg-white border-r border-gray-200 flex flex-col">
        <div className="px-5 py-4 border-b border-gray-100">
          <span className="font-bold text-gray-900">Recur8</span>
          <span className="ml-2 text-xs text-gray-400">admin</span>
        </div>
        <nav className="flex-1 py-4">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="block px-5 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-gray-900"
            >
              {n.label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="flex-1 p-8 overflow-auto">{children}</main>
    </div>
  );
}

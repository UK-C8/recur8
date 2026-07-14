import type { ReactNode } from "react";
import { NavLink } from "./nav-link";

const nav = [
  {
    href: "/tenants",
    label: "Tenants",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="1" y="7" width="14" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.4"/>
        <path d="M5 7V5a3 3 0 016 0v2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
        <circle cx="8" cy="11" r="1.2" fill="currentColor"/>
      </svg>
    ),
  },
  {
    href: "/plans",
    label: "Plans",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="1.5" y="1.5" width="13" height="13" rx="2" stroke="currentColor" strokeWidth="1.4"/>
        <path d="M5 8h6M5 5.5h6M5 10.5h4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
      </svg>
    ),
  },
  {
    href: "/customers",
    label: "Customers",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <circle cx="8" cy="5.5" r="3" stroke="currentColor" strokeWidth="1.4"/>
        <path d="M2 14c0-2.761 2.686-5 6-5s6 2.239 6 5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
      </svg>
    ),
  },
  {
    href: "/subscriptions",
    label: "Subscriptions",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M2 8a6 6 0 1112 0" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
        <path d="M14 8a6 6 0 01-12 0" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeDasharray="2 2"/>
        <path d="M11 5.5l2.5 2.5-2.5 2.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
  },
  {
    href: "/invoices",
    label: "Invoices",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M3 1.5h10a1 1 0 011 1v11a1 1 0 01-1 1H3a1 1 0 01-1-1v-11a1 1 0 011-1z" stroke="currentColor" strokeWidth="1.4"/>
        <path d="M5 5.5h6M5 8h6M5 10.5h3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
      </svg>
    ),
  },
  {
    href: "/mandates",
    label: "Mandates",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="1.5" y="4" width="13" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.4"/>
        <path d="M1.5 7h13" stroke="currentColor" strokeWidth="1.4"/>
        <path d="M4.5 10.5h3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
        <rect x="1.5" y="2.5" width="5" height="2" rx="1" fill="currentColor"/>
      </svg>
    ),
  },
  {
    href: "/tenant-config",
    label: "Config",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <circle cx="8" cy="8" r="2.5" stroke="currentColor" strokeWidth="1.4"/>
        <path d="M8 1.5v1.8M8 12.7v1.8M1.5 8h1.8M12.7 8h1.8M3.4 3.4l1.27 1.27M11.33 11.33l1.27 1.27M12.6 3.4l-1.27 1.27M4.67 11.33L3.4 12.6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
      </svg>
    ),
  },
];

const analyticsNav = [
  {
    href: "/analytics",
    label: "Analytics",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M2 12l3.5-4 3 2.5L12 5l2 2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M2 14h12" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
      </svg>
    ),
  },
  {
    href: "/revrec",
    label: "Rev-Rec",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="2" y="2" width="12" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.4"/>
        <path d="M5 9.5l2-2 2 2 2-3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
  },
  {
    href: "/advisory",
    label: "AI Advisory",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <circle cx="8" cy="6" r="4" stroke="currentColor" strokeWidth="1.4"/>
        <path d="M8 10v4M6 14h4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
        <path d="M7 5h.5a.5.5 0 01.5.5v2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
        <circle cx="7.8" cy="4" r=".5" fill="currentColor"/>
      </svg>
    ),
  },
  {
    href: "/reconciliation",
    label: "Reconciliation",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M3 8h10M3 5h7M3 11h5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
        <circle cx="12" cy="11" r="2.5" stroke="currentColor" strokeWidth="1.3"/>
        <path d="M11.3 11l.5.5.9-.8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
  },
  {
    href: "/fleet",
    label: "Fleet",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="1.5" y="4" width="5" height="8" rx="1" stroke="currentColor" strokeWidth="1.4"/>
        <rect x="9.5" y="2" width="5" height="10" rx="1" stroke="currentColor" strokeWidth="1.4"/>
        <path d="M6.5 8h3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
      </svg>
    ),
  },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark">R8</div>
          <div className="brand-text">
            <span className="brand-name">Recur8</span>
            <span className="brand-tag">Admin</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          <p className="nav-section-label">Workspace</p>
          {nav.slice(0, 3).map((n) => (
            <NavLink key={n.href} href={n.href} label={n.label} icon={n.icon} />
          ))}
          <p className="nav-section-label" style={{ marginTop: "1.25rem" }}>Billing</p>
          {nav.slice(3).map((n) => (
            <NavLink key={n.href} href={n.href} label={n.label} icon={n.icon} />
          ))}
          <p className="nav-section-label" style={{ marginTop: "1.25rem" }}>Insights</p>
          {analyticsNav.map((n) => (
            <NavLink key={n.href} href={n.href} label={n.label} icon={n.icon} />
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-footer-dot" />
          <span>Recur8 v2.0</span>
        </div>
      </aside>

      <main className="admin-main">
        {children}
      </main>
    </div>
  );
}

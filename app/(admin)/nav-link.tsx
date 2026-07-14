"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, label, icon }: { href: string; label: string; icon: React.ReactNode }) {
  const path = usePathname();
  const active = path === href || path.startsWith(href + "/");
  return (
    <Link
      href={href}
      className={`nav-item${active ? " nav-item--active" : ""}`}
    >
      <span className="nav-icon">{icon}</span>
      <span>{label}</span>
    </Link>
  );
}

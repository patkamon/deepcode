"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const nav = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/teams", label: "Teams" },
];

export function NavLinks() {
  const pathname = usePathname();

  return (
    <nav className="ml-auto flex gap-1 md:ml-0 md:flex-col md:gap-0.5">
      {nav.map((item) => {
        const active =
          item.href === "/teams"
            ? pathname === "/teams" || pathname.startsWith("/teams/")
            : pathname === "/dashboard";
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`rounded-lg px-3 py-2 text-sm font-medium md:block ${
              active
                ? "bg-blue-50 text-blue-800 ring-1 ring-blue-200"
                : "text-zinc-600 hover:bg-zinc-200/80 hover:text-zinc-900"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

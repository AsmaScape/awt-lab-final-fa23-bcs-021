"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/staff", label: "Bookings" },
  { href: "/staff/events", label: "Events" },
  { href: "/staff/check-in", label: "Check-in" },
  { href: "/staff/insights", label: "Insights" },
];

export function StaffNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Staff" className="-mt-4 mb-8 flex flex-wrap gap-2">
      {links.map(({ href, label }) => {
        const current = href === "/staff" ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className="flex min-h-11 items-center rounded-lg border border-line bg-surface px-4 font-medium hover:border-link aria-[current=page]:border-brand aria-[current=page]:bg-brand aria-[current=page]:text-white"
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

"use client";

import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * The session is read in the browser, not in the layout. Reading it on the server would make
 * every page dynamic and break the static (SSG) and ISR pages.
 */
export function NavLinks() {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const role = session?.user.role;

  const links = [
    { href: "/resources", label: "Events" },
    ...(role === "staff" ? [{ href: "/staff", label: "Staff area" }] : [{ href: "/dashboard", label: "My bookings" }]),
  ];

  return (
    <nav aria-label="Main" className="flex flex-wrap items-center gap-x-5 text-[0.95rem]">
      {links.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          prefetch={href === "/resources" ? undefined : false} // protected pages: do not cache their redirects
          aria-current={pathname.startsWith(href) ? "page" : undefined}
          className="flex min-h-11 items-center border-b-2 border-transparent font-medium hover:text-link aria-[current=page]:border-marigold"
        >
          {label}
        </Link>
      ))}
      {status === "authenticated" ? (
        <>
          <span className="text-muted">{session.user.name}</span>
          <button type="button" onClick={() => signOut({ callbackUrl: "/" })} className="min-h-11 cursor-pointer font-medium text-link hover:underline">
            Log out
          </button>
        </>
      ) : (
        <>
          <Link href="/login" className="flex min-h-11 items-center font-medium text-link hover:underline">
            Log in
          </Link>
          <Link href="/login?as=staff" className="flex min-h-11 items-center font-medium text-link hover:underline">
            Staff login
          </Link>
          <Link href="/register" className="flex min-h-9 items-center rounded-lg bg-brand px-3 font-semibold text-white hover:bg-brand-dark">
            Sign up
          </Link>
        </>
      )}
    </nav>
  );
}

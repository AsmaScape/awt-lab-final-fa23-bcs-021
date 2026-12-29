import Link from "next/link";
import { ThemeToggle } from "./ThemeToggle";
import { NavLinks } from "./NavLinks";

export function NavBar() {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 px-4 py-2 sm:px-6">
        <Link href="/" className="flex min-h-11 items-center font-display text-lg font-bold text-link">
          CUI Campus Events
        </Link>
        {/* On phones the toggle sits next to the site name and the links get their own row. */}
        <div className="sm:order-last">
          <ThemeToggle />
        </div>
        <div className="w-full sm:ml-auto sm:w-auto">
          <NavLinks />
        </div>
      </div>
    </header>
  );
}

import Link from "next/link";
import { NavLinks } from "./NavLinks";

export function NavBar() {
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 px-4 py-2 sm:px-6">
        <Link href="/" className="flex min-h-11 items-center font-display text-lg font-bold text-brand">
          CUI Campus Events
        </Link>
        <NavLinks />
      </div>
    </header>
  );
}

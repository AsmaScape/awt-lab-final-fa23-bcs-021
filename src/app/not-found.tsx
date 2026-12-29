import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="py-12">
      <p className="font-display text-7xl font-bold text-brand">404</p>
      <h1 className="mt-4 text-3xl font-bold">This page does not exist</h1>
      <p className="mt-2 text-muted">Check the address, or start again from the home page.</p>
      <Link href="/" className="btn mt-6">
        Go to the home page
      </Link>
    </div>
  );
}

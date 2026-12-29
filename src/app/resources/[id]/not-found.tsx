import Link from "next/link";

export default function EventNotFound() {
  return (
    <div className="py-12">
      <p className="font-display text-7xl font-bold text-brand">404</p>
      <h1 className="mt-4 text-3xl font-bold">We could not find that event</h1>
      <p className="mt-2 text-muted">It may have been removed, or the link may be incomplete.</p>
      <Link href="/resources" className="btn mt-6">
        See all events
      </Link>
    </div>
  );
}

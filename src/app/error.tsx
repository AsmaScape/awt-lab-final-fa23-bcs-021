"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="py-12" role="alert">
      <h1 className="text-3xl font-bold">This page could not load</h1>
      <p className="mt-2 text-muted">The booking service may be down for a moment. Your bookings are safe.</p>
      <button type="button" onClick={() => reset()} className="btn mt-6">
        Try again
      </button>
    </div>
  );
}

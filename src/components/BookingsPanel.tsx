"use client";

import Link from "next/link";
import { RequestError } from "@/lib/client";
import { isOptimistic, useCreateBooking, useEvents, useMyBookings } from "@/lib/bookings";
import { formatDate } from "@/lib/format";
import { BookingForm } from "./BookingForm";
import { StatusBadge } from "./StatusBadge";

function LoadError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const signedOut = error instanceof RequestError && error.status === 401;
  return (
    <div role="alert" className="rounded-lg bg-danger-soft p-4 text-danger">
      <p>{error.message}</p>
      {signedOut ? (
        <Link href="/login?callbackUrl=/dashboard" className="mt-2 inline-flex min-h-11 items-center font-semibold underline">
          Log in again
        </Link>
      ) : (
        <button type="button" onClick={onRetry} className="mt-2 min-h-11 cursor-pointer font-semibold underline">
          Try again
        </button>
      )}
    </div>
  );
}

export function BookingsPanel({ defaultEventId }: { defaultEventId?: string }) {
  const bookings = useMyBookings();
  const events = useEvents();
  const create = useCreateBooking();

  return (
    <div className="mt-8 grid gap-8 md:grid-cols-[20rem_1fr] md:items-start">
      <section className="panel p-5" aria-labelledby="new-booking">
        <h2 id="new-booking" className="mb-4 text-xl font-bold">
          Reserve seats
        </h2>
        {events.isPending ? (
          <p role="status">Loading events…</p>
        ) : events.isError ? (
          <LoadError error={events.error} onRetry={() => events.refetch()} />
        ) : (
          <BookingForm
            events={events.data}
            defaultEventId={events.data.some((e) => e.id === defaultEventId) ? defaultEventId : ""}
            onSubmit={(input) => create.mutate(input)}
            pending={create.isPending}
            error={create.error}
            success={create.data && `Reserved ${create.data.data.seats} ${create.data.data.seats === 1 ? "seat" : "seats"} for ${create.data.data.eventTitle}. Staff will confirm it soon.`}
          />
        )}
      </section>

      <section aria-labelledby="my-bookings">
        <h2 id="my-bookings" className="text-xl font-bold">
          Your reservations
        </h2>
        <div className="mt-4">
          {bookings.isPending ? (
            <div role="status">
              <span className="sr-only">Loading your bookings…</span>
              {[0, 1, 2].map((i) => (
                <div key={i} className="panel mb-3 h-20 motion-safe:animate-pulse" />
              ))}
            </div>
          ) : bookings.isError ? (
            <LoadError error={bookings.error} onRetry={() => bookings.refetch()} />
          ) : bookings.data.length === 0 ? (
            <p className="panel p-6 text-muted">You have no bookings yet. Choose an event in the form to make your first one.</p>
          ) : (
            <ul aria-label="Your bookings" className="space-y-3">
              {bookings.data.map((booking) => (
                <li
                  key={booking.id}
                  className={`panel flex flex-wrap items-center justify-between gap-3 p-4 ${isOptimistic(booking) ? "opacity-60" : ""}`}
                >
                  <div>
                    <p className="font-semibold">{booking.eventTitle}</p>
                    <p className="text-sm text-muted">
                      {formatDate(booking.eventStartsAt)}, {booking.seats} {booking.seats === 1 ? "seat" : "seats"}
                    </p>
                  </div>
                  {isOptimistic(booking) ? <span className="text-sm text-muted">Saving…</span> : <StatusBadge status={booking.status} />}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

"use client";

import Link from "next/link";
import { RequestError } from "@/lib/client";
import {
  useBookingNews,
  useCancelBooking,
  useCreateBooking,
  useEvents,
  useJoinWaitlist,
  useLeaveWaitlist,
  useMyBookings,
  useMyWaitlist,
} from "@/lib/bookings";
import { formatDate } from "@/lib/format";
import { BookingForm } from "./BookingForm";
import { BookingList } from "./BookingList";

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
  const waitlist = useMyWaitlist();
  const events = useEvents();
  const create = useCreateBooking();
  const cancel = useCancelBooking();
  const join = useJoinWaitlist();
  const leave = useLeaveWaitlist();
  useBookingNews(bookings.data);

  const created = create.data?.data;
  const active = bookings.data?.filter((b) => b.status === "pending" || b.status === "confirmed") ?? [];
  const history = bookings.data?.filter((b) => b.status === "completed" || b.status === "cancelled") ?? [];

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
            onJoinWaitlist={(input) => join.mutate(input, { onSuccess: () => create.reset() })}
            joining={join.isPending}
            pending={create.isPending}
            error={create.error}
            success={
              created &&
              `Reserved ${created.seats} ${created.seats === 1 ? "seat" : "seats"} for ${created.eventTitle}. Staff will confirm it soon.`
            }
          />
        )}
      </section>

      <div className="space-y-8">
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
            ) : active.length === 0 ? (
              <p className="panel p-6 text-muted">
                {history.length === 0
                  ? "You have no bookings yet. Choose an event in the form to make your first one."
                  : "You have no active bookings."}
              </p>
            ) : (
              <BookingList label="Your bookings" bookings={active} onCancel={(id) => cancel.mutate(id)} />
            )}
          </div>
        </section>

        {waitlist.isError && !bookings.isError && <LoadError error={waitlist.error} onRetry={() => waitlist.refetch()} />}
        {waitlist.data && waitlist.data.length > 0 && (
          <section aria-labelledby="my-waitlist">
            <h2 id="my-waitlist" className="text-xl font-bold">
              Waitlist
            </h2>
            <p className="mt-1 text-muted">We book you automatically when enough seats free up.</p>
            <ul aria-label="Your waitlist" className="mt-4 space-y-3">
              {waitlist.data.map((entry) => (
                <li key={entry.id} className="panel flex flex-wrap items-center justify-between gap-3 border-dashed p-4">
                  <div>
                    <p className="font-semibold">{entry.eventTitle}</p>
                    <p className="text-sm text-muted">
                      Number {entry.position} in line, {entry.seats} {entry.seats === 1 ? "seat" : "seats"}, {formatDate(entry.eventStartsAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={leave.isPending}
                    onClick={() => leave.mutate(entry.id)}
                    aria-label={`Leave the waitlist for ${entry.eventTitle}`}
                    className="btn-quiet px-3 text-sm"
                  >
                    Leave
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {history.length > 0 && (
          <details>
            <summary className="min-h-11 cursor-pointer font-display text-xl font-bold">Past and cancelled ({history.length})</summary>
            <div className="mt-3">
              <BookingList label="Past and cancelled bookings" bookings={history} />
            </div>
          </details>
        )}
      </div>
    </div>
  );
}

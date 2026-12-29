"use client";

import { useState, type FormEvent } from "react";
import { RequestError } from "@/lib/client";
import { useHydrated } from "@/lib/useHydrated";
import { formatDate, seatsLabel } from "@/lib/format";
import type { CampusEvent, NewBooking } from "@/lib/types";

const MAX_SEATS = 10;

type Props = {
  events: CampusEvent[];
  onSubmit: (booking: NewBooking) => void;
  /** Offered after the API answers that there are not enough seats. */
  onJoinWaitlist?: (booking: NewBooking) => void;
  joining?: boolean;
  pending?: boolean;
  error?: Error | null;
  success?: string;
  defaultEventId?: string;
};

function seatsLeft(error: Error): number | null {
  const details = error instanceof RequestError ? (error.details as { seatsAvailable?: number } | undefined) : undefined;
  return details?.seatsAvailable ?? null;
}

export function BookingForm({ events, onSubmit, onJoinWaitlist, joining = false, pending = false, error, success, defaultEventId = "" }: Props) {
  const [eventId, setEventId] = useState(defaultEventId);
  const [seats, setSeats] = useState("1");
  const [invalid, setInvalid] = useState<{ event?: string; seats?: string }>({});

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const count = Number(seats);
    const problems: typeof invalid = {};
    if (!eventId) problems.event = "Choose an event.";
    if (!Number.isInteger(count) || count < 1 || count > MAX_SEATS) {
      problems.seats = `Enter a whole number from 1 to ${MAX_SEATS}.`;
    }
    setInvalid(problems);
    // Whether enough seats are left is the API's decision (409), because only it has the live count.
    if (!problems.event && !problems.seats) onSubmit({ resourceId: eventId, seats: count });
  }

  const selected = events.find((event) => event.id === eventId);
  const left = error ? seatsLeft(error) : null;
  const hydrated = useHydrated();

  return (
    <form onSubmit={handleSubmit} noValidate aria-label="Reserve seats" className="space-y-4">
      <div>
        <label htmlFor="event" className="label">
          Event
        </label>
        <select
          id="event"
          value={eventId}
          onChange={(e) => setEventId(e.target.value)}
          aria-invalid={Boolean(invalid.event)}
          aria-describedby={invalid.event ? "event-error" : undefined}
          className="field"
        >
          <option value="">Choose an event</option>
          {events.map((event) => (
            <option key={event.id} value={event.id}>
              {event.title}{event.seatsAvailable <= 0 && " (full)"}
            </option>
          ))}
        </select>
        {selected && (
          <p className="mt-1 text-sm text-muted">
            {formatDate(selected.startsAt)}, {selected.venue}. {seatsLabel(selected.seatsAvailable, selected.capacity)}.
          </p>
        )}
        {invalid.event && (
          <p id="event-error" role="alert" className="mt-1 text-sm text-danger">
            {invalid.event}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="seats" className="label">
          Seats
        </label>
        <input
          id="seats"
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_SEATS}
          value={seats}
          onChange={(e) => setSeats(e.target.value)}
          aria-invalid={Boolean(invalid.seats)}
          aria-describedby={invalid.seats ? "seats-error" : undefined}
          className="field max-w-28"
        />
        {invalid.seats && (
          <p id="seats-error" role="alert" className="mt-1 text-sm text-danger">
            {invalid.seats}
          </p>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-danger/30 bg-danger-soft p-3 text-danger">
          <p className="font-semibold">{error.message}</p>
          {left !== null && (
            <p className="mt-1 text-sm">
              {left > 0
                ? `Only ${left} ${left === 1 ? "seat is" : "seats are"} available. Ask for fewer seats, or choose another event.`
                : "This event is fully booked. Join the waitlist, or choose another event."}
            </p>
          )}
          {left !== null && onJoinWaitlist && (
            <button
              type="button"
              disabled={joining}
              onClick={() => onJoinWaitlist({ resourceId: eventId, seats: Number(seats) })}
              className="btn-quiet mt-3 w-full"
            >
              {joining ? "Joining…" : `Join the waitlist for ${seats} ${seats === "1" ? "seat" : "seats"}`}
            </button>
          )}
        </div>
      )}

      {success && (
        <p role="status" className="rounded-lg bg-ok-soft p-3 text-ok">
          {success}
        </p>
      )}

      <button className="btn w-full" disabled={pending || !hydrated}>
        {pending ? "Reserving…" : "Reserve seats"}
      </button>
    </form>
  );
}

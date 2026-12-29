"use client";

import Link from "next/link";
import { isOptimistic } from "@/lib/bookings";
import { formatDate } from "@/lib/format";
import type { Booking } from "@/lib/types";
import { ConfirmButton } from "./ConfirmButton";
import { StatusBadge } from "./StatusBadge";

type Props = { label: string; bookings: Booking[]; onCancel?: (id: string) => void };

export function BookingList({ label, bookings, onCancel }: Props) {
  return (
    <ul aria-label={label} className="space-y-3">
      {bookings.map((booking) => {
        const saving = isOptimistic(booking);
        const active = booking.status === "pending" || booking.status === "confirmed";
        return (
          <li key={booking.id} className={`panel p-4 ${saving ? "opacity-60" : ""}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold">{booking.eventTitle}</p>
                <p className="text-sm text-muted">
                  {formatDate(booking.eventStartsAt)}, {booking.seats} {booking.seats === 1 ? "seat" : "seats"}
                  {booking.fromWaitlist && ", from the waitlist"}
                </p>
              </div>
              {saving ? <span className="text-sm text-muted">Saving…</span> : <StatusBadge status={booking.status} />}
            </div>
            {!saving && active && onCancel && (
              <div className="mt-3 flex flex-wrap gap-2">
                {booking.status === "confirmed" && (
                  <Link href={`/dashboard/tickets/${booking.id}`} className="btn px-3 text-sm">
                    View ticket
                  </Link>
                )}
                <ConfirmButton
                  title="Cancel this booking?"
                  description={`Your ${booking.seats === 1 ? "seat" : `${booking.seats} seats`} for ${booking.eventTitle} will go to other students. You cannot undo this.`}
                  confirmLabel="Cancel booking"
                  label={`Cancel booking for ${booking.eventTitle}`}
                  onConfirm={() => onCancel(booking.id)}
                >
                  Cancel booking
                </ConfirmButton>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

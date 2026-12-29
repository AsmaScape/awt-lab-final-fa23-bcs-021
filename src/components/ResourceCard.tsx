import Link from "next/link";
import { formatDay, formatMonth, formatTime, seatsLabel } from "@/lib/format";
import type { CampusEvent } from "@/lib/types";

/** One event, drawn like a ticket: date stub on the left, details on the right. */
export function ResourceCard({ event }: { event: CampusEvent }) {
  const full = event.seatsAvailable <= 0;
  return (
    <article className="panel relative flex overflow-hidden transition-colors hover:border-link">
      <div className="flex w-20 shrink-0 flex-col items-center justify-center border-r-2 border-dashed border-line bg-brand py-4 text-white">
        <span className="font-display text-3xl leading-none font-bold">{formatDay(event.startsAt)}</span>
        <span className="mt-1 text-sm">{formatMonth(event.startsAt)}</span>
      </div>
      <div className="min-w-0 flex-1 p-4">
        <h2 className="text-lg leading-snug font-semibold">
          <Link href={`/resources/${event.id}`} className="after:absolute after:inset-0">
            {event.title}
          </Link>
        </h2>
        <p className="mt-1 text-sm text-muted">
          {event.category}. {event.venue}, {formatTime(event.startsAt)} to {formatTime(event.endsAt)}
        </p>
        <p className={`mt-3 text-sm font-semibold ${full ? "text-danger" : "text-ok"}`}>
          {seatsLabel(event.seatsAvailable, event.capacity)}
        </p>
      </div>
    </article>
  );
}

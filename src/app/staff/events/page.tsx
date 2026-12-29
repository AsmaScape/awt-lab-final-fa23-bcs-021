import type { Metadata } from "next";
import Link from "next/link";
import { DeleteEventButton } from "@/components/DeleteEventButton";
import { apiFetch } from "@/lib/api";
import { formatDate, formatTime, seatsLabel } from "@/lib/format";
import { requireStaffPage } from "@/lib/staff";
import type { CampusEvent } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Manage events" };

export default async function StaffEventsPage() {
  const api = await requireStaffPage("/staff/events");
  const { data: events } = await apiFetch<{ data: CampusEvent[] }>("/events", api);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold sm:text-4xl">Manage events</h1>
        <Link href="/staff/events/new" className="btn">
          Create event
        </Link>
      </div>
      {events.length === 0 ? (
        <p className="panel mt-6 p-6 text-muted">There are no events yet. Create the first one.</p>
      ) : (
        <ul aria-label="Events" className="panel mt-6 divide-y divide-line">
          {events.map((event) => (
            <li key={event.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <Link href={`/resources/${event.id}`} className="font-semibold hover:text-link hover:underline">
                  {event.title}
                </Link>
                <p className="text-sm text-muted">
                  {event.category}. {formatDate(event.startsAt)}, {formatTime(event.startsAt)}, {event.venue}.{" "}
                  {seatsLabel(event.seatsAvailable, event.capacity)}.
                </p>
              </div>
              <div className="flex gap-2">
                <Link href={`/staff/events/${event.id}/edit`} aria-label={`Edit ${event.title}`} className="btn-quiet px-3 text-sm">
                  Edit
                </Link>
                <DeleteEventButton id={event.id} title={event.title} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api";
import { formatDate, formatTime, seatsLabel } from "@/lib/format";
import type { CampusEvent, Paginated } from "@/lib/types";

// ISR: served from cache and regenerated in the background at most once every 60 seconds.
// A booking also refreshes this page immediately through revalidatePath().
export const revalidate = 60;

/** Pre-render known events at build time. New events are generated on their first visit. */
export async function generateStaticParams() {
  try {
    const { data } = await apiFetch<Paginated<CampusEvent>>("/resources?page=1&limit=100", { revalidate });
    return data.map(({ id }) => ({ id }));
  } catch {
    return []; // the API being down must not break the build
  }
}

async function getEvent(id: string): Promise<CampusEvent> {
  try {
    const { data } = await apiFetch<{ data: CampusEvent }>(`/resources/${encodeURIComponent(id)}`, { revalidate });
    return data;
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
}

const hasStarted = (event: CampusEvent) => new Date(event.startsAt).getTime() <= Date.now();

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await getEvent((await params).id)).title };
}

export default async function ResourcePage({ params }: Props) {
  const event = await getEvent((await params).id);
  const full = event.seatsAvailable <= 0;
  const started = hasStarted(event);
  const facts = [
    ["Category", event.category],
    ["Date", formatDate(event.startsAt)],
    ["Time", `${formatTime(event.startsAt)} to ${formatTime(event.endsAt)}`],
    ["Venue", event.venue],
  ];

  return (
    <>
      <Link href="/resources" className="font-medium text-link hover:underline">
        Back to all events
      </Link>
      <article className="mt-4 grid gap-8 md:grid-cols-[1fr_20rem] md:items-start">
        <div>
          <h1 className="text-3xl leading-tight font-bold sm:text-5xl">{event.title}</h1>
          <p className="mt-5 max-w-prose text-lg leading-relaxed">{event.description}</p>
        </div>
        <aside className="panel overflow-hidden">
          <dl className="space-y-4 p-5">
            {facts.map(([term, value]) => (
              <div key={term}>
                <dt className="text-sm text-muted">{term}</dt>
                <dd className="font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="border-t-2 border-dashed border-line p-5">
            <p className={`font-display text-xl font-bold ${full || started ? "text-danger" : "text-ok"}`}>
              {started ? "Booking closed" : seatsLabel(event.seatsAvailable, event.capacity)}
            </p>
            {started ? (
              <p className="mt-2 text-muted">This event has already started.</p>
            ) : full ? (
              <>
                <p className="mt-2 text-muted">Join the waitlist and we book you automatically when seats free up.</p>
                <Link href={`/dashboard?event=${event.id}`} className="btn mt-4 w-full">
                  Join the waitlist
                </Link>
              </>
            ) : (
              <Link href={`/dashboard?event=${event.id}`} className="btn mt-4 w-full">
                Reserve seats
              </Link>
            )}
            <a href={`/api/resources/${event.id}/calendar`} className="btn-quiet mt-3 w-full">
              Add to calendar
            </a>
          </div>
        </aside>
      </article>
    </>
  );
}

import type { Insights } from "@/lib/types";

const dayLabel = (day: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

/** The next round number at or above the largest value, so the axis has a clean top. */
function axisTop(max: number): number {
  if (max <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 5, 10].map((m) => m * step).find((n) => n >= max)!;
}

export function DailyBookings({ days }: { days: Insights["daily"] }) {
  const top = axisTop(Math.max(...days.map((d) => d.bookings)));
  return (
    <figure className="panel p-5">
      <figcaption className="text-lg font-bold font-display">New bookings per day, last 14 days</figcaption>
      <div className="mt-6 flex gap-2">
        <div aria-hidden className="flex h-44 flex-col justify-between text-right text-xs text-muted tabular-nums">
          {[top, top / 2, 0].map((n) => (
            <span key={n} className="leading-none">
              {n}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <ul className="relative flex h-44 border-b border-line bg-[linear-gradient(var(--color-line),var(--color-line)),linear-gradient(var(--color-line),var(--color-line))] bg-[length:100%_1px] bg-[position:0_0,0_50%] bg-no-repeat">
            {days.map((d) => (
              <li key={d.day} tabIndex={0} aria-label={`${dayLabel(d.day)}: ${d.bookings}`} className="group relative flex flex-1 items-end justify-center">
                <span className="w-3/5 max-w-6 rounded-t bg-brand group-hover:bg-brand-dark" style={{ height: `${(d.bookings / top) * 100}%` }} />
                <span className="pointer-events-none absolute -top-9 z-10 hidden rounded-md border border-line bg-surface px-2 py-1 text-sm whitespace-nowrap shadow-sm group-hover:block group-focus:block">
                  {dayLabel(d.day)}: <strong>{d.bookings}</strong>
                </span>
              </li>
            ))}
          </ul>
          <div aria-hidden className="mt-2 flex justify-between text-xs text-muted">
            <span>{dayLabel(days[0].day)}</span>
            <span>{dayLabel(days[days.length - 1].day)}</span>
          </div>
        </div>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-link">Show as table</summary>
        <table className="mt-2 w-full max-w-xs text-left">
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Bookings</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.day}>
                <td>{dayLabel(d.day)}</td>
                <td className="tabular-nums">{d.bookings}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/** Every bar is labelled with its own numbers, so it needs neither a tooltip nor a table. */
export function EventFill({ events }: { events: Insights["events"] }) {
  return (
    <figure className="panel p-5">
      <figcaption className="text-lg font-bold font-display">Seats reserved, fullest events first</figcaption>
      {events.length === 0 ? (
        <p className="mt-4 text-muted">There are no upcoming events.</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {events.map((e) => (
            <li key={e.id}>
              <div className="flex justify-between gap-4 text-sm">
                <span className="font-medium">{e.title}</span>
                <span className="shrink-0 text-muted tabular-nums">
                  {e.seatsReserved} of {e.capacity}
                  {e.waiting > 0 && `, ${e.waiting} waiting`}
                </span>
              </div>
              <div aria-hidden className="mt-1.5 h-2.5 overflow-hidden rounded-r bg-line">
                <div className="h-full rounded-r bg-brand" style={{ width: `${(e.seatsReserved / e.capacity) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}

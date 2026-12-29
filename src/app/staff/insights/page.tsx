import type { Metadata } from "next";
import { DailyBookings, EventFill } from "@/components/InsightCharts";
import { apiFetch } from "@/lib/api";
import { requireStaffPage } from "@/lib/staff";
import type { Insights } from "@/lib/types";

// SSR: live figures, staff only
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Insights" };

export default async function InsightsPage() {
  const api = await requireStaffPage("/staff/insights");
  const { data } = await apiFetch<{ data: Insights }>("/insights", api);
  const { totals } = data;
  const percent = totals.seatsTotal ? Math.round((totals.seatsReserved / totals.seatsTotal) * 100) : 0;
  const tiles = [
    { label: "Upcoming events", value: totals.upcomingEvents },
    { label: "Seats reserved", value: totals.seatsReserved, note: `${percent}% of ${totals.seatsTotal}` },
    { label: "Waiting for confirmation", value: totals.pendingBookings },
    { label: "On a waitlist", value: totals.waiting },
  ];

  return (
    <>
      <h1 className="text-3xl font-bold sm:text-4xl">Insights</h1>
      <dl className="panel mt-6 grid grid-cols-2 gap-6 p-5 lg:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label}>
            <dt className="text-sm text-muted">{tile.label}</dt>
            <dd className="mt-1 font-display text-4xl font-bold">
              {tile.value}
              {tile.note && <span className="ml-2 font-sans text-sm font-normal text-muted">{tile.note}</span>}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <DailyBookings days={data.daily} />
        <EventFill events={data.events} />
      </div>
    </>
  );
}

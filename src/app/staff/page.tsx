import type { Metadata } from "next";
import Link from "next/link";
import { StatusActions } from "@/components/StatusActions";
import { StatusBadge } from "@/components/StatusBadge";
import { apiFetch } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { requireStaffPage } from "@/lib/staff";
import type { Booking, Paginated } from "@/lib/types";

// SSR: private, role-dependent data that must be current on every request
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Manage bookings" };

const STATUSES = ["pending", "confirmed", "completed", "cancelled"];
const PAGE_SIZE = 20;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function StaffPage({ searchParams }: Props) {
  const api = await requireStaffPage("/staff"); // server-side role check
  const params = await searchParams;
  const q = first(params.q).trim().slice(0, 100);
  const status = STATUSES.find((s) => s === first(params.status)) ?? "";
  const requested = Number(first(params.page));
  const page = Number.isInteger(requested) && requested > 0 && requested < 100_000 ? requested : 1;

  const filters = new URLSearchParams({ ...(q && { q }), ...(status && { status }) });
  const { data: bookings, meta } = await apiFetch<Paginated<Booking>>(`/bookings?${filters}&page=${page}&limit=${PAGE_SIZE}`, api);
  const pageHref = (n: number) => `/staff?${new URLSearchParams([...filters, ["page", String(n)]])}`;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold sm:text-4xl">Manage bookings</h1>
          <p className="mt-2 text-muted">Bookings only move forward: pending, confirmed, completed. Cancelling frees the seats.</p>
        </div>
        <a href={`/api/staff/bookings/export?${filters}`} className="btn-quiet">
          Export CSV
        </a>
      </div>

      <form action="/staff" role="search" key={filters.toString()} className="mt-6 flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-60">
          <label htmlFor="q" className="label">
            Search
          </label>
          <input id="q" name="q" type="search" defaultValue={q} maxLength={100} placeholder="Student, event or ticket code" className="field" />
        </div>
        <div>
          <label htmlFor="status" className="label">
            Status
          </label>
          <select id="status" name="status" defaultValue={status} className="field capitalize">
            <option value="">All</option>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <button className="btn">Search</button>
      </form>

      <p className="mt-4 text-muted" role="status">
        {meta.total} {meta.total === 1 ? "booking" : "bookings"}
      </p>

      {bookings.length === 0 ? (
        <p className="panel mt-4 p-6 text-muted">
          {q || status || page > 1 ? "No bookings match. Try a different search." : "No student has made a booking yet."}
        </p>
      ) : (
        <div className="panel mt-4 overflow-x-auto">
          <table className="w-full min-w-2xl text-left">
            <thead className="border-b border-line text-sm text-muted">
              <tr>
                {["Student", "Event", "Seats", "Status", "Change status"].map((h) => (
                  <th key={h} scope="col" className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {bookings.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-3">{b.studentName}</td>
                  <td className="px-4 py-3">
                    <span className="font-medium">{b.eventTitle}</span>
                    <span className="block text-sm text-muted">{formatDate(b.eventStartsAt)}</span>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{b.seats}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={b.status} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusActions id={b.id} status={b.status} label={`${b.studentName}'s booking for ${b.eventTitle}`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {meta.totalPages > 1 && (
        <nav aria-label="Pagination" className="mt-6 flex items-center justify-between gap-4">
          {page > 1 ? <Link href={pageHref(page - 1)} className="btn-quiet">Previous</Link> : <span />}
          <span className="text-muted">
            Page {page} of {meta.totalPages}
          </span>
          {page < meta.totalPages ? <Link href={pageHref(page + 1)} className="btn-quiet">Next</Link> : <span />}
        </nav>
      )}
    </>
  );
}

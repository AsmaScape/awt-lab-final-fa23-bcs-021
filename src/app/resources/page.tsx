import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { ResourceCard } from "@/components/ResourceCard";
import { apiFetch } from "@/lib/api";
import { CORRELATION_HEADER, logger } from "@/lib/logger";
import { CATEGORIES, type CampusEvent, type Paginated } from "@/lib/types";

// SSR: rendered on every request and never cached (see DECISIONS.md)
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Events" };

const PAGE_SIZE = 6;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

const SORTS = { date: "Soonest first", seats: "Most seats left", title: "Name (A to Z)" };

type Filters = { q: string; category: string; sort: string; available: string };

function hrefFor(page: number, filters: Filters) {
  const params = new URLSearchParams(activeFilters(filters));
  if (page > 1) params.set("page", String(page));
  return params.size ? `/resources?${params}` : "/resources";
}

/** Only the filters that differ from their default, to keep URLs short. */
function activeFilters({ q, category, sort, available }: Filters): Record<string, string> {
  return {
    ...(q && { q }),
    ...(category && { category }),
    ...(sort !== "date" && { sort }),
    ...(available && { available }),
  };
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ResourcesPage({ searchParams }: Props) {
  const params = await searchParams;
  const q = first(params.q).trim().slice(0, 100);
  // Unknown values in the URL fall back to the default instead of causing an API error.
  const category = CATEGORIES.find((c) => c === first(params.category)) ?? "";
  const sort = first(params.sort) in SORTS ? first(params.sort) : "date";
  const available = first(params.available) === "1" ? "1" : "";
  const filters = { q, category, sort, available };
  const filtered = Boolean(q || category || available);
  const requested = Number(first(params.page));
  const page = Number.isInteger(requested) && requested > 0 && requested < 100_000 ? requested : 1;

  const correlationId = (await headers()).get(CORRELATION_HEADER) ?? undefined;
  const query = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE), ...activeFilters(filters) });
  const { data: events, meta } = await apiFetch<Paginated<CampusEvent>>(`/resources?${query}`, {
    correlationId,
    log: logger.child({ correlationId }),
  });

  return (
    <>
      <h1 className="text-3xl font-bold sm:text-4xl">Upcoming events</h1>

      <form action="/resources" role="search" key={JSON.stringify(filters)} className="panel mt-6 grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto] lg:items-end">
        <div className="sm:col-span-2 lg:col-span-1">
        <label htmlFor="q" className="label">
          Search events
        </label>
        <input id="q" name="q" type="search" defaultValue={q} maxLength={100} placeholder="Search by name, topic or venue" className="field" />
        </div>
        <div>
          <label htmlFor="category" className="label">
            Category
          </label>
          <select id="category" name="category" defaultValue={category} className="field">
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="sort" className="label">
            Sort by
          </label>
          <select id="sort" name="sort" defaultValue={sort} className="field">
            {Object.entries(SORTS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <button className="btn order-last sm:col-span-2 lg:order-none lg:col-span-1">Search</button>
        <label className="flex min-h-11 items-center gap-2 sm:col-span-2 lg:order-last lg:col-span-4 lg:-mt-2 lg:min-h-0">
          <input type="checkbox" name="available" value="1" defaultChecked={Boolean(available)} className="size-5 accent-brand" />
          Only show events with seats left
        </label>
      </form>

      <p className="mt-6 text-muted" role="status">
        {meta.total} {meta.total === 1 ? "event" : "events"}
        {q && <> matching “{q}”</>}
        {filtered && (
          <Link href="/resources" className="ml-3 font-medium text-link underline">
            Clear filters
          </Link>
        )}
      </p>

      {events.length > 0 ? (
        <ul className="mt-4 grid gap-4 md:grid-cols-2">
          {events.map((event) => (
            <li key={event.id} className="*:h-full">
              <ResourceCard event={event} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="panel mt-4 p-6">
          {meta.total > 0 ? "There is nothing on this page. " : "No events found. Try a different search or clear the filters. "}
          {meta.total > 0 && (
            <Link href={hrefFor(1, filters)} className="font-medium text-link underline">
              Go to the first page
            </Link>
          )}
        </p>
      )}

      {meta.totalPages > 1 && (
        <nav aria-label="Pagination" className="mt-8 flex items-center justify-between gap-4">
          {page > 1 ? (
            <Link href={hrefFor(Math.min(page - 1, meta.totalPages), filters)} className="btn-quiet">
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted">
            Page {page} of {meta.totalPages}
          </span>
          {page < meta.totalPages ? (
            <Link href={hrefFor(page + 1, filters)} className="btn-quiet">
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}

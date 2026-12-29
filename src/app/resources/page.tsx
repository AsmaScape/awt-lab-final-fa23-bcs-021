import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { ResourceCard } from "@/components/ResourceCard";
import { apiFetch } from "@/lib/api";
import { CORRELATION_HEADER, logger } from "@/lib/logger";
import type { CampusEvent, Paginated } from "@/lib/types";

// SSR: rendered on every request and never cached (see DECISIONS.md)
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Events" };

const PAGE_SIZE = 6;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

function hrefFor(page: number, q: string) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (page > 1) params.set("page", String(page));
  return params.size ? `/resources?${params}` : "/resources";
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ResourcesPage({ searchParams }: Props) {
  const params = await searchParams;
  const q = first(params.q).trim().slice(0, 100);
  const requested = Number(first(params.page));
  const page = Number.isInteger(requested) && requested > 0 && requested < 100_000 ? requested : 1;

  const correlationId = (await headers()).get(CORRELATION_HEADER) ?? undefined;
  const query = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE), q });
  const { data: events, meta } = await apiFetch<Paginated<CampusEvent>>(`/resources?${query}`, {
    correlationId,
    log: logger.child({ correlationId }),
  });

  return (
    <>
      <h1 className="text-3xl font-bold sm:text-4xl">Upcoming events</h1>

      <form action="/resources" role="search" className="mt-6 flex max-w-xl gap-2">
        <label htmlFor="q" className="sr-only">
          Search events
        </label>
        <input id="q" name="q" type="search" key={q} defaultValue={q} maxLength={100} placeholder="Search by name, topic or venue" className="field" />
        <button className="btn">Search</button>
      </form>

      <p className="mt-6 text-muted" role="status">
        {meta.total} {meta.total === 1 ? "event" : "events"}
        {q && <> matching “{q}”</>}
        {q && (
          <Link href="/resources" className="ml-3 font-medium text-brand underline">
            Clear search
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
          {meta.total > 0 ? "There is nothing on this page. " : "No events found. Try a shorter or different search. "}
          {meta.total > 0 && (
            <Link href={hrefFor(1, q)} className="font-medium text-brand underline">
              Go to the first page
            </Link>
          )}
        </p>
      )}

      {meta.totalPages > 1 && (
        <nav aria-label="Pagination" className="mt-8 flex items-center justify-between gap-4">
          {page > 1 ? (
            <Link href={hrefFor(Math.min(page - 1, meta.totalPages), q)} className="btn-quiet">
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted">
            Page {page} of {meta.totalPages}
          </span>
          {page < meta.totalPages ? (
            <Link href={hrefFor(page + 1, q)} className="btn-quiet">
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

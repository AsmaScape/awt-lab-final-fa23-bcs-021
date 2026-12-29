import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventForm } from "@/components/EventForm";
import { ApiError, apiFetch } from "@/lib/api";
import { requireStaffPage } from "@/lib/staff";
import type { CampusEvent } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Edit event" };

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const api = await requireStaffPage(`/staff/events/${id}/edit`);
  const { data: event } = await apiFetch<{ data: CampusEvent }>(`/resources/${encodeURIComponent(id)}`, api).catch((err) => {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  });
  return (
    <>
      <h1 className="text-3xl font-bold sm:text-4xl">Edit event</h1>
      <EventForm event={event} />
    </>
  );
}

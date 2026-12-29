"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { explain, requestJson } from "@/lib/client";
import { fromLocalInput, toLocalInput } from "@/lib/format";
import { CATEGORIES, type CampusEvent } from "@/lib/types";
import { useHydrated } from "@/lib/useHydrated";

/** Creates an event, or edits the one it is given. */
export function EventForm({ event }: { event?: CampusEvent }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [dateError, setDateError] = useState("");
  const save = useMutation({
    mutationFn: (body: unknown) =>
      requestJson<{ data: CampusEvent }>(event ? `/api/staff/events/${event.id}` : "/api/staff/events", {
        method: event ? "PATCH" : "POST",
        body,
      }),
    onSuccess: ({ data }) => {
      toast.success(`${data.title} was ${event ? "updated" : "created"}.`);
      router.push("/staff/events");
      router.refresh();
    },
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name)).trim();
    const startsAt = fromLocalInput(text("startsAt"));
    const endsAt = fromLocalInput(text("endsAt"));
    if (endsAt <= startsAt) return setDateError("The event must end after it starts.");
    if (!event && startsAt <= new Date().toISOString()) return setDateError("Choose a start time in the future.");
    setDateError("");
    save.mutate({
      title: text("title"),
      description: text("description"),
      category: text("category"),
      venue: text("venue"),
      startsAt,
      endsAt,
      capacity: Number(form.get("capacity")),
    });
  }

  return (
    <form method="post" onSubmit={onSubmit} className="panel mt-6 grid max-w-2xl gap-4 p-5 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor="title" className="label">
          Title
        </label>
        <input id="title" name="title" required minLength={3} maxLength={200} defaultValue={event?.title} className="field" />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="description" className="label">
          Description
        </label>
        <textarea id="description" name="description" rows={4} maxLength={5000} defaultValue={event?.description} className="field py-2" />
      </div>
      <div>
        <label htmlFor="category" className="label">
          Category
        </label>
        <select id="category" name="category" defaultValue={event?.category} className="field">
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="venue" className="label">
          Venue
        </label>
        <input id="venue" name="venue" required minLength={2} maxLength={200} defaultValue={event?.venue} className="field" />
      </div>
      <div>
        <label htmlFor="startsAt" className="label">
          Starts
        </label>
        <input id="startsAt" name="startsAt" type="datetime-local" required defaultValue={event && toLocalInput(event.startsAt)} aria-describedby="time-note" className="field" />
      </div>
      <div>
        <label htmlFor="endsAt" className="label">
          Ends
        </label>
        <input id="endsAt" name="endsAt" type="datetime-local" required defaultValue={event && toLocalInput(event.endsAt)} aria-describedby="time-note" className="field" />
      </div>
      <p id="time-note" className="-mt-2 text-sm text-muted sm:col-span-2">
        Times are in Pakistan time.
      </p>
      <div>
        <label htmlFor="capacity" className="label">
          Seats
        </label>
        <input id="capacity" name="capacity" type="number" required min={1} max={10000} step={1} defaultValue={event?.capacity} className="field" />
      </div>
      {(dateError || save.isError) && (
        <p role="alert" className="rounded-lg bg-danger-soft p-3 text-danger sm:col-span-2">
          {dateError || explain(save.error!)}
        </p>
      )}
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <button className="btn" disabled={!hydrated || save.isPending || save.isSuccess}>
          {save.isPending ? "Saving…" : event ? "Save changes" : "Create event"}
        </button>
        <Link href="/staff/events" className="btn-quiet">
          Back to events
        </Link>
      </div>
    </form>
  );
}

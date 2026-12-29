import type { Metadata } from "next";
import { EventForm } from "@/components/EventForm";
import { requireStaffPage } from "@/lib/staff";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Create event" };

export default async function NewEventPage() {
  await requireStaffPage("/staff/events/new");
  return (
    <>
      <h1 className="text-3xl font-bold sm:text-4xl">Create event</h1>
      <EventForm />
    </>
  );
}

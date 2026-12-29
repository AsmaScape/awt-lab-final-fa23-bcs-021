import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { apiFetch } from "@/lib/api";
import { requireRole, withRoute } from "@/lib/route";
import type { Booking } from "@/lib/types";

// GET /api/bookings: the logged-in student's bookings
export const GET = withRoute(async (ctx) => {
  const token = await requireRole("student");
  return NextResponse.json(await apiFetch<{ data: Booking[] }>("/bookings/mine", { ...ctx, token }));
});

// POST /api/bookings: create one. The API's 409 and 422 responses are passed through.
export const POST = withRoute(async (ctx, req) => {
  const token = await requireRole("student");
  const body = await req.json().catch(() => ({}));
  const created = await apiFetch<{ data: Booking }>("/bookings", { ...ctx, token, method: "POST", body });
  ctx.log.info({ bookingId: created.data.id, seats: created.data.seats }, "booking created");
  // The event page is ISR; refresh it now so its seat count is not stale for up to a minute.
  revalidatePath(`/resources/${created.data.resourceId}`);
  return NextResponse.json(created, { status: 201 });
});

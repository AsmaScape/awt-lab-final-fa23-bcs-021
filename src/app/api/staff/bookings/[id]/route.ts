import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { apiFetch } from "@/lib/api";
import { requireRole, withRoute } from "@/lib/route";
import type { Booking } from "@/lib/types";

// PATCH /api/staff/bookings/:id { status }
export const PATCH = withRoute(async (ctx, req, { params }: { params: Promise<{ id: string }> }) => {
  const token = await requireRole("staff");
  const { id } = await params;
  const updated = await apiFetch<{ data: Booking }>(`/bookings/${encodeURIComponent(id)}/status`, {
    ...ctx,
    token,
    method: "PATCH",
    body: await req.json().catch(() => ({})),
  });
  ctx.log.info({ bookingId: id, status: updated.data.status }, "booking status changed");
  revalidatePath(`/resources/${updated.data.resourceId}`); // cancelling frees seats
  return NextResponse.json(updated);
});

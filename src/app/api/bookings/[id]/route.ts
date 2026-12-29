import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { apiFetch } from "@/lib/api";
import { requireRole, withRoute, type IdParams } from "@/lib/route";
import type { Booking } from "@/lib/types";

// DELETE /api/bookings/:id: a student cancels their own booking
export const DELETE = withRoute(async (ctx, _req, { params }: IdParams) => {
  const token = await requireRole("student");
  const { id } = await params;
  const res = await apiFetch<{ data: Booking }>(`/bookings/${encodeURIComponent(id)}`, { ...ctx, token, method: "DELETE" });
  ctx.log.info({ bookingId: id }, "booking cancelled by student");
  revalidatePath(`/resources/${res.data.resourceId}`);
  return NextResponse.json(res);
});

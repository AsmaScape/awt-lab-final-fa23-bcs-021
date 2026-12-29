import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { apiFetch } from "@/lib/api";
import { requireRole, withRoute, type IdParams } from "@/lib/route";
import type { CampusEvent } from "@/lib/types";

// PATCH /api/staff/events/:id
export const PATCH = withRoute(async (ctx, req, { params }: IdParams) => {
  const token = await requireRole("staff");
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const updated = await apiFetch<{ data: CampusEvent }>(`/events/${encodeURIComponent(id)}`, { ...ctx, token, method: "PATCH", body });
  ctx.log.info({ eventId: id }, "event updated");
  revalidatePath(`/resources/${id}`);
  return NextResponse.json(updated);
});

// DELETE /api/staff/events/:id: refused by the API (409) while the event has active bookings
export const DELETE = withRoute(async (ctx, _req, { params }: IdParams) => {
  const token = await requireRole("staff");
  const { id } = await params;
  await apiFetch(`/events/${encodeURIComponent(id)}`, { ...ctx, token, method: "DELETE" });
  ctx.log.info({ eventId: id }, "event deleted");
  revalidatePath(`/resources/${id}`);
  return NextResponse.json({ data: { id } });
});

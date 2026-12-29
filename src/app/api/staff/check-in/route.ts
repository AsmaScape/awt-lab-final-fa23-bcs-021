import { NextResponse } from "next/server";
import { apiFetch } from "@/lib/api";
import { requireRole, withRoute } from "@/lib/route";
import type { Booking } from "@/lib/types";

// POST /api/staff/check-in { code }: admit a ticket once
export const POST = withRoute(async (ctx, req) => {
  const token = await requireRole("staff");
  const body = await req.json().catch(() => ({}));
  const res = await apiFetch<{ data: Booking }>("/bookings/check-in", { ...ctx, token, method: "POST", body });
  ctx.log.info({ bookingId: res.data.id }, "ticket checked in");
  return NextResponse.json(res);
});

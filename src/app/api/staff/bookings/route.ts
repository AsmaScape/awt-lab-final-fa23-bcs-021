import { NextResponse } from "next/server";
import { apiFetch } from "@/lib/api";
import { requireRole, withRoute } from "@/lib/route";
import type { Booking } from "@/lib/types";

// GET /api/staff/bookings: the role is checked here again, independently of the middleware
export const GET = withRoute(async (ctx) => {
  const token = await requireRole("staff");
  return NextResponse.json(await apiFetch<{ data: Booking[] }>("/bookings", { ...ctx, token }));
});

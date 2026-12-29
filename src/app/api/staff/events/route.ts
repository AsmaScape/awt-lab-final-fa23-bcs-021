import { NextResponse } from "next/server";
import { apiFetch } from "@/lib/api";
import { requireRole, withRoute } from "@/lib/route";
import type { CampusEvent } from "@/lib/types";

// POST /api/staff/events: create an event
export const POST = withRoute(async (ctx, req) => {
  const token = await requireRole("staff");
  const body = await req.json().catch(() => ({}));
  const created = await apiFetch<{ data: CampusEvent }>("/events", { ...ctx, token, method: "POST", body });
  ctx.log.info({ eventId: created.data.id }, "event created");
  return NextResponse.json(created, { status: 201 });
});

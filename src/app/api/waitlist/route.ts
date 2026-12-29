import { NextResponse } from "next/server";
import { apiFetch } from "@/lib/api";
import { requireRole, withRoute } from "@/lib/route";
import type { WaitlistEntry } from "@/lib/types";

// GET /api/waitlist: the student's own waiting places
export const GET = withRoute(async (ctx) => {
  const token = await requireRole("student");
  return NextResponse.json(await apiFetch<{ data: WaitlistEntry[] }>("/waitlist/mine", { ...ctx, token }));
});

// POST /api/waitlist { resourceId, seats }
export const POST = withRoute(async (ctx, req) => {
  const token = await requireRole("student");
  const body = await req.json().catch(() => ({}));
  const entry = await apiFetch<{ data: WaitlistEntry }>("/waitlist", { ...ctx, token, method: "POST", body });
  ctx.log.info({ waitlistId: entry.data.id, position: entry.data.position }, "joined waitlist");
  return NextResponse.json(entry, { status: 201 });
});

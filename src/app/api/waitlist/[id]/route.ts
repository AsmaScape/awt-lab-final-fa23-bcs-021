import { NextResponse } from "next/server";
import { apiFetch } from "@/lib/api";
import { requireRole, withRoute, type IdParams } from "@/lib/route";

// DELETE /api/waitlist/:id: leave the waitlist
export const DELETE = withRoute(async (ctx, _req, { params }: IdParams) => {
  const token = await requireRole("student");
  const { id } = await params;
  return NextResponse.json(await apiFetch(`/waitlist/${encodeURIComponent(id)}`, { ...ctx, token, method: "DELETE" }));
});

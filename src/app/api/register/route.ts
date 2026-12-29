import { NextResponse } from "next/server";
import { apiFetch } from "@/lib/api";
import { withRoute } from "@/lib/route";
import type { Role } from "@/lib/types";

// POST /api/register: create a student account. The API ignores any role in the body.
export const POST = withRoute(async (ctx, req) => {
  const body = await req.json().catch(() => ({}));
  const { user } = await apiFetch<{ user: { id: string; role: Role } }>("/auth/register", { ...ctx, method: "POST", body });
  ctx.log.info({ userId: user.id }, "student registered");
  return NextResponse.json({ data: { id: user.id } }, { status: 201 }); // the API token is not sent to the browser
});

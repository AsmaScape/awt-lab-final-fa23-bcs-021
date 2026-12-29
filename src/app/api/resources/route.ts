import { NextResponse } from "next/server";
import { apiFetch } from "@/lib/api";
import { withRoute } from "@/lib/route";
import type { CampusEvent, Paginated } from "@/lib/types";

// GET /api/resources: events for the booking form (public)
export const GET = withRoute(async (ctx) =>
  NextResponse.json(await apiFetch<Paginated<CampusEvent>>("/resources?page=1&limit=100", ctx)),
);

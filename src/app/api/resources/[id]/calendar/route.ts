import { apiFetch } from "@/lib/api";
import { toIcs } from "@/lib/calendar";
import { withRoute, type IdParams } from "@/lib/route";
import type { CampusEvent } from "@/lib/types";

// GET /api/resources/:id/calendar: download the event as an .ics file (public)
export const GET = withRoute(async (ctx, req, { params }: IdParams) => {
  const { id } = await params;
  const { data } = await apiFetch<{ data: CampusEvent }>(`/resources/${encodeURIComponent(id)}`, ctx);
  return new Response(toIcs(data, new URL(`/resources/${data.id}`, req.url).href), {
    headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": 'attachment; filename="event.ics"' },
  });
});

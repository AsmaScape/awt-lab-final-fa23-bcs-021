import { apiFetch } from "@/lib/api";
import { csvRow } from "@/lib/csv";
import { formatDate, formatTime } from "@/lib/format";
import { requireRole, withRoute } from "@/lib/route";
import type { Booking } from "@/lib/types";

// GET /api/staff/bookings/export?q=&status=: the filtered bookings as a CSV file
export const GET = withRoute(async (ctx, req) => {
  const token = await requireRole("staff");
  const incoming = new URL(req.url).searchParams;
  const query = new URLSearchParams({ limit: "5000" });
  for (const key of ["q", "status"]) if (incoming.get(key)) query.set(key, incoming.get(key)!);
  const { data } = await apiFetch<{ data: Booking[] }>(`/bookings?${query}`, { ...ctx, token });

  const rows = data.map((b) =>
    csvRow([b.studentName ?? "", b.studentEmail ?? "", b.eventTitle, `${formatDate(b.eventStartsAt)} ${formatTime(b.eventStartsAt)}`, b.seats, b.status, b.ticketCode ?? ""]),
  );
  const csv = [csvRow(["Student", "Email", "Event", "Date", "Seats", "Status", "Ticket code"]), ...rows].join("\r\n");
  // The byte order mark makes Excel read the file as UTF-8.
  return new Response(`\uFEFF${csv}\r\n`, {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="bookings.csv"' },
  });
});

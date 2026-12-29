import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { StatusActions } from "@/components/StatusActions";
import { StatusBadge } from "@/components/StatusBadge";
import { apiFetch } from "@/lib/api";
import { authOptions, getAccessToken } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { CORRELATION_HEADER, logger } from "@/lib/logger";
import type { Booking } from "@/lib/types";

// SSR: private, role-dependent data that must be current on every request
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Manage bookings" };

export default async function StaffPage() {
  // The middleware already checked the role. Check it again here, next to the data, so a
  // matcher mistake or a middleware bypass cannot expose other students' bookings.
  const session = await getServerSession(authOptions);
  const token = await getAccessToken();
  if (!session || !token) redirect("/login?callbackUrl=/staff");
  if (session.user.role !== "staff") redirect("/dashboard?denied=staff");

  const correlationId = (await headers()).get(CORRELATION_HEADER) ?? undefined;
  const { data: bookings } = await apiFetch<{ data: Booking[] }>("/bookings", {
    token,
    correlationId,
    log: logger.child({ correlationId }),
  });

  return (
    <>
      <h1 className="text-3xl font-bold sm:text-4xl">Manage bookings</h1>
      <p className="mt-2 text-muted">Bookings only move forward: pending, confirmed, completed. Cancelling frees the seats.</p>
      {bookings.length === 0 ? (
        <p className="panel mt-6 p-6 text-muted">No student has made a booking yet.</p>
      ) : (
        <div className="panel mt-6 overflow-x-auto">
          <table className="w-full min-w-2xl text-left">
            <thead className="border-b border-line text-sm text-muted">
              <tr>
                {["Student", "Event", "Seats", "Status", "Change status"].map((h) => (
                  <th key={h} scope="col" className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {bookings.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-3">{b.studentName}</td>
                  <td className="px-4 py-3">
                    <span className="font-medium">{b.eventTitle}</span>
                    <span className="block text-sm text-muted">{formatDate(b.eventStartsAt)}</span>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{b.seats}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={b.status} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusActions id={b.id} status={b.status} label={`${b.studentName}'s booking for ${b.eventTitle}`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

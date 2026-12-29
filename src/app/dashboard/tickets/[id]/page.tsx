import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { PrintButton } from "@/components/PrintButton";
import { ApiError, apiFetch } from "@/lib/api";
import { authOptions, getAccessToken } from "@/lib/auth";
import { formatDate, formatTime } from "@/lib/format";
import { CORRELATION_HEADER, logger } from "@/lib/logger";
import type { Booking } from "@/lib/types";

// SSR: a private ticket that must show the current status
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ticket" };

const NOT_READY: Record<string, string> = {
  pending: "Staff have not confirmed this booking yet. Your ticket appears here once they do.",
  cancelled: "This booking was cancelled, so it has no ticket.",
};

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [session, token, requestHeaders] = await Promise.all([getServerSession(authOptions), getAccessToken(), headers()]);
  if (!session || !token) redirect(`/login?callbackUrl=${encodeURIComponent(`/dashboard/tickets/${id}`)}`);
  if (session.user.role !== "student") redirect("/dashboard");

  const correlationId = requestHeaders.get(CORRELATION_HEADER) ?? undefined;
  const { data: booking } = await apiFetch<{ data: Booking }>(`/bookings/${encodeURIComponent(id)}`, {
    token,
    correlationId,
    log: logger.child({ correlationId }),
  }).catch((err) => {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  });

  const problem = NOT_READY[booking.status];
  const origin = `${requestHeaders.get("x-forwarded-proto") ?? "http"}://${requestHeaders.get("host")}`;
  // Scanning with a phone camera opens the check-in page with the code filled in.
  const qr = problem ? "" : await QRCode.toDataURL(`${origin}/staff/check-in?code=${booking.ticketCode}`, { width: 440, margin: 1 });

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/dashboard" className="no-print font-medium text-link hover:underline">
        Back to my bookings
      </Link>
      <h1 className="mt-4 text-3xl font-bold">Your ticket</h1>
      {problem ? (
        <p className="panel mt-6 p-6">{problem}</p>
      ) : (
        <>
          <article className="panel mt-6 grid overflow-hidden sm:grid-cols-[1fr_auto]">
            <div className="space-y-4 p-6">
              <h2 className="text-2xl leading-tight font-bold">{booking.eventTitle}</h2>
              <dl className="grid grid-cols-2 gap-4">
                {[
                  ["Date", formatDate(booking.eventStartsAt)],
                  ["Time", `${formatTime(booking.eventStartsAt)} to ${formatTime(booking.eventEndsAt!)}`],
                  ["Venue", booking.eventVenue],
                  ["Seats", booking.seats],
                  ["Name", booking.studentName],
                ].map(([term, value]) => (
                  <div key={term}>
                    <dt className="text-sm text-muted">{term}</dt>
                    <dd className="font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="flex flex-col items-center justify-center gap-2 border-t-2 border-dashed border-line p-6 sm:border-t-0 sm:border-l-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL, nothing to optimise */}
              <img src={qr} alt="QR code for check-in" width={176} height={176} className="rounded-lg bg-white" />
              <p className="font-mono text-lg font-semibold tracking-wider">{booking.ticketCode}</p>
              {booking.status === "completed" && <p className="font-semibold text-muted">Already used</p>}
            </div>
          </article>
          <div className="no-print mt-6 flex flex-wrap items-center gap-3">
            <PrintButton />
            <a href={`/api/resources/${booking.resourceId}/calendar`} className="btn-quiet">
              Add to calendar
            </a>
          </div>
          <p className="no-print mt-4 text-muted">Show the QR code at the door, or read out the code below it.</p>
        </>
      )}
    </div>
  );
}

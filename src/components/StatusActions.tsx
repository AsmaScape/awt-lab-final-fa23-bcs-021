"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { requestJson } from "@/lib/client";
import type { BookingStatus } from "@/lib/types";

/** The forward-only lifecycle, mirrored from the API (which enforces it). */
const next: Record<BookingStatus, { status: BookingStatus; label: string }[]> = {
  pending: [
    { status: "confirmed", label: "Confirm" },
    { status: "cancelled", label: "Cancel" },
  ],
  confirmed: [
    { status: "completed", label: "Complete" },
    { status: "cancelled", label: "Cancel" },
  ],
  completed: [],
  cancelled: [],
};

export function StatusActions({ id, status, label }: { id: string; status: BookingStatus; label: string }) {
  const router = useRouter();
  const change = useMutation({
    mutationFn: (target: BookingStatus) =>
      requestJson(`/api/staff/bookings/${id}`, { method: "PATCH", body: { status: target } }),
    onSettled: () => router.refresh(),
  });

  if (next[status].length === 0) return <span className="text-sm text-muted">No further changes</span>;
  return (
    <div>
      <div className="flex gap-2">
        {next[status].map((action) => (
          <button
            key={action.status}
            type="button"
            disabled={change.isPending}
            onClick={() => change.mutate(action.status)}
            aria-label={`${action.label} ${label}`}
            className="btn-quiet px-3 text-sm"
          >
            {action.label}
          </button>
        ))}
      </div>
      {change.isError && (
        <p role="alert" className="mt-1 text-sm text-danger">
          {change.error.message}
        </p>
      )}
    </div>
  );
}

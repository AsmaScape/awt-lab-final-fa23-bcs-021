import type { BookingStatus } from "@/lib/types";

const styles: Record<BookingStatus, string> = {
  pending: "bg-marigold/25 text-ink",
  confirmed: "bg-ok-soft text-ok",
  completed: "bg-paper text-muted",
  cancelled: "bg-danger-soft text-danger",
};

export function StatusBadge({ status }: { status: BookingStatus }) {
  return <span className={`rounded-md px-2 py-1 text-sm font-semibold capitalize ${styles[status]}`}>{status}</span>;
}

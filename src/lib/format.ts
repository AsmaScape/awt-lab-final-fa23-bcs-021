// Fixed time zone, so the server and every browser render the same text.
const zone = { timeZone: "Asia/Karachi" } as const;

const part = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { ...zone, ...options }).format(new Date(iso));

export const formatDay = (iso: string) => part(iso, { day: "numeric" });
export const formatMonth = (iso: string) => part(iso, { month: "short" });
export const formatDate = (iso: string) =>
  part(iso, { weekday: "short", day: "numeric", month: "long", year: "numeric" });
export const formatTime = (iso: string) => part(iso, { hour: "2-digit", minute: "2-digit", hour12: false });

export function seatsLabel(available: number, capacity: number): string {
  return available > 0 ? `${available} of ${capacity} seats left` : "No seats left";
}

/** ISO time to the value of a datetime-local input, in Pakistan time, and back (UTC+5, no DST). */
export const toLocalInput = (iso: string) =>
  new Date(new Date(iso).getTime() + 5 * 3_600_000).toISOString().slice(0, 16);
export const fromLocalInput = (value: string) => new Date(`${value}:00+05:00`).toISOString();

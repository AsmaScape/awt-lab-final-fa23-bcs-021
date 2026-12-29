export type Role = "student" | "staff" | "admin";

export const CATEGORIES = ["Seminar", "Workshop", "Career", "Competition", "Social"] as const;
export type Category = (typeof CATEGORIES)[number];

/** Resource A: an event with a fixed number of seats. */
export type CampusEvent = {
  id: string;
  title: string;
  description: string;
  category: Category;
  venue: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  seatsAvailable: number;
};

export type BookingStatus = "pending" | "confirmed" | "completed" | "cancelled";

/** Booking B: a reservation of seats at an event. */
export type Booking = {
  id: string;
  resourceId: string;
  seats: number;
  status: BookingStatus;
  createdAt: string;
  eventTitle: string;
  eventStartsAt: string;
  eventEndsAt?: string;
  eventVenue?: string;
  studentName?: string;
  studentEmail?: string;
  ticketCode?: string;
  fromWaitlist?: boolean;
};

export type WaitlistEntry = {
  id: string;
  resourceId: string;
  seats: number;
  position: number;
  eventTitle: string;
  eventStartsAt: string;
};

export type Insights = {
  totals: { upcomingEvents: number; seatsReserved: number; seatsTotal: number; pendingBookings: number; waiting: number };
  events: { id: string; title: string; capacity: number; seatsReserved: number; waiting: number }[];
  daily: { day: string; bookings: number }[];
};

export type NewBooking = { resourceId: string; seats: number };
export type PageMeta = { page: number; limit: number; total: number; totalPages: number };
export type Paginated<T> = { data: T[]; meta: PageMeta };
export type ApiErrorBody = {
  error: { code: string; message: string; details?: unknown };
};

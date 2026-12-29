export type Role = "student" | "staff" | "admin";

/** Resource A: an event with a fixed number of seats. */
export type CampusEvent = {
  id: string;
  title: string;
  description: string;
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
  studentName?: string;
};

export type NewBooking = { resourceId: string; seats: number };
export type PageMeta = { page: number; limit: number; total: number; totalPages: number };
export type Paginated<T> = { data: T[]; meta: PageMeta };
export type ApiErrorBody = {
  error: { code: string; message: string; details?: unknown };
};

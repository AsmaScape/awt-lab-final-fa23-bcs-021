import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { requestJson } from "./client";
import type { Booking, CampusEvent, NewBooking, Paginated, WaitlistEntry } from "./types";

const bookingsKey = ["bookings", "mine"] as const;
const eventsKey = ["events"] as const;
const waitlistKey = ["waitlist", "mine"] as const;

/** Bookings added optimistically carry this prefix until the server confirms them. */
const TEMP_PREFIX = "optimistic-";
export const isOptimistic = (booking: Booking) => booking.id.startsWith(TEMP_PREFIX);

/** How often the dashboard asks for news (staff decisions, waitlist promotions). */
const POLL_MS = 15_000;

const list = async <T>(url: string) => (await requestJson<{ data: T[] }>(url)).data;

export const useMyBookings = () =>
  useQuery({ queryKey: bookingsKey, queryFn: () => list<Booking>("/api/bookings"), refetchInterval: POLL_MS });

export const useMyWaitlist = () =>
  useQuery({ queryKey: waitlistKey, queryFn: () => list<WaitlistEntry>("/api/waitlist"), refetchInterval: POLL_MS });

export const useEvents = () =>
  useQuery({
    queryKey: eventsKey,
    queryFn: async () => (await requestJson<Paginated<CampusEvent>>("/api/resources")).data,
  });

function useRefresh() {
  const queryClient = useQueryClient();
  return (...keys: QueryKey[]) => Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
}

export function useCreateBooking() {
  const queryClient = useQueryClient();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (input: NewBooking) =>
      requestJson<{ data: Booking }>("/api/bookings", { method: "POST", body: input }),

    // 1. Show the booking straight away.
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: bookingsKey });
      const previous = queryClient.getQueryData<Booking[]>(bookingsKey);
      const event = queryClient.getQueryData<CampusEvent[]>(eventsKey)?.find((e) => e.id === input.resourceId);
      const optimistic: Booking = {
        ...input,
        id: `${TEMP_PREFIX}${Date.now()}`,
        status: "pending",
        createdAt: new Date().toISOString(),
        eventTitle: event?.title ?? "Event",
        eventStartsAt: event?.startsAt ?? new Date().toISOString(),
      };
      queryClient.setQueryData<Booking[]>(bookingsKey, (old = []) => [optimistic, ...old]);
      return { previous };
    },

    // 2. If the API refuses it, put the list back exactly as it was.
    onError: (_error, _input, context) => {
      queryClient.setQueryData(bookingsKey, context?.previous);
    },

    // 3. Either way, sync with the server (real ids and seat counts).
    onSettled: () => refresh(bookingsKey, eventsKey),
  });
}

/** Bookings the student cancelled here, so useBookingNews() does not announce them as news. */
const cancelledHere = new Set<string>();

export function useCancelBooking() {
  const queryClient = useQueryClient();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => requestJson(`/api/bookings/${id}`, { method: "DELETE" }),
    onMutate: async (id) => {
      cancelledHere.add(id);
      await queryClient.cancelQueries({ queryKey: bookingsKey });
      const previous = queryClient.getQueryData<Booking[]>(bookingsKey);
      queryClient.setQueryData<Booking[]>(bookingsKey, (old = []) =>
        old.map((b) => (b.id === id ? { ...b, status: "cancelled" } : b)),
      );
      return { previous };
    },
    onSuccess: () => toast.success("Booking cancelled. Your seats are free for others."),
    onError: (error, id, context) => {
      cancelledHere.delete(id);
      queryClient.setQueryData(bookingsKey, context?.previous);
      toast.error(error.message);
    },
    onSettled: () => refresh(bookingsKey, eventsKey),
  });
}

export function useJoinWaitlist() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (input: NewBooking) =>
      requestJson<{ data: WaitlistEntry }>("/api/waitlist", { method: "POST", body: input }),
    onSuccess: ({ data }) => toast.success(`You are number ${data.position} on the waitlist for ${data.eventTitle}.`),
    onError: (error) => toast.error(error.message),
    onSettled: () => refresh(waitlistKey, eventsKey),
  });
}

export function useLeaveWaitlist() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => requestJson(`/api/waitlist/${id}`, { method: "DELETE" }),
    onSuccess: () => toast.success("You left the waitlist."),
    onError: (error) => toast.error(error.message),
    onSettled: () => refresh(waitlistKey),
  });
}

/** Compares each refresh with the one before it and tells the student what staff changed. */
export function useBookingNews(bookings: Booking[] | undefined) {
  const seen = useRef<Map<string, Booking["status"]> | null>(null);
  useEffect(() => {
    if (!bookings) return;
    const before = seen.current;
    const saved = bookings.filter((b) => !isOptimistic(b));
    seen.current = new Map(saved.map((b) => [b.id, b.status]));
    if (!before) return; // first load: nothing to compare with
    for (const b of saved) {
      const old = before.get(b.id);
      if (old === undefined) {
        if (b.fromWaitlist) toast.success(`Seats came free. You are now booked for ${b.eventTitle}.`);
      } else if (old !== b.status) {
        if (b.status === "confirmed") toast.success(`Your booking for ${b.eventTitle} is confirmed. Your ticket is ready.`);
        if (b.status === "cancelled" && !cancelledHere.has(b.id)) toast.warning(`Staff cancelled your booking for ${b.eventTitle}.`);
      }
    }
  }, [bookings]);
}

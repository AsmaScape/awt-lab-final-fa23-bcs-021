import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { requestJson } from "./client";
import type { Booking, CampusEvent, NewBooking, Paginated } from "./types";

const bookingsKey = ["bookings", "mine"] as const;
const eventsKey = ["events"] as const;

/** Bookings added optimistically carry this prefix until the server confirms them. */
const TEMP_PREFIX = "optimistic-";
export const isOptimistic = (booking: Booking) => booking.id.startsWith(TEMP_PREFIX);

export const useMyBookings = () =>
  useQuery({
    queryKey: bookingsKey,
    queryFn: async () => (await requestJson<{ data: Booking[] }>("/api/bookings")).data,
  });

export const useEvents = () =>
  useQuery({
    queryKey: eventsKey,
    queryFn: async () => (await requestJson<Paginated<CampusEvent>>("/api/resources")).data,
  });

export function useCreateBooking() {
  const queryClient = useQueryClient();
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
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: bookingsKey }),
        queryClient.invalidateQueries({ queryKey: eventsKey }),
      ]),
  });
}

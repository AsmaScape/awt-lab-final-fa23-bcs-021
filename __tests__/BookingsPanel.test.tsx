import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BookingsPanel } from "@/components/BookingsPanel";
import { event } from "./fixtures";

const reply = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body }) as Response;

describe("BookingsPanel", () => {
  it("adds the booking optimistically, then rolls back and shows the API message on 409", async () => {
    let answerPost!: (res: Response) => void;
    global.fetch = jest.fn((url, init) => {
      if (init?.method === "POST") return new Promise<Response>((resolve) => (answerPost = resolve));
      return Promise.resolve(reply(200, { data: url === "/api/resources" ? [event] : [] }));
    }) as jest.Mock;

    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })}>
        <BookingsPanel />
      </QueryClientProvider>,
    );
    await screen.findByText(/You have no bookings yet/);
    await userEvent.selectOptions(await screen.findByLabelText("Event"), event.id);
    await userEvent.click(screen.getByRole("button", { name: "Reserve seats" }));

    // In the list before the API has answered
    const list = await screen.findByRole("list", { name: "Your bookings" });
    expect(within(list).getByText(event.title)).toBeInTheDocument();
    expect(within(list).getByText("Saving…")).toBeInTheDocument();

    answerPost(reply(409, { error: { code: "NO_SEATS_LEFT", message: "No seats left", details: { seatsAvailable: 0 } } }));

    expect(await screen.findByRole("alert")).toHaveTextContent("No seats left");
    await waitFor(() => expect(screen.queryByRole("list", { name: "Your bookings" })).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Join the waitlist for 1 seat" })).toBeInTheDocument();
  });
});

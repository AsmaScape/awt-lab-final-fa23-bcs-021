import { render, screen } from "@testing-library/react";
import { ResourceCard } from "@/components/ResourceCard";
import { event } from "./fixtures";

describe("ResourceCard", () => {
  it("shows how many seats are left and links to the event", () => {
    render(<ResourceCard event={event} />);
    expect(screen.getByText("12 of 40 seats left")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: event.title })).toHaveAttribute("href", `/resources/${event.id}`);
  });

  it("says so when the event is full", () => {
    render(<ResourceCard event={{ ...event, seatsAvailable: 0 }} />);
    expect(screen.getByText("No seats left")).toBeInTheDocument();
  });
});

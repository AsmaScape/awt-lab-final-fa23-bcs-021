import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BookingForm } from "@/components/BookingForm";
import { event } from "./fixtures";

describe("BookingForm", () => {
  it("shows validation messages for empty input and does not submit", async () => {
    const onSubmit = jest.fn();
    render(<BookingForm events={[event]} onSubmit={onSubmit} />);

    await userEvent.clear(screen.getByLabelText("Seats"));
    await userEvent.click(screen.getByRole("button", { name: "Reserve seats" }));

    expect(screen.getByText("Choose an event.")).toBeInTheDocument();
    expect(screen.getByText("Enter a whole number from 1 to 10.")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits the chosen event and number of seats", async () => {
    const onSubmit = jest.fn();
    render(<BookingForm events={[event]} onSubmit={onSubmit} />);

    await userEvent.selectOptions(screen.getByLabelText("Event"), event.id);
    await userEvent.clear(screen.getByLabelText("Seats"));
    await userEvent.type(screen.getByLabelText("Seats"), "3");
    await userEvent.click(screen.getByRole("button", { name: "Reserve seats" }));

    expect(onSubmit).toHaveBeenCalledWith({ resourceId: event.id, seats: 3 });
  });
});

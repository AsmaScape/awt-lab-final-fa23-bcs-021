import { toIcs } from "@/lib/calendar";
import { csvRow } from "@/lib/csv";
import { fromLocalInput, toLocalInput } from "@/lib/format";
import { event } from "./fixtures";

it("csvRow quotes special characters and disarms spreadsheet formulas", () => {
  expect(csvRow(['Ali "AJ" Khan', "a,b", 3, "=HYPERLINK(1)"])).toBe(`"Ali ""AJ"" Khan","a,b",3,'=HYPERLINK(1)`);
});

it("toIcs writes UTC times, escapes text and folds long lines", () => {
  const ics = toIcs({ ...event, description: "x".repeat(200) }, "https://example.com/e");
  expect(ics).toContain("DTSTART:20270301T090000Z\r\n");
  expect(ics).toContain("LOCATION:Lab 4\\, CS Block\r\n");
  expect(ics.split("\r\n").every((line) => line.length <= 75)).toBe(true);
});

it("converts event times to Pakistan time and back", () => {
  expect(toLocalInput(event.startsAt)).toBe("2027-03-01T14:00");
  expect(fromLocalInput("2027-03-01T14:00")).toBe(event.startsAt);
});

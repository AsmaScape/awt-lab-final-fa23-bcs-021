import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, username: string, password = "pass1234") {
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(/\/(dashboard|staff)/);
}

async function logout(page: Page) {
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
}

// One story through every extra feature, on an event of its own that it deletes at the end.
test("sign up, waitlist, automatic booking, ticket, check-in and event management", async ({ page }) => {
  test.setTimeout(150_000);
  const id = Date.now().toString(36);
  const title = `E2E Event ${id}`;
  const events = () => page.getByRole("list", { name: "Events" }).getByRole("listitem").filter({ hasText: title });

  await test.step("staff create an event with one seat", async () => {
    await login(page, "staff1");
    await page.goto("/staff/events/new");
    await page.getByLabel("Title").fill(title);
    await page.getByLabel("Category").selectOption("Social");
    await page.getByLabel("Venue").fill("Test Hall");
    await page.getByLabel("Starts").fill("2030-05-01T10:00");
    await page.getByLabel("Ends").fill("2030-05-01T09:00");
    await page.getByLabel("Seats").fill("1");
    await page.getByRole("button", { name: "Create event" }).click();
    await expect(page.getByText("The event must end after it starts.")).toBeVisible();
    await page.getByLabel("Ends").fill("2030-05-01T12:00");
    await page.getByRole("button", { name: "Create event" }).click();
    await expect(events()).toContainText("1 of 1 seats left");
    await logout(page);
  });

  await test.step("student1 finds it with the filters and takes the seat", async () => {
    await login(page, "student1");
    await page.goto(`/resources?q=${id}&category=Social&available=1`);
    await page.getByRole("link", { name: title }).click();
    await page.getByRole("link", { name: "Reserve seats" }).click();
    await page.getByRole("button", { name: "Reserve seats" }).click();
    await expect(page.getByText(`Reserved 1 seat for ${title}`)).toBeVisible();
    await logout(page);
  });

  await test.step("a new student signs up and joins the waitlist", async () => {
    await page.goto("/register");
    await page.getByLabel("Full name").fill("E2E Student");
    await page.getByLabel("Username").fill(`e2e-${id}`);
    await page.getByLabel("Email").fill(`e2e-${id}@example.com`);
    await page.getByLabel("Password").fill("a-long-password");
    await page.getByRole("button", { name: "Create account" }).click();
    await page.waitForURL(/\/dashboard/);
    const select = page.getByLabel("Event", { exact: true });
    await select.selectOption(await select.locator("option", { hasText: title }).getAttribute("value"));
    await page.getByRole("button", { name: "Reserve seats" }).click();
    await page.getByRole("button", { name: "Join the waitlist for 1 seat" }).click();
    await expect(page.getByRole("list", { name: "Your waitlist" })).toContainText("Number 1 in line");
    await logout(page);
  });

  await test.step("student1 cancels, which books the waiting student", async () => {
    await login(page, "student1");
    await page.getByRole("button", { name: `Cancel booking for ${title}` }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Cancel booking" }).click();
    await expect(page.getByText("Booking cancelled.")).toBeVisible();
    await logout(page);
  });

  await test.step("staff confirm it, the student opens the ticket, and it works only once", async () => {
    await login(page, "staff1");
    await page.goto(`/staff?q=${id}&status=pending`);
    await expect(page.getByRole("row").filter({ hasText: title })).toContainText("E2E Student");
    await page.getByRole("button", { name: /^Confirm/ }).click();
    await expect(page.getByText("0 bookings")).toBeVisible();
    await logout(page);

    await login(page, `e2e-${id}`, "a-long-password");
    await page.getByRole("link", { name: "View ticket" }).click();
    await expect(page.getByRole("img", { name: "QR code for check-in" })).toBeVisible();
    const code = await page.getByText(/^[0-9A-F]{10}$/).innerText();
    expect((await page.request.post("/api/staff/check-in", { data: { code } })).status()).toBe(403);
    await page.goto("/dashboard");
    await logout(page);

    await login(page, "staff1");
    await page.goto(`/staff/check-in?code=${code}`);
    await page.getByRole("button", { name: "Admit" }).click();
    await expect(page.getByText("Admit 1 person")).toBeVisible();
    await page.getByLabel("Ticket code").fill(code);
    await page.getByRole("button", { name: "Admit" }).click();
    await expect(page.getByText("This ticket has already been used.")).toBeVisible();
  });

  await test.step("staff see insights, export CSV and delete the event", async () => {
    await page.goto("/staff/insights");
    await expect(page.getByText("New bookings per day, last 14 days")).toBeVisible();
    const csv = await (await page.request.get(`/api/staff/bookings/export?q=${id}`)).text();
    expect(csv).toContain("E2E Student");
    await page.goto("/staff/events");
    await events().getByRole("button", { name: /^Delete/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete event" }).click();
    await expect(events()).toHaveCount(0);
  });
});

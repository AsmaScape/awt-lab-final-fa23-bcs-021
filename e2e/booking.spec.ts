import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, username: string) {
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill("pass1234");
  await page.getByRole("button", { name: "Log in" }).click();
}

async function chooseEvent(page: Page, title: string) {
  const select = page.getByLabel("Event", { exact: true });
  const value = await select.locator("option", { hasText: title }).getAttribute("value");
  await select.selectOption(value);
}

test("student1 logs in, creates a booking and sees it in the list", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/); // protected by the middleware
  await login(page, "student1");
  await expect(page.getByRole("heading", { name: "My bookings" })).toBeVisible();

  const mine = page.getByRole("list", { name: "Your bookings" }).getByRole("listitem").filter({ hasText: "Mobile App Showcase" });
  await expect(page.getByLabel("Event", { exact: true })).toBeVisible();
  await expect(page.getByText("Loading your bookings…")).toHaveCount(0);
  const before = await mine.count();

  await chooseEvent(page, "Mobile App Showcase");
  await page.getByLabel("Seats", { exact: true }).fill("1");
  const saved = page.waitForResponse((r) => r.url().endsWith("/api/bookings") && r.request().method() === "POST");
  await page.getByRole("button", { name: "Reserve seats" }).click();
  expect((await saved).status()).toBe(201);
  await expect(mine).toHaveCount(before + 1);

  await expect(page.getByText(/Reserved 1 seat for Mobile App Showcase/)).toBeVisible();

  // Still there after a reload, so it was really stored and is not only the optimistic entry
  await page.reload();
  await expect(mine).toHaveCount(before + 1);
  await expect(mine.first()).toContainText("pending");
});

test("a full event shows the API's 409 message and the booking is rolled back", async ({ page }) => {
  await page.goto("/login");
  await login(page, "student1");
  await chooseEvent(page, "Final Year Project Clinic");
  await page.getByRole("button", { name: "Reserve seats" }).click();
  await expect(page.getByRole("form").getByRole("alert")).toContainText("No seats left");
  await expect(page.getByRole("list", { name: "Your bookings" }).getByText("Final Year Project Clinic")).toHaveCount(0);
});

test("/staff is closed to students and open to staff", async ({ page }) => {
  await page.goto("/login");
  await login(page, "student1");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/staff");
  await expect(page).toHaveURL(/\/dashboard\?denied=staff/);
  expect((await page.request.get("/api/staff/bookings")).status()).toBe(403);

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
  expect((await page.request.get("/api/staff/bookings")).status()).toBe(401);
  await page.getByRole("link", { name: "Staff login" }).first().click();
  await expect(page.getByRole("button", { name: "Log in as staff" })).toBeVisible();
  await login(page, "staff1");
  await expect(page.getByRole("heading", { name: "Manage bookings" })).toBeVisible();

  // Staff move the newest pending booking (made by the first test) forward
  const row = page.getByRole("row").filter({ hasText: "Mobile App Showcase" }).filter({ hasText: "pending" }).first();
  const pending = page.getByRole("row").filter({ hasText: "pending" });
  const before = await pending.count();
  await row.getByRole("button", { name: /^Confirm/ }).click();
  await expect(pending).toHaveCount(before - 1);
});

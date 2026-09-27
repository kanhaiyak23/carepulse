import { expect, test } from "@playwright/test";

test.describe("patient sign-in", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("shows the sign-in form", async ({ page }) => {
    await expect(page.getByRole("heading", { name: /Hi there/ })).toBeVisible();
    await expect(page.getByPlaceholder("John Doe")).toBeVisible();
    await expect(page.getByRole("button", { name: "Get Started" })).toBeEnabled();
  });

  test("validates every field before submitting", async ({ page }) => {
    await page.getByRole("button", { name: "Get Started" }).click();
    await expect(page.getByText("Name must be at least 2 characters")).toBeVisible();
    await expect(page.getByText("Invalid email address")).toBeVisible();
    await expect(page.getByText("Invalid phone number")).toBeVisible();
    await expect(page).toHaveURL("/");
  });

  test("rejects a malformed email", async ({ page }) => {
    await page.getByPlaceholder("John Doe").fill("Jane Doe");
    await page.getByPlaceholder("JohnDoe@gmail.com").fill("jane@");
    await page.getByRole("button", { name: "Get Started" }).click();
    await expect(page.getByText("Invalid email address")).toBeVisible();
  });

  test("shows an error and re-enables the button when the server fails", async ({ page }) => {
    // Fail the sign-in server action so no real user is created.
    await page.route("**/*", (route) =>
      route.request().method() === "POST" && route.request().headers()["next-action"]
        ? route.fulfill({ status: 500, body: "" })
        : route.continue()
    );
    await page.getByPlaceholder("John Doe").fill("Offline Patient");
    await page.getByPlaceholder("JohnDoe@gmail.com").fill("offline@carepulse.test");
    await page.getByPlaceholder("(555) 123-4567").fill("+15555550199");
    await page.getByRole("button", { name: "Get Started" }).click();

    await expect(page.locator("form [role=alert]")).toHaveText("Something went wrong. Please try again.");
    await expect(page.getByRole("button", { name: "Get Started" })).toBeEnabled();
    await expect(page).toHaveURL("/");
  });
});

test.describe("patient routes", () => {
  test("an unknown user is sent back to sign-in instead of crashing", async ({ page }) => {
    const res = await page.goto("/patients/does-not-exist/new-appointment");
    expect(res?.status()).toBeLessThan(500);
    await expect(page).toHaveURL("/");
  });

  test("the success page without an appointment id doesn't crash", async ({ page }) => {
    const res = await page.goto("/patients/does-not-exist/new-appointment/success");
    expect(res?.status()).toBeLessThan(500);
    await expect(page).toHaveURL("/");
  });

  test("the fake /z login page is gone", async ({ page }) => {
    const res = await page.goto("/z");
    expect(res?.status()).toBe(404);
  });
});

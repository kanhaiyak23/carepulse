import { expect, test, type Page } from "@playwright/test";

const PASSKEY = process.env.ADMIN_PASSKEY!;
const WRONG = PASSKEY === "000000" ? "111111" : "000000";

// Each test gets its own client IP so the passkey lockout in one test can't affect another.
let ipCounter = 0;
test.use({
  extraHTTPHeaders: async ({}, use, testInfo) => {
    await use({ "x-forwarded-for": `10.${testInfo.workerIndex % 250}.${testInfo.repeatEachIndex % 250}.${++ipCounter % 250}-${testInfo.testId}` });
  },
});

async function enterPasskey(page: Page, passkey: string) {
  await page.getByRole("textbox").first().click();
  await page.keyboard.type(passkey);
  // Wait for the server action round-trip so the next attempt doesn't race the form reset.
  await Promise.all([
    page.waitForResponse((res) => res.request().method() === "POST" && res.request().headers()["next-action"] !== undefined),
    page.getByRole("button", { name: "Enter Admin PassKey" }).click(),
  ]);
}

test.beforeAll(() => {
  expect(PASSKEY, "ADMIN_PASSKEY must be set in .env.local").toBeTruthy();
});

test("/admin redirects to the passkey prompt without a session", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL("/?admin=true");
  await expect(page.getByText("Admin Access Verification")).toBeVisible();
});

test("a forged session cookie is rejected", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "admin_session", value: "9999999999.forged", url: baseURL! }]);
  await page.goto("/admin");
  await expect(page).toHaveURL("/?admin=true");
});

test("a wrong passkey is rejected and no session is issued", async ({ page, context }) => {
  await page.goto("/?admin=true");
  await enterPasskey(page, WRONG);
  await expect(page.getByText("Invalid Passkey. Please try again.")).toBeVisible();
  expect((await context.cookies()).find((c) => c.name === "admin_session")).toBeUndefined();
  await page.goto("/admin");
  await expect(page).toHaveURL("/?admin=true");
});

test("the right passkey issues an httpOnly session and opens the dashboard", async ({ page, context }) => {
  await page.goto("/?admin=true");
  await enterPasskey(page, PASSKEY);
  await expect(page).toHaveURL("/admin");

  const cookie = (await context.cookies()).find((c) => c.name === "admin_session");
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.sameSite).toBe("Lax");
  expect(await page.evaluate(() => document.cookie)).not.toContain("admin_session");

  // The dashboard renders, or a friendly error if the database is unreachable.
  await expect(
    page.getByText("Admin Dashboard").or(page.getByText("Couldn't load appointments"))
  ).toBeVisible();

  // Revisiting the admin link skips the prompt.
  await page.goto("/?admin=true");
  await expect(page).toHaveURL("/admin");
});

test("locks out after 5 wrong passkeys", async ({ page }) => {
  test.slow(); // six server round-trips
  await page.goto("/?admin=true");
  for (let i = 0; i < 5; i++) {
    await enterPasskey(page, WRONG);
    await expect(page.getByText("Invalid Passkey. Please try again.")).toBeVisible();
  }
  await enterPasskey(page, PASSKEY);
  await expect(page.getByText("Too many attempts. Please try again later.")).toBeVisible();
  await expect(page).toHaveURL("/?admin=true");
});

test("the passkey is not shipped to the browser", async ({ page, request }) => {
  const scripts: string[] = [];
  page.on("response", (res) => {
    if (res.url().endsWith(".js")) scripts.push(res.url());
  });
  await page.goto("/?admin=true");
  await page.waitForLoadState("networkidle");
  expect(scripts.length).toBeGreaterThan(0);

  for (const url of scripts) {
    const body = await (await request.get(url)).text();
    expect(body, url).not.toContain(`"${PASSKEY}"`);
    expect(body, url).not.toContain("ADMIN_PASSKEY");
  }
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("accessKey");
});

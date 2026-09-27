import path from "path";
import { expect, test, type Page } from "@playwright/test";
import { E2E_PATIENT, findE2EPatient, removeE2EPatient } from "./appwrite-cleanup";

// Runs against the real Appwrite project: signs up, registers, books, and checks the admin dashboard.
test.describe.configure({ mode: "serial" });

test.beforeAll(removeE2EPatient);
test.afterAll(removeE2EPatient);

async function signIn(page: Page) {
  await page.goto("/");
  await page.getByPlaceholder("John Doe").fill(E2E_PATIENT.name);
  await page.getByPlaceholder("JohnDoe@gmail.com").fill(E2E_PATIENT.email);
  await page.getByPlaceholder("(555) 123-4567").fill(E2E_PATIENT.phone);
  await page.getByRole("button", { name: "Get Started" }).click();
}

async function pickOption(page: Page, trigger: string, option: string) {
  await page.getByRole("combobox").filter({ hasText: trigger }).click();
  await page.getByRole("option", { name: option }).click();
}

test("a new patient signs up, registers with an ID document and books an appointment", async ({ page }) => {
  test.setTimeout(90_000);

  await signIn(page);
  await page.waitForURL(/\/patients\/[^/]+\/register$/, { timeout: 30_000 });

  // Details from sign-in are carried over.
  await expect(page.getByPlaceholder("johndoe@gmail.com")).toHaveValue(E2E_PATIENT.email);

  await page.getByLabel("Female").check();
  await page.getByPlaceholder("14 street, New york, NY - 5101").fill("221B Baker Street, London");
  await page.getByPlaceholder(" Software Engineer").fill("Tester");
  await page.getByPlaceholder("Guardian's name").fill("E2E Guardian");
  await page.getByPlaceholder("(555) 123-4567").nth(1).fill("+15555550124");
  await pickOption(page, "Select a physician", "John Green");
  await page.getByPlaceholder("BlueCross BlueShield").fill("E2E Insurance");
  await page.getByPlaceholder("ABC123456789").fill("E2E-0001");
  await page.locator("input[type=file]").setInputFiles(path.join(__dirname, "fixtures/id-card.png"));
  await page.locator("#treatmentConsent").click();
  await page.locator("#disclosureConsent").click();
  await page.locator("#privacyConsent").click();
  await page.getByRole("button", { name: "Submit and Continue" }).click();

  await page.waitForURL(/\/new-appointment$/, { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: /New Appointment/ })).toBeVisible();

  await pickOption(page, "Select a doctor", "Leila Cameron");
  await page.getByPlaceholder("Enter reason for appointment").fill("E2E annual checkup");
  await page.getByRole("button", { name: "Request Appointment" }).click();

  await page.waitForURL(/\/success\?appointmentId=/, { timeout: 30_000 });
  await expect(page.getByText("appointment request")).toBeVisible();
  await expect(page.getByText("Dr. Leila Cameron")).toBeVisible();

  // Verify what actually landed in the database.
  const saved = await findE2EPatient();
  expect(saved?.patient).toMatchObject({ name: E2E_PATIENT.name, gender: "Female", primaryPhysician: "John Green" });
  expect(saved?.patient.identificationDocumentId).toBeTruthy();
  expect(saved?.patient.identificationDocumentUrl).toContain(saved?.patient.identificationDocumentId);
  expect(saved?.appointments).toHaveLength(1);
  expect(saved?.appointments[0]).toMatchObject({ status: "pending", primaryPhysician: "Leila Cameron" });
});

test("a returning patient signs back in by email and goes straight to booking", async ({ page }) => {
  await signIn(page);
  await page.waitForURL(/\/new-appointment$/, { timeout: 30_000 });
  expect((await findE2EPatient())?.user).toBeTruthy();
});

test("the admin dashboard lists the new appointment with live counts", async ({ page }) => {
  await page.goto("/?admin=true");
  await page.getByRole("textbox").first().click();
  await page.keyboard.type(process.env.ADMIN_PASSKEY!);
  await page.getByRole("button", { name: "Enter Admin PassKey" }).click();

  await page.waitForURL("/admin");
  await expect(page.getByText("Admin Dashboard")).toBeVisible();
  await expect(page.getByText("Pending appointment")).toBeVisible();
  await expect(page.getByRole("cell", { name: E2E_PATIENT.name }).first()).toBeVisible();
});

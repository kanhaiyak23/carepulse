import { describe, expect, it } from "vitest";
import {
  CancelAppointmentSchema,
  CreateAppointmentSchema,
  PatientFormValidation,
  ScheduleAppointmentSchema,
  UserFormValidation,
  getAppointmentSchema,
} from "@/lib/validation";

const validUser = { name: "Jane Doe", email: "jane@example.com", phone: "+919876543210" };

describe("UserFormValidation (patient sign-in)", () => {
  it("accepts a valid name, email and E.164 phone", () => {
    expect(UserFormValidation.safeParse(validUser).success).toBe(true);
  });

  it.each([
    ["name too short", { name: "J" }],
    ["name too long", { name: "x".repeat(51) }],
    ["invalid email", { email: "not-an-email" }],
    ["phone without country code", { phone: "9876543210" }],
    ["phone too short", { phone: "+12345" }],
    ["phone with letters", { phone: "+91abc4567890" }],
  ])("rejects %s", (_, override) => {
    expect(UserFormValidation.safeParse({ ...validUser, ...override }).success).toBe(false);
  });
});

const validPatient = {
  ...validUser,
  birthDate: "1995-04-12",
  gender: "Female",
  address: "14 Street, New York",
  occupation: "Engineer",
  emergencyContactName: "John Doe",
  emergencyContactNumber: "+919800011122",
  primaryPhysician: "John Green",
  insuranceProvider: "BlueCross",
  insurancePolicyNumber: "ABC123",
  treatmentConsent: true,
  disclosureConsent: true,
  privacyConsent: true,
};

describe("PatientFormValidation (registration)", () => {
  it("accepts a complete registration", () => {
    expect(PatientFormValidation.safeParse(validPatient).success).toBe(true);
  });

  it.each(["treatmentConsent", "disclosureConsent", "privacyConsent"])(
    "requires %s",
    (field) => {
      const result = PatientFormValidation.safeParse({ ...validPatient, [field]: false });
      expect(result.success).toBe(false);
    }
  );

  it("rejects an unknown gender", () => {
    expect(PatientFormValidation.safeParse({ ...validPatient, gender: "X" }).success).toBe(false);
  });

  it("rejects an invalid emergency contact number", () => {
    const result = PatientFormValidation.safeParse({ ...validPatient, emergencyContactNumber: "123" });
    expect(result.success).toBe(false);
  });
});

describe("appointment schemas", () => {
  const base = { primaryPhysician: "John Green", schedule: new Date() };

  it("picks the schema by action type", () => {
    expect(getAppointmentSchema("create")).toBe(CreateAppointmentSchema);
    expect(getAppointmentSchema("cancel")).toBe(CancelAppointmentSchema);
    expect(getAppointmentSchema("schedule")).toBe(ScheduleAppointmentSchema);
  });

  it("requires a reason to create", () => {
    expect(CreateAppointmentSchema.safeParse(base).success).toBe(false);
    expect(CreateAppointmentSchema.safeParse({ ...base, reason: "Checkup" }).success).toBe(true);
  });

  it("requires a cancellation reason to cancel", () => {
    expect(CancelAppointmentSchema.safeParse(base).success).toBe(false);
    expect(CancelAppointmentSchema.safeParse({ ...base, cancellationReason: "Travelling" }).success).toBe(true);
  });

  it("requires a doctor to schedule", () => {
    expect(ScheduleAppointmentSchema.safeParse({ ...base, primaryPhysician: "" }).success).toBe(false);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const database = { listDocuments: vi.fn(), updateDocument: vi.fn(), createDocument: vi.fn(), getDocument: vi.fn() };
const messaging = { createSms: vi.fn() };
const revalidatePath = vi.fn();
const revalidateTag = vi.fn();
let isAdmin = true;

vi.mock("@/lib/appwrite.config", () => ({
  database,
  messaging,
  DATABASE_ID: "db",
  APPOINTMENT_COLLECTION_ID: "appointments",
}));
vi.mock("next/cache", () => ({
  revalidatePath,
  revalidateTag,
  unstable_cache: (fn: () => unknown) => fn,
}));
vi.mock("@/lib/actions/admin.actions", () => ({
  assertAdmin: async () => {
    if (!isAdmin) throw new Error("Unauthorized");
  },
}));

const actions = await import("@/lib/actions/appointment.actions");
const { createAppointment, getRecentAppointmentList, updateAppointment } = actions;

beforeEach(() => {
  vi.clearAllMocks();
  isAdmin = true;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("getRecentAppointmentList", () => {
  it("counts appointments by status", async () => {
    database.listDocuments.mockResolvedValue({
      total: 5,
      documents: [
        { status: "scheduled" },
        { status: "scheduled" },
        { status: "pending" },
        { status: "cancelled" },
        { status: "unknown" },
      ],
    });
    expect(await getRecentAppointmentList()).toMatchObject({
      totalCount: 5,
      scheduledCount: 2,
      pendingCount: 1,
      cancelledCount: 1,
    });
  });

  it("is admin-only", async () => {
    isAdmin = false;
    await expect(getRecentAppointmentList()).rejects.toThrow("Unauthorized");
    expect(database.listDocuments).not.toHaveBeenCalled();
  });
});

describe("updateAppointment", () => {
  const params = {
    appointmentId: "a1",
    userId: "u1",
    type: "schedule",
    appointment: { primaryPhysician: "John Green", schedule: new Date("2026-10-01T10:00:00Z"), status: "scheduled" } as any,
  };

  it("updates, texts the patient and refreshes the dashboard", async () => {
    database.updateDocument.mockResolvedValue({ $id: "a1", status: "scheduled" });
    expect(await updateAppointment(params)).toMatchObject({ $id: "a1" });
    expect(messaging.createSms).toHaveBeenCalledWith(expect.any(String), expect.stringContaining("John Green"), [], ["u1"]);
    expect(revalidatePath).toHaveBeenCalledWith("/admin");
    expect(revalidateTag).toHaveBeenCalledWith("appointments");
  });

  it("includes the cancellation reason in the SMS", async () => {
    database.updateDocument.mockResolvedValue({ $id: "a1" });
    await updateAppointment({ ...params, type: "cancel", appointment: { ...params.appointment, cancellationreason: "Doctor unavailable" } });
    expect(messaging.createSms.mock.calls[0][1]).toContain("Doctor unavailable");
  });

  it("rejects non-admin callers before touching the database", async () => {
    isAdmin = false;
    await expect(updateAppointment(params)).rejects.toThrow("Unauthorized");
    expect(database.updateDocument).not.toHaveBeenCalled();
    expect(messaging.createSms).not.toHaveBeenCalled();
  });
});

describe("createAppointment", () => {
  it("creates a pending appointment and refreshes the dashboard", async () => {
    database.createDocument.mockResolvedValue({ $id: "a2", status: "pending" });
    const result = await createAppointment({
      userId: "u1", patient: "p1", primaryPhysician: "John Green", reason: "Checkup",
      schedule: new Date(), status: "pending", note: undefined,
    });
    expect(result).toMatchObject({ $id: "a2" });
    expect(revalidatePath).toHaveBeenCalledWith("/admin");
    expect(revalidateTag).toHaveBeenCalledWith("appointments");
  });
});

describe("public server actions", () => {
  it("does not expose SMS sending as a callable action", () => {
    expect(Object.keys(actions)).not.toContain("sendSMSNotification");
  });
});

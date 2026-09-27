import { beforeEach, describe, expect, it, vi } from "vitest";

const users = { create: vi.fn(), list: vi.fn(), get: vi.fn() };
const database = { listDocuments: vi.fn(), createDocument: vi.fn() };
const storage = { createFile: vi.fn() };

vi.mock("@/lib/appwrite.config", () => ({
  users,
  database,
  storage,
  DATABASE_ID: "db",
  PATIENT_COLLECTION_ID: "patients",
  BUCKET_ID: "bucket",
  PROJECT_ID: "project",
  ENDPOINT: "https://appwrite.test/v1",
}));

const { createUser, getUser, getPatient, registerPatient } = await import("@/lib/actions/patient.actions");

const input = { name: "Jane Doe", email: "jane@example.com", phone: "+919876543210" };
const conflict = Object.assign(new Error("exists"), { code: 409 });

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("createUser (patient sign-in)", () => {
  const none = { users: [] };

  it("signs a returning patient in with a single lookup", async () => {
    users.list.mockResolvedValueOnce({ users: [{ $id: "existing", email: input.email, phone: input.phone }] });
    expect(await createUser(input)).toEqual({ $id: "existing" });
    expect(users.list).toHaveBeenCalledTimes(1);
    expect(users.create).not.toHaveBeenCalled();
  });

  it("creates a new user", async () => {
    users.list.mockResolvedValueOnce(none);
    users.create.mockResolvedValue({ $id: "u1", ...input });
    expect(await createUser(input)).toEqual({ $id: "u1" });
    expect(users.create).toHaveBeenCalledWith(expect.any(String), input.email, input.phone, undefined, input.name);
  });

  it("returns only the id, never the full user record", async () => {
    users.list.mockResolvedValueOnce({ users: [{ $id: "u1", phone: input.phone, hashOptions: {}, labels: [] }] });
    expect(Object.keys((await createUser(input))!)).toEqual(["$id"]);
  });

  it("falls back to phone when the email changed but the phone is registered", async () => {
    users.list.mockResolvedValueOnce(none).mockResolvedValueOnce(none).mockResolvedValueOnce({ users: [{ $id: "by-phone" }] });
    users.create.mockRejectedValue(conflict);
    expect(await createUser(input)).toEqual({ $id: "by-phone" });
  });

  it("handles a concurrent sign-up that created the same email first", async () => {
    users.list.mockResolvedValueOnce(none).mockResolvedValueOnce({ users: [{ $id: "racer" }] });
    users.create.mockRejectedValue(conflict);
    expect(await createUser(input)).toEqual({ $id: "racer" });
  });

  it("returns null when the conflicting account can't be found", async () => {
    users.list.mockResolvedValue(none);
    users.create.mockRejectedValue(conflict);
    expect(await createUser(input)).toBeNull();
  });

  it("rethrows backend failures so the form can show an error", async () => {
    users.list.mockResolvedValueOnce(none);
    users.create.mockRejectedValue(Object.assign(new Error("paused"), { code: 403 }));
    await expect(createUser(input)).rejects.toThrow("paused");
  });
});

describe("getUser / getPatient", () => {
  it("returns undefined for an unknown user", async () => {
    users.get.mockRejectedValue(new Error("not found"));
    expect(await getUser("nope")).toBeUndefined();
  });

  it("returns null when the user hasn't registered as a patient", async () => {
    database.listDocuments.mockResolvedValue({ documents: [] });
    expect(await getPatient("u1")).toBeNull();
  });

  it("returns the patient record", async () => {
    database.listDocuments.mockResolvedValue({ documents: [{ $id: "p1", userId: "u1" }] });
    expect(await getPatient("u1")).toEqual({ $id: "p1", userId: "u1" });
  });
});

describe("registerPatient", () => {
  const patient = { ...input, userId: "u1" } as any;

  it("uploads the ID document under its original file name", async () => {
    const formData = new FormData();
    formData.append("blobFile", new Blob(["id"], { type: "image/png" }));
    formData.append("fileName", "passport.png");
    storage.createFile.mockResolvedValue({ $id: "file1" });
    database.createDocument.mockResolvedValue({ $id: "p1" });

    await registerPatient({ ...patient, identificationDocument: formData });

    const uploaded = storage.createFile.mock.calls[0][2];
    expect(uploaded.name).toBe("passport.png");
    expect(database.createDocument.mock.calls[0][3]).toMatchObject({
      identificationDocumentId: "file1",
      identificationDocumentUrl: "https://appwrite.test/v1/storage/buckets/bucket/files/file1/view?project=project",
    });
  });

  it("stores no document URL when no file was uploaded", async () => {
    database.createDocument.mockResolvedValue({ $id: "p1" });
    await registerPatient({ ...patient, identificationDocument: undefined });
    expect(storage.createFile).not.toHaveBeenCalled();
    expect(database.createDocument.mock.calls[0][3]).toMatchObject({
      identificationDocumentId: null,
      identificationDocumentUrl: null,
    });
  });

  it("returns undefined when saving fails", async () => {
    database.createDocument.mockRejectedValue(new Error("down"));
    expect(await registerPatient({ ...patient, identificationDocument: undefined })).toBeUndefined();
  });
});

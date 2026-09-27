import * as sdk from "node-appwrite";

export const E2E_PATIENT = {
  name: "E2E Patient",
  email: "e2e.patient@carepulse.test",
  // 555-01xx numbers are reserved for fiction, so this can never reach a real phone.
  phone: "+15555550123",
};

function client() {
  const c = new sdk.Client()
    .setEndpoint(process.env.NEXT_PUBLIC_ENDPOINT!)
    .setProject(process.env.PROJECT_ID!)
    .setKey(process.env.API_KEY!);
  return {
    users: new sdk.Users(c),
    database: new sdk.Databases(c),
    storage: new sdk.Storage(c),
  };
}

// Removes the E2E user and everything created for them, so each run starts from a new patient.
export async function removeE2EPatient() {
  const { users, database, storage } = client();
  const db = process.env.DATABASE_ID!;
  const found = await users.list([sdk.Query.equal("email", [E2E_PATIENT.email])]);

  for (const user of found.users) {
    const appointments = await database.listDocuments(db, process.env.APPOINTMENT_COLLECTION_ID!, [
      sdk.Query.equal("userId", user.$id),
    ]);
    for (const a of appointments.documents) {
      await database.deleteDocument(db, process.env.APPOINTMENT_COLLECTION_ID!, a.$id);
    }

    const patients = await database.listDocuments(db, process.env.PATIENT_COLLECTION_ID!, [
      sdk.Query.equal("userId", user.$id),
    ]);
    for (const p of patients.documents) {
      if (p.identificationDocumentId) {
        await storage.deleteFile(process.env.NEXT_PUBLIC_BUCKET_ID!, p.identificationDocumentId).catch(() => {});
      }
      await database.deleteDocument(db, process.env.PATIENT_COLLECTION_ID!, p.$id);
    }

    await users.delete(user.$id);
  }
}

export async function findE2EPatient() {
  const { users, database } = client();
  const [user] = (await users.list([sdk.Query.equal("email", [E2E_PATIENT.email])])).users;
  if (!user) return null;
  const [patient] = (
    await database.listDocuments(process.env.DATABASE_ID!, process.env.PATIENT_COLLECTION_ID!, [
      sdk.Query.equal("userId", user.$id),
    ])
  ).documents;
  const appointments = (
    await database.listDocuments(process.env.DATABASE_ID!, process.env.APPOINTMENT_COLLECTION_ID!, [
      sdk.Query.equal("userId", user.$id),
    ])
  ).documents;
  return { user, patient, appointments };
}

'use server'
import {  ID, Query } from "node-appwrite"
import { BUCKET_ID, DATABASE_ID, PATIENT_COLLECTION_ID, PROJECT_ID, database, users, ENDPOINT } from "../appwrite.config"
import { parseStringify } from "../utils"
import { InputFile } from "node-appwrite/file"
import { storage } from "../appwrite.config"
export const createUser = async (user: CreateUserParams) => {
    try {
        const newuser = await users.create(ID.unique(), user.email, user.phone, undefined, user.name);
        return parseStringify(newuser);
    } catch (error: any) {
        if (error?.code !== 409) {
            console.error("Error creating user:", error);
            throw error;
        }
        // Returning patient: the email or phone is already registered, so look up the existing account.
        const byEmail = await users.list([Query.equal('email', [user.email])]);
        if (byEmail.users.length > 0) return parseStringify(byEmail.users[0]);

        const byPhone = await users.list([Query.equal('phone', [user.phone])]);
        if (byPhone.users.length > 0) return parseStringify(byPhone.users[0]);

        console.warn("User already exists but could not be found by email or phone");
        return null;
    }
};


export const getUser = async (userId: string) => {
    try {
        const user = await users.get(userId)
        return parseStringify(user)
    } catch (error: any) {
        console.error("Error getting user:", error);

    }
}
export const getPatient = async (userId: string) => {
    try {
        const patient = await database.listDocuments(DATABASE_ID!,PATIENT_COLLECTION_ID!,
            [Query.equal('userId',userId)])
            if (patient.documents.length === 0) {
            console.warn(`No patient found for userId: ${userId}`);
            return null; // Return null if no data is found
        }
        return parseStringify(patient.documents[0])    
        
    } catch (error: any) {
        console.error("Error getting user:", error);
    }
}

export const registerPatient = async ({ identificationDocument, ...patient }: RegisterUserParams) => {
    try {

        let file;
        if (identificationDocument) {
            const inputFile = InputFile.fromBuffer(
                identificationDocument?.get('blobFile') as Blob,
                identificationDocument?.get('fileName') as string,
            )
            file = await storage.createFile(BUCKET_ID!, ID.unique(), inputFile);
            }
            const newPatient = await database.createDocument(DATABASE_ID!, PATIENT_COLLECTION_ID!, ID.unique(), {
                identificationDocumentId: file?.$id || null,
                identificationDocumentUrl: file
                    ? `${ENDPOINT}/storage/buckets/${BUCKET_ID}/files/${file.$id}/view?project=${PROJECT_ID}`
                    : null,
                ...patient
            })
            return parseStringify(newPatient)
        
    }
    catch (err) {
        console.error("Error registering patient:", err);
    }

}
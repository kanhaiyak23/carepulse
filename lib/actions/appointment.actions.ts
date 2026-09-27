'use server'
import { DATABASE_ID, APPOINTMENT_COLLECTION_ID, database, messaging } from "../appwrite.config";
import { ID, Query } from "node-appwrite";
import { formatDateTime } from "../utils";
import { parseStringify } from "../utils";
import { Appointment } from "@/types/appwrite.types";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { assertAdmin } from "./admin.actions";

const APPOINTMENTS_TAG = 'appointments'
export const createAppointment = async (appointment: CreateAppointmentParams) => {
    try {
        const newAppointment = await database.createDocument(DATABASE_ID!, APPOINTMENT_COLLECTION_ID!, ID.unique(), appointment)
        revalidateTag(APPOINTMENTS_TAG)
        revalidatePath('/admin')
        return parseStringify(newAppointment)
    }
    catch (err) {
        console.error("Error creating appointment:", err);
        throw err;
    }
}

export const getAppointment = async (appointmentId: string) => {
    try {
        const appointment = await database.getDocument(DATABASE_ID!, APPOINTMENT_COLLECTION_ID!, appointmentId)
        return parseStringify(appointment)
    } catch (err) {
        console.error("Error getting appointment:", err);
        throw err;
    }
}

// Cached until an appointment is created or updated (revalidateTag below), and at most 60s old
// so changes made directly in the Appwrite console still show up.
const getCachedAppointmentList = unstable_cache(async () => {
    const appointments = await database.listDocuments(DATABASE_ID!, APPOINTMENT_COLLECTION_ID!, [Query.orderDesc('$createdAt')])
    const initialCounts = {
        scheduledCount: 0, pendingCount: 0, cancelledCount: 0
    }
    const counts = (appointments.documents as Appointment[]).reduce((acc, appointment) => {
        switch (appointment.status) {
            case 'scheduled':
                acc.scheduledCount++
                break;
            case 'pending':
                acc.pendingCount++
                break;
            case 'cancelled':
                acc.cancelledCount++
                break;
        }
        return acc
    }, initialCounts)
    return parseStringify({
        totalCount: appointments.total, ...counts,
        documents: appointments.documents
    })
}, [APPOINTMENTS_TAG], { tags: [APPOINTMENTS_TAG], revalidate: 60 })

export const getRecentAppointmentList = async () => {
    await assertAdmin()
    try {
        return await getCachedAppointmentList()
    }
    catch (err) {
        console.error("Error getting recent appointment list:", err);
        throw err;
    }
}
export const updateAppointment = async ({ appointmentId, userId, appointment, type }: UpdateAppointmentParams) => {
    await assertAdmin()
    try {
        const updatedAppointment = await database.updateDocument(DATABASE_ID!, APPOINTMENT_COLLECTION_ID!, appointmentId, appointment)
        if (!updatedAppointment) {
            throw new Error('Appointment not found')
        }
        // SMS message notification
        const smsMessage = `Hi, it's Carepulse. ${type === 'schedule'
                ? `Your appointment has been scheduled for ${formatDateTime(appointment.schedule).dateTime } with Dr. ${
                    appointment.primaryPhysician}`
                : `We regret to inform you that your appointment has been cancelled for the following reason: ${appointment.cancellationreason}`
            }`;
        if (userId) {
            await sendSMSNotification(userId, smsMessage);
        }

        revalidateTag(APPOINTMENTS_TAG)
        revalidatePath('/admin') //used for show updates
        return parseStringify(updatedAppointment)
    }
    catch (err) {
        console.error("Error updating appointment:", err);
    }


}
// Not exported: exports of a "use server" file are public endpoints, and this would let anyone send SMS.
const sendSMSNotification = async (userId: string, content: string) => {
    try {
        const message = await messaging.createSms(ID.unique(), content, [], [userId])
        return parseStringify(message)

    }
    catch (error) {
        console.error("Error sending SMS notification:", error);
    }
}
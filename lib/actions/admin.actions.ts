'use server'
import { cookies, headers } from "next/headers";
import {
    ADMIN_COOKIE,
    ADMIN_SESSION_TTL_SECONDS,
    createAdminToken,
    safeEqual,
    verifyAdminToken,
} from "../admin-session";

const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const failedAttempts = new Map<string, { count: number; lockedUntil: number }>();

async function clientKey() {
    const h = await headers();
    return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "unknown";
}

export const verifyAdminPasskey = async (passkey: string) => {
    const expected = process.env.ADMIN_PASSKEY;
    if (!expected) {
        console.error("ADMIN_PASSKEY is not configured");
        return { ok: false, error: "Admin access is not configured." };
    }

    const key = await clientKey();
    const entry = failedAttempts.get(key);
    if (entry && entry.lockedUntil > Date.now()) {
        return { ok: false, error: "Too many attempts. Please try again later." };
    }

    if (!safeEqual(String(passkey ?? ""), expected)) {
        const count = (entry?.count ?? 0) + 1;
        failedAttempts.set(key, {
            count: count >= MAX_ATTEMPTS ? 0 : count,
            lockedUntil: count >= MAX_ATTEMPTS ? Date.now() + LOCKOUT_MS : 0,
        });
        return { ok: false, error: "Invalid Passkey. Please try again." };
    }

    failedAttempts.delete(key);
    (await cookies()).set(ADMIN_COOKIE, await createAdminToken(), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: ADMIN_SESSION_TTL_SECONDS,
    });
    return { ok: true };
}

export const isAdminSession = async () => {
    return verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value);
}

export const assertAdmin = async () => {
    if (!(await isAdminSession())) throw new Error("Unauthorized");
}

export const logoutAdmin = async () => {
    (await cookies()).delete(ADMIN_COOKIE);
}

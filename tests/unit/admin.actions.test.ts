import { beforeEach, describe, expect, it, vi } from "vitest";

const cookieJar = new Map<string, { value: string; options?: any }>();
let forwardedFor = "10.0.0.1";

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (cookieJar.has(name) ? { name, value: cookieJar.get(name)!.value } : undefined),
    set: (name: string, value: string, options: any) => cookieJar.set(name, { value, options }),
    delete: (name: string) => cookieJar.delete(name),
  }),
  headers: async () => new Headers({ "x-forwarded-for": forwardedFor }),
}));

const { verifyAdminPasskey, isAdminSession, assertAdmin, logoutAdmin } = await import(
  "@/lib/actions/admin.actions"
);
const { ADMIN_COOKIE } = await import("@/lib/admin-session");

beforeEach(() => {
  cookieJar.clear();
  process.env.ADMIN_PASSKEY = "482913";
  process.env.ADMIN_SESSION_SECRET = "test-secret";
  forwardedFor = `10.0.0.${Math.floor(Math.random() * 250)}-${Math.random()}`;
});

describe("verifyAdminPasskey", () => {
  it("sets an httpOnly session cookie for the right passkey", async () => {
    expect(await verifyAdminPasskey("482913")).toEqual({ ok: true });
    const cookie = cookieJar.get(ADMIN_COOKIE)!;
    expect(cookie.options).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
    expect(await isAdminSession()).toBe(true);
  });

  it("rejects a wrong passkey without setting a cookie", async () => {
    const result = await verifyAdminPasskey("000000");
    expect(result.ok).toBe(false);
    expect(cookieJar.has(ADMIN_COOKIE)).toBe(false);
    expect(await isAdminSession()).toBe(false);
  });

  it("locks out a client after 5 wrong attempts, even for the right passkey", async () => {
    for (let i = 0; i < 5; i++) await verifyAdminPasskey("000000");
    const result = await verifyAdminPasskey("482913");
    expect(result).toEqual({ ok: false, error: "Too many attempts. Please try again later." });
    expect(cookieJar.has(ADMIN_COOKIE)).toBe(false);
  });

  it("does not lock out other clients", async () => {
    for (let i = 0; i < 5; i++) await verifyAdminPasskey("000000");
    forwardedFor = "192.168.1.50";
    expect(await verifyAdminPasskey("482913")).toEqual({ ok: true });
  });

  it("fails closed when ADMIN_PASSKEY is not configured", async () => {
    delete process.env.ADMIN_PASSKEY;
    expect((await verifyAdminPasskey("")).ok).toBe(false);
  });
});

describe("assertAdmin / logoutAdmin", () => {
  it("throws without a session", async () => {
    await expect(assertAdmin()).rejects.toThrow("Unauthorized");
  });

  it("throws for a forged cookie", async () => {
    cookieJar.set(ADMIN_COOKIE, { value: "9999999999.deadbeef" });
    await expect(assertAdmin()).rejects.toThrow("Unauthorized");
  });

  it("passes after sign-in and throws again after logout", async () => {
    await verifyAdminPasskey("482913");
    await expect(assertAdmin()).resolves.toBeUndefined();
    await logoutAdmin();
    await expect(assertAdmin()).rejects.toThrow("Unauthorized");
  });
});

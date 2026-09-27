import { beforeEach, describe, expect, it } from "vitest";
import {
  ADMIN_SESSION_TTL_SECONDS,
  createAdminToken,
  safeEqual,
  verifyAdminToken,
} from "@/lib/admin-session";

beforeEach(() => {
  process.env.ADMIN_SESSION_SECRET = "test-secret";
});

describe("admin session token", () => {
  it("verifies a freshly issued token", async () => {
    expect(await verifyAdminToken(await createAdminToken())).toBe(true);
  });

  it("rejects an expired token", async () => {
    const issued = Date.now();
    const token = await createAdminToken(issued);
    expect(await verifyAdminToken(token, issued + (ADMIN_SESSION_TTL_SECONDS + 1) * 1000)).toBe(false);
  });

  it("rejects a token whose expiry was extended", async () => {
    const [, sig] = (await createAdminToken()).split(".");
    const forged = `${Math.floor(Date.now() / 1000) + 10 * 365 * 86400}.${sig}`;
    expect(await verifyAdminToken(forged)).toBe(false);
  });

  it("rejects a token signed with another secret", async () => {
    const token = await createAdminToken();
    process.env.ADMIN_SESSION_SECRET = "rotated-secret";
    expect(await verifyAdminToken(token)).toBe(false);
  });

  it.each([undefined, "", "garbage", "123", "abc.def", "123."])("rejects malformed token %s", async (t) => {
    expect(await verifyAdminToken(t)).toBe(false);
  });
});

describe("safeEqual", () => {
  it("compares strings", () => {
    expect(safeEqual("482913", "482913")).toBe(true);
    expect(safeEqual("482913", "482914")).toBe(false);
    expect(safeEqual("48291", "482913")).toBe(false);
    expect(safeEqual("", "")).toBe(true);
  });
});

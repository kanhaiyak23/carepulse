import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";
import { ADMIN_COOKIE, createAdminToken } from "@/lib/admin-session";

beforeEach(() => {
  process.env.ADMIN_SESSION_SECRET = "test-secret";
});

const request = (cookie?: string) =>
  new NextRequest("http://localhost:3000/admin", {
    headers: cookie ? { cookie: `${ADMIN_COOKIE}=${cookie}` } : {},
  });

describe("admin middleware", () => {
  it("redirects to the passkey prompt without a session", async () => {
    const res = await middleware(request());
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/?admin=true");
  });

  it("redirects for a forged session", async () => {
    const res = await middleware(request("9999999999.forged"));
    expect(res.headers.get("location")).toContain("?admin=true");
  });

  it("lets a signed-in admin through", async () => {
    const res = await middleware(request(await createAdminToken()));
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });
});

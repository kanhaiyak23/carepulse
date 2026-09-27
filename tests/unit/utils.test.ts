import { afterEach, describe, expect, it, vi } from "vitest";
import { formatDateTime, parseStringify } from "@/lib/utils";
import { ensureHttps, getServerBaseUrl } from "@/lib/payment-utils";

afterEach(() => vi.unstubAllEnvs());

describe("formatDateTime", () => {
  it("formats every variant", () => {
    vi.stubEnv("TZ", "UTC");
    const f = formatDateTime("2026-03-05T14:30:00");
    expect(f.dateOnly).toBe("Mar 5, 2026");
    expect(f.timeOnly).toBe("2:30 PM");
    expect(f.dateTime).toBe("Mar 5, 2026, 2:30 PM");
    expect(f.dateDay).toBe("Thu, 03/05/2026");
  });
});

describe("parseStringify", () => {
  it("turns class instances into plain JSON", () => {
    expect(parseStringify({ d: new Date(0), u: undefined })).toEqual({ d: "1970-01-01T00:00:00.000Z" });
  });
});

describe("payment URLs", () => {
  it("prefers NEXT_PUBLIC_APP_URL", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://carepulse.example");
    expect(getServerBaseUrl()).toBe("https://carepulse.example");
  });

  it("uses the Vercel URL over HTTPS", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    vi.stubEnv("VERCEL_URL", "carepulse.vercel.app");
    expect(getServerBaseUrl()).toBe("https://carepulse.vercel.app");
  });

  it("falls back to localhost in development", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    vi.stubEnv("VERCEL_URL", "");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("NODE_ENV", "development");
    expect(getServerBaseUrl()).toBe("http://localhost:3000");
  });

  it("forces HTTPS in production but not in development", () => {
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(ensureHttps("http://carepulse.example/x")).toBe("https://carepulse.example/x");
    vi.stubEnv("NODE_ENV", "development");
    expect(ensureHttps("http://localhost:3000/x")).toBe("http://localhost:3000/x");
  });
});

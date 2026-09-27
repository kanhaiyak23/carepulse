import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST as createOrder } from "@/app/api/payment/create-order/route";
import { GET as verify } from "@/app/api/payment/verify/route";

const post = (body: object) =>
  new NextRequest("http://localhost:3000/api/payment/create-order", {
    method: "POST",
    body: JSON.stringify(body),
  });

beforeEach(() => {
  vi.stubEnv("CASHFREE_APP_ID", "app");
  vi.stubEnv("CASHFREE_SECRET_KEY", "cfsk_ma_test_abc");
  vi.stubEnv("CASHFREE_ENV", "sandbox");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("POST /api/payment/create-order", () => {
  it("rejects a request without amount or email", async () => {
    expect((await createOrder(post({ amount: 20 }))).status).toBe(400);
    expect((await createOrder(post({ customerEmail: "a@b.com" }))).status).toBe(400);
  });

  it("returns 500 when Cashfree credentials are missing", async () => {
    vi.stubEnv("CASHFREE_SECRET_KEY", "");
    expect((await createOrder(post({ amount: 20, customerEmail: "a@b.com" }))).status).toBe(500);
  });

  it("refuses production keys in sandbox mode", async () => {
    vi.stubEnv("CASHFREE_SECRET_KEY", "cfsk_ma_prod_abc");
    const res = await createOrder(post({ amount: 20, customerEmail: "a@b.com" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Environment Mismatch");
  });

  it("creates a sandbox order and returns the payment session", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ order_id: "order_1", payment_session_id: "sess_1" }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);
    const res = await createOrder(post({ amount: 20, customerEmail: "a@b.com", userId: "u1" }));
    expect(await res.json()).toMatchObject({ orderId: "order_1", paymentSessionId: "sess_1" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://sandbox.cashfree.com/pg/orders");
    expect(JSON.parse(init.body).order_meta.return_url).toContain("userId=u1");
  });

  it("passes Cashfree errors through", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: "bad" }), { status: 401 })));
    const res = await createOrder(post({ amount: 20, customerEmail: "a@b.com" }));
    expect(res.status).toBe(401);
  });
});

describe("GET /api/payment/verify", () => {
  it("requires an order id", async () => {
    expect((await verify(new NextRequest("http://localhost:3000/api/payment/verify"))).status).toBe(400);
  });

  it("reports a paid order", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ order_id: "o1", order_status: "PAID", order_amount: 20 }), { status: 200 })
    ));
    const res = await verify(new NextRequest("http://localhost:3000/api/payment/verify?order_id=o1"));
    expect(await res.json()).toMatchObject({ orderId: "o1", isPaid: true });
  });

  it("reports an unpaid order", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ order_id: "o1", order_status: "ACTIVE" }), { status: 200 })
    ));
    const res = await verify(new NextRequest("http://localhost:3000/api/payment/verify?order_id=o1"));
    expect((await res.json()).isPaid).toBe(false);
  });
});

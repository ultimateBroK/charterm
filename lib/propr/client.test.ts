import { describe, expect, test } from "bun:test";
import { buildProprHeaders, createProprClient, ProprApiError } from "./client";
import { resolveMaxLeverage, resolveProprAsset } from "./symbol-map";
import { createProprTradingClient } from "./trading-client";
import type { ProprCredentials } from "./types";

const TEST_CREDS: ProprCredentials = {
  apiKey: "pk_live_test_1234567890abcdef",
  builderCode: "builder_test_9876543210",
  env: "live",
  baseUrl: "https://api.propr.xyz/v1",
  wsUrl: "wss://api.propr.xyz/ws",
};

describe("Propr Symbol Map & Leverage Limits", () => {
  test("resolveProprAsset maps Charterm symbols and HIP-3 assets bidirectionally", () => {
    expect(resolveProprAsset("XAUUSD").asset).toBe("xyz:GOLD");
    expect(resolveProprAsset("xyz:GOLD").base).toBe("GOLD");
    expect(resolveProprAsset("BTCUSD").asset).toBe("BTC");
    expect(resolveProprAsset("NAS100").asset).toBe("xyz:XYZ100");
    expect(resolveProprAsset("xyz:NVDA").base).toBe("NVDA");
  });

  test("resolveMaxLeverage prioritizes asset overrides over category defaults", () => {
    const limits = {
      defaults: { crypto: 2, commodity: 5, index: 5, equity: 4, fx: 25 },
      overrides: { BTC: 10, "xyz:GOLD": 8 },
    };
    expect(resolveMaxLeverage("BTC", limits)).toBe(10);
    expect(resolveMaxLeverage("XAUUSD", limits)).toBe(8);
    expect(resolveMaxLeverage("DOGE", limits)).toBe(2);
    expect(resolveMaxLeverage("xyz:NVDA", limits)).toBe(4);
  });
});

describe("Propr Read-Only HTTP Client", () => {
  test("buildProprHeaders attaches X-API-Key, X-Builder-Code, and Accept-Language: en", () => {
    const headers = buildProprHeaders(TEST_CREDS);
    expect(headers["X-API-Key"]).toBe(TEST_CREDS.apiKey);
    expect(headers["X-Builder-Code"]).toBe(TEST_CREDS.builderCode);
    expect(headers.Accept).toBe("application/json");
    expect(headers["Accept-Language"]).toBe("en");
  });

  test("read-only client sends GET requests with X-API-Key and X-Builder-Code and exposes no order execution methods", async () => {
    let capturedUrl = "";
    let capturedMethod = "";
    let capturedHeaders: Record<string, string> = {};

    const mockFetch: typeof fetch = (async (input, init) => {
      capturedUrl = String(input);
      capturedMethod = String(init?.method ?? "");
      capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
      return new Response(
        JSON.stringify({ userId: "urn:prp-user:u1", status: "active" }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as typeof fetch;

    const client = createProprClient(TEST_CREDS, { fetchImpl: mockFetch });
    expect("createOrders" in client).toBe(false);
    expect("cancelOrder" in client).toBe(false);
    expect("updateMarginConfig" in client).toBe(false);

    const me = await client.getUserMe();
    expect(capturedMethod).toBe("GET");
    expect(capturedUrl).toBe("https://api.propr.xyz/v1/users/me");
    expect(capturedHeaders["X-API-Key"]).toBe(TEST_CREDS.apiKey);
    expect(capturedHeaders["X-Builder-Code"]).toBe(TEST_CREDS.builderCode);
    expect(me.userId).toBe("urn:prp-user:u1");
  });

  test("classifies 401/429 upstream failures into ProprApiError", async () => {
    const mock401: typeof fetch = (async () =>
      new Response(JSON.stringify({ message: "Unauthorized" }), { status: 401 })) as typeof fetch;

    const client = createProprClient(TEST_CREDS, { fetchImpl: mock401 });
    let thrown: unknown = null;
    try {
      await client.getUserMe();
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(ProprApiError);
    expect((thrown as ProprApiError).isUnauthorized).toBe(true);
  });

  test("supports JS SDK read methods (listChallenges, getChallengeAttempt, getOpenPositions, resolveActiveAccountId)", async () => {
    const calls: string[] = [];
    const mockFetch: typeof fetch = (async (input) => {
      const url = String(input);
      calls.push(url);
      if (url.includes("/challenges")) {
        return new Response(JSON.stringify({ data: [{ challengeId: "ch_1" }] }), { status: 200 });
      }
      if (url.includes("/challenge-attempts/att_1")) {
        return new Response(JSON.stringify({ attemptId: "att_1", accountId: "acc_att" }), { status: 200 });
      }
      if (url.includes("/book-account-issuances")) {
        return new Response(JSON.stringify({ data: [] }), { status: 200 });
      }
      if (url.includes("/challenge-attempts")) {
        return new Response(JSON.stringify({ data: [{ attemptId: "att_1", accountId: "acc_att" }] }), { status: 200 });
      }
      if (url.includes("/accounts/acc_att/positions")) {
        return new Response(
          JSON.stringify({
            data: [
              { positionId: "p1", quantity: "0", asset: "BTC" },
              { positionId: "p2", quantity: "0.25", asset: "ETH" },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response("{}", { status: 200 });
    }) as typeof fetch;

    const client = createProprClient(
      { ...TEST_CREDS, env: "beta", baseUrl: "https://api.beta.propr.xyz/v1" },
      { fetchImpl: mockFetch },
    );

    const challenges = await client.listChallenges({ currency: "USDC" });
    expect(challenges.data[0]?.challengeId).toBe("ch_1");

    const attempt = await client.getChallengeAttempt("att_1");
    expect(attempt.accountId).toBe("acc_att");

    const activeId = await client.resolveActiveAccountId();
    expect(activeId).toBe("acc_att");

    const openPositions = await client.getOpenPositions("acc_att", "ETH");
    expect(openPositions).toHaveLength(1);
    expect(openPositions[0]?.positionId).toBe("p2");
    expect(calls.every((u) => u.startsWith("https://api.beta.propr.xyz/v1/"))).toBe(true);
  });

  test("trading client supports JS SDK createOrder, cancelAllOrders, and setLeverage", async () => {
    const requests: Array<{ method: string; url: string; body: unknown }> = [];
    const mockFetch: typeof fetch = (async (input, init) => {
      const url = String(input);
      const method = String(init?.method ?? "GET");
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ method, url, body });

      if (method === "GET" && url.includes("/orders")) {
        return new Response(
          JSON.stringify({ data: [{ orderId: "o1" }, { orderId: "o2" }] }),
          { status: 200 },
        );
      }
      if (method === "POST" && url.endsWith("/o1/cancel")) {
        return new Response(JSON.stringify({ orderId: "o1", status: "cancelled" }), { status: 200 });
      }
      if (method === "POST" && url.endsWith("/o2/cancel")) {
        return new Response(JSON.stringify({ message: "order_status_invalid" }), { status: 400 });
      }
      if (method === "GET" && url.includes("/margin-config/BTC")) {
        return new Response(JSON.stringify({ configId: "cfg_btc", asset: "BTC", leverage: "3" }), { status: 200 });
      }
      if (method === "PUT" && url.includes("/margin-config/cfg_btc")) {
        return new Response(JSON.stringify({ configId: "cfg_btc", asset: "BTC", leverage: "5", marginMode: "cross" }), { status: 200 });
      }
      return new Response(JSON.stringify({ data: [{ orderId: "o_new" }] }), { status: 200 });
    }) as typeof fetch;

    const trading = createProprTradingClient(TEST_CREDS, { fetchImpl: mockFetch });
    const created = await trading.createOrder("acc_1", {
      accountId: "acc_1",
      type: "market",
      side: "buy",
      positionSide: "long",
      asset: "BTC",
      base: "BTC",
      quote: "USDC",
      quantity: "0.01",
    });
    expect(created.data[0]?.orderId).toBe("o_new");

    const cancelled = await trading.cancelAllOrders("acc_1", "BTC");
    expect(cancelled).toHaveLength(1);
    expect(cancelled[0]?.orderId).toBe("o1");

    const margin = await trading.setLeverage("acc_1", "BTC", 5);
    expect(margin.leverage).toBe("5");
    expect(requests.some((r) => r.method === "PUT" && r.url.endsWith("/margin-config/cfg_btc"))).toBe(true);
  });
});

test("trading errors preserve the read client's error class and URL override", async () => {
  const calls: string[] = [];
  const trading = createProprTradingClient(TEST_CREDS, {
    baseUrl: "https://example.test/v1///",
    fetchImpl: (async (url) => {
      calls.push(String(url));
      return Response.json({ code: "busy", message: "Slow down" }, { status: 429 });
    }) as typeof fetch,
  });
  const error = await trading.cancelOrder("test", "1").catch(err => err);
  expect(error).toBeInstanceOf(ProprApiError);
  expect(error.isRateLimited).toBe(true);
  expect(error.code).toBe("busy");
  expect(calls).toEqual(["https://example.test/v1/accounts/test/orders/1/cancel"]);
});

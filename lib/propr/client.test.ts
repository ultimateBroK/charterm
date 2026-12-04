import { describe, expect, test } from "bun:test";
import { buildProprHeaders, createProprClient, ProprApiError } from "./client";
import { resolveMaxLeverage, resolveProprAsset } from "./symbol-map";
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
});

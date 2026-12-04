import { describe, expect, test } from "bun:test";
import { buildProprHeaders, createProprClient, ProprApiError } from "./client";
import { resolveMaxLeverage, resolveProprAsset } from "./symbol-map";
import type { ProprCredentials } from "./types";
import { generateUlid, isValidUlid } from "./ulid";

const TEST_CREDS: ProprCredentials = {
  apiKey: "pk_live_test_1234567890abcdef",
  builderCode: "builder_test_9876543210",
  env: "live",
  baseUrl: "https://api.propr.xyz/v1",
  wsUrl: "wss://api.propr.xyz/ws",
};

describe("Propr ULID & Symbol Map", () => {
  test("generateUlid produces valid monotonic 26-char ULIDs", () => {
    const a = generateUlid(1_700_000_000_000);
    const b = generateUlid(1_700_000_000_000);
    expect(isValidUlid(a)).toBe(true);
    expect(isValidUlid(b)).toBe(true);
    expect(b > a).toBe(true);
  });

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

describe("Propr HTTP Client", () => {
  test("buildProprHeaders attaches X-API-Key and X-Builder-Code", () => {
    const headers = buildProprHeaders(TEST_CREDS, true);
    expect(headers["X-API-Key"]).toBe(TEST_CREDS.apiKey);
    expect(headers["X-Builder-Code"]).toBe(TEST_CREDS.builderCode);
    expect(headers["Content-Type"]).toBe("application/json");
    expect(headers.Accept).toBe("application/json");
  });

  test("createOrders auto-generates ULID intentId and sends X-Builder-Code", async () => {
    let capturedUrl = "";
    let capturedHeaders: Record<string, string> = {};
    let capturedBody: Record<string, unknown> = {};

    const mockFetch: typeof fetch = (async (input, init) => {
      capturedUrl = String(input);
      capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
      capturedBody = JSON.parse(String(init?.body ?? "{}"));
      return new Response(
        JSON.stringify({
          data: [
            {
              orderId: "urn:prp-order:abc123",
              intentId: (capturedBody.orders as Array<{ intentId: string }>)[0]!.intentId,
              status: "open",
            },
          ],
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      );
    }) as typeof fetch;

    const client = createProprClient(TEST_CREDS, { fetchImpl: mockFetch });
    const res = await client.createOrders("urn:prp-account:acc1", [
      {
        accountId: "urn:prp-account:acc1",
        type: "market",
        side: "buy",
        positionSide: "long",
        asset: "xyz:GOLD",
        base: "GOLD",
        quantity: "0.25",
      },
    ]);

    expect(capturedUrl).toBe("https://api.propr.xyz/v1/accounts/urn%3Aprp-account%3Aacc1/orders");
    expect(capturedHeaders["X-API-Key"]).toBe(TEST_CREDS.apiKey);
    expect(capturedHeaders["X-Builder-Code"]).toBe(TEST_CREDS.builderCode);

    const sentOrder = (capturedBody.orders as Array<Record<string, unknown>>)[0]!;
    expect(isValidUlid(String(sentOrder.intentId))).toBe(true);
    expect(sentOrder.timeInForce).toBe("IOC");
    expect(sentOrder.exchange).toBe("hyperliquid");
    expect(sentOrder.productType).toBe("perp");
    expect(res.data).toHaveLength(1);
  });

  test("cancelOrder accepts HTTP 201 and classifies 400 code 13053 as already closed", async () => {
    const ok201Fetch: typeof fetch = (async () =>
      new Response(JSON.stringify({ orderId: "urn:prp-order:1", status: "cancelled" }), {
        status: 201,
      })) as typeof fetch;

    const clientOk = createProprClient(TEST_CREDS, { fetchImpl: ok201Fetch });
    const cancelled = await clientOk.cancelOrder("urn:prp-account:1", "urn:prp-order:1");
    expect(cancelled.status).toBe("cancelled");

    const err400Fetch: typeof fetch = (async () =>
      new Response(JSON.stringify({ code: 13053, message: "bad_request" }), {
        status: 400,
      })) as typeof fetch;

    const clientErr = createProprClient(TEST_CREDS, { fetchImpl: err400Fetch });
    let thrown: unknown = null;
    try {
      await clientErr.cancelOrder("urn:prp-account:1", "urn:prp-order:1");
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(ProprApiError);
    expect((thrown as ProprApiError).isOrderAlreadyClosed).toBe(true);
  });
});

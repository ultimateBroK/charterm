import { describe, expect, test } from "bun:test";
import {
  fetchHyperliquidKlines,
  isProprSupportedSymbol,
  resolveHyperliquidInterval,
} from "./market-data";
import { resolveHyperliquidCoinForChartermSymbol } from "./symbol-map";

describe("Propr / Hyperliquid Market Data Feed", () => {
  test("maps core FX, metals, indices, and crypto symbols to exact Hyperliquid coins", () => {
    expect(resolveHyperliquidCoinForChartermSymbol("XAUUSD")).toBe("xyz:GOLD");
    expect(resolveHyperliquidCoinForChartermSymbol("XAGUSD")).toBe("xyz:SILVER");
    expect(resolveHyperliquidCoinForChartermSymbol("EURUSD")).toBe("xyz:EUR");
    expect(resolveHyperliquidCoinForChartermSymbol("GBPUSD")).toBe("xyz:GBP");
    expect(resolveHyperliquidCoinForChartermSymbol("USDJPY")).toBe("xyz:JPY");
    expect(resolveHyperliquidCoinForChartermSymbol("NAS100")).toBe("xyz:XYZ100");
    expect(resolveHyperliquidCoinForChartermSymbol("SPX500")).toBe("xyz:SP500");
    expect(resolveHyperliquidCoinForChartermSymbol("XTIUSD")).toBe("xyz:CL");
    expect(resolveHyperliquidCoinForChartermSymbol("BTCUSD")).toBe("BTC");
    expect(isProprSupportedSymbol("XAUUSD")).toBe(true);
    expect(isProprSupportedSymbol("EURCHF")).toBe(false);
  });

  test("resolves Charterm timeframes to Hyperliquid candleSnapshot intervals", () => {
    expect(resolveHyperliquidInterval("m5")).toBe("5m");
    expect(resolveHyperliquidInterval("m15")).toBe("15m");
    expect(resolveHyperliquidInterval("h1")).toBe("1h");
    expect(resolveHyperliquidInterval("h4")).toBe("4h");
    expect(resolveHyperliquidInterval("d1")).toBe("1d");
    expect(resolveHyperliquidInterval("mn")).toBe("1M");
  });

  test("fetchHyperliquidKlines sends candleSnapshot POST and parses sorted OHLCV bars", async () => {
    let capturedBody: Record<string, unknown> = {};
    const mockFetch: typeof fetch = (async (_url, init) => {
      capturedBody = JSON.parse(String(init?.body ?? "{}"));
      return new Response(
        JSON.stringify([
          { t: 1_700_003_600_000, o: "3755.0", h: "3765.0", l: "3750.0", c: "3761.7", v: "120.5" },
          { t: 1_700_000_000_000, o: "3740.0", h: "3758.0", l: "3738.0", c: "3755.0", v: "95.2" },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as typeof fetch;

    const bars = await fetchHyperliquidKlines("XAUUSD", "h1", {
      count: 100,
      fetchImpl: mockFetch,
    });

    expect(capturedBody.type).toBe("candleSnapshot");
    const req = capturedBody.req as { coin: string; interval: string };
    expect(req.coin).toBe("xyz:GOLD");
    expect(req.interval).toBe("1h");
    expect(bars).toHaveLength(2);
    expect(bars[0]!.timestamp).toBe(1_700_000_000_000);
    expect(bars[1]!.close).toBeCloseTo(3761.7, 4);
  });
});

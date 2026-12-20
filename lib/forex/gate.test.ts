import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import {
  fetchGateKlines,
  fetchGateTicker,
  gateInterval,
  toGateSymbol,
  GATE_BASE,
  GATE_TRADFI_NATIVE_TIMEFRAMES,
  GATE_TRADFI_AGGREGATED_TIMEFRAMES,
} from "./gate";
import type { ForexTimeframe } from "./series-types";

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

/** Install a fetch stub. `handler(url)` returns a Response (or null to force network-fail). */
function stubFetch(handler: (url: string) => Response | null) {
  globalThis.fetch = (async (input: unknown) => {
    const url = String(input);
    const r = handler(url);
    if (r === null) throw new Error("network down");
    return r;
  }) as typeof fetch;
}

function jsonResponse(body: unknown, ok = true): Response {
  return new Response(JSON.stringify(body), {
    status: ok ? 200 : 500,
  });
}

function tradfiKlines(items: Array<{ t: number; o: string; h: string; l: string; c: string; v?: string; volume?: number }>) {
  return { label: "", data: { list: items } };
}

describe("gateInterval", () => {
  it("maps every timeframe including native m1, m3, w1, mn", () => {
    const cases: Array<[ForexTimeframe, string]> = [
      ["m1", "1m"],
      ["m3", "3m"],
      ["m5", "5m"],
      ["m15", "15m"],
      ["m30", "30m"],
      ["h1", "1h"],
      ["h2", "2h"],
      ["h4", "4h"],
      ["d1", "1d"],
      ["w1", "7d"],
      ["mn", "30d"],
    ];
    for (const [tf, expected] of cases) {
      assert.equal(gateInterval(tf), expected);
    }
  });

  it("identifies Gate TradFi native vs aggregated timeframes", () => {
    assert.equal("m1" in GATE_TRADFI_NATIVE_TIMEFRAMES, true);
    assert.equal("m5" in GATE_TRADFI_NATIVE_TIMEFRAMES, true);
    assert.equal("h1" in GATE_TRADFI_NATIVE_TIMEFRAMES, true);
    assert.equal("d1" in GATE_TRADFI_NATIVE_TIMEFRAMES, true);

    assert.equal(GATE_TRADFI_AGGREGATED_TIMEFRAMES["m2"], "m1");
    assert.equal(GATE_TRADFI_AGGREGATED_TIMEFRAMES["h2"], "h1");
    assert.equal(GATE_TRADFI_AGGREGATED_TIMEFRAMES["h8"], "h4");
  });
  it("falls back to 1h for unknown timeframe", () => {
    assert.equal(gateInterval("weird" as ForexTimeframe), "1h");
  });
});

describe("toGateSymbol / GATE_BASE", () => {
  it("returns the symbol for supported pairs", () => {
    assert.equal(toGateSymbol("EURUSD"), "EURUSD");
    assert.equal(toGateSymbol("XAUUSD"), "XAUUSD");
    assert.equal(toGateSymbol("NAS100"), "NAS100");
  });

  it("returns null for unsupported / crypto pairs", () => {
    assert.equal(toGateSymbol("BTCUSD"), null);
    assert.equal(toGateSymbol("NOPE"), null);
  });

  it("exposes the API base URL", () => {
    assert.equal(GATE_BASE, "https://api.gateio.ws/api/v4");
  });
});

describe("fetchGateKlines", () => {
  it("returns [] for an unsupported symbol without touching the network", async () => {
    let called = false;
    stubFetch(() => {
      called = true;
      return jsonResponse({});
    });
    const bars = await fetchGateKlines("NOPE", "h1");
    assert.deepEqual(bars, []);
    assert.equal(called, false);
  });

  it("parses & sorts a successful TradFi kline response", async () => {
    stubFetch((url) => {
      assert.match(url, /tradfi\/symbols\/EURUSD\/klines/);
      assert.match(url, /kline_type=1h/);
      return jsonResponse(
        tradfiKlines([
          { t: 2000, o: "1.1", h: "1.3", l: "1.0", c: "1.2" },
          { t: 1000, o: "1.0", h: "1.2", l: "0.9", c: "1.1" },
        ]),
      );
    });
    const bars = await fetchGateKlines("EURUSD", "h1");
    assert.equal(bars.length, 2);
    // sorted ascending by timestamp (seconds → ms)
    assert.equal(bars[0]!.timestamp, 1_000_000);
    assert.equal(bars[1]!.timestamp, 2_000_000);
    assert.equal(bars[0]!.close, 1.1);
    assert.equal(bars[1]!.high, 1.3);
  });

  it("keeps reported volumes without inventing values for price-only CFD rows", async () => {
    const price = { o: "100", h: "102", l: "98", c: "101" };
    stubFetch(() => jsonResponse(tradfiKlines([
      { ...price, t: 1000, v: "24.2" },
      { ...price, t: 1300, volume: 9 },
      { ...price, t: 1600 },
      { ...price, t: 1900, v: "-1" },
    ])));
    const bars = await fetchGateKlines("XAUUSD", "m5");
    assert.deepEqual(bars.map((b) => b.volume), [24.2, 9, undefined, undefined]);
  });

  it("retries when the first HTTP call fails, then succeeds", async () => {
    let n = 0;
    stubFetch(() => {
      n += 1;
      if (n === 1) return jsonResponse({}, false); // not ok
      return jsonResponse(
        tradfiKlines([{ t: 1000, o: "1", h: "1", l: "1", c: "1" }]),
      );
    });
    const bars = await fetchGateKlines("GBPUSD", "h1");
    assert.equal(bars.length, 1);
    assert.ok(n >= 2);
  });

  it("returns [] when all attempts fail", async () => {
    stubFetch(() => jsonResponse({}, false));
    const bars = await fetchGateKlines("USDJPY", "h1");
    assert.deepEqual(bars, []);
  });

  it("retries on an empty list then returns [] if still empty", async () => {
    stubFetch(() => jsonResponse(tradfiKlines([])));
    const bars = await fetchGateKlines("USDCHF", "h1");
    assert.deepEqual(bars, []);
  });

  it("returns [] when fetch throws on every attempt", async () => {
    stubFetch(() => null);
    const bars = await fetchGateKlines("AUDUSD", "h1");
    assert.deepEqual(bars, []);
  });

  it("aggregates h2 from h1 bars", async () => {
    // 4 consecutive hourly bars → 2 two-hour buckets
    stubFetch(() =>
      jsonResponse(
        tradfiKlines([
          { t: 0, o: "1", h: "2", l: "0.5", c: "1.5" },
          { t: 3600, o: "1.5", h: "2.5", l: "1", c: "2" },
          { t: 7200, o: "2", h: "3", l: "1.5", c: "2.5" },
          { t: 10800, o: "2.5", h: "3.5", l: "2", c: "3" },
        ]),
      ),
    );
    const bars = await fetchGateKlines("EURGBP", "h2");
    assert.ok(bars.length <= 2);
    assert.ok(bars.length >= 1);
  });

  it("routes crypto symbols to the spot candlestick API", async () => {
    stubFetch((url) => {
      assert.match(url, /spot\/candlesticks/);
      assert.match(url, /currency_pair=BTC_USDT/);
      // [ts, quoteVol, close, high, low, open, baseVol, isNeg]
      return jsonResponse([
        ["1000", "0", "1.2", "1.3", "1.0", "1.1", "0", "false"],
      ]);
    });
    const bars = await fetchGateKlines("BTCUSD", "h1");
    assert.equal(bars.length, 1);
    assert.equal(bars[0]!.timestamp, 1_000_000);
    assert.equal(bars[0]!.open, 1.1);
    assert.equal(bars[0]!.close, 1.2);
    assert.equal(bars[0]!.high, 1.3);
    assert.equal(bars[0]!.low, 1.0);
  });

  it("returns [] on a spot HTTP error", async () => {
    stubFetch(() => jsonResponse([], false));
    const bars = await fetchGateKlines("ETHUSD", "h1");
    assert.deepEqual(bars, []);
  });
  it("supports range queries for TradFi and omits limit to prevent 400 error", async () => {
    let requestedUrl = "";
    stubFetch((url) => {
      requestedUrl = url;
      return jsonResponse(
        tradfiKlines([
          { t: 1700000000, o: "1950", h: "1960", l: "1940", c: "1955" },
        ]),
      );
    });
    const bars = await fetchGateKlines("XAUUSD", "h1", {
      beginTimeSec: 1699900000,
      endTimeSec: 1700000000,
    });
    assert.equal(bars.length, 1);
    assert.match(requestedUrl, /begin_time=1699900000/);
    assert.match(requestedUrl, /end_time=1700000000/);
    assert.doesNotMatch(requestedUrl, /limit=/);
  });

  it("supports range queries for Spot crypto pairs with from and to", async () => {
    let requestedUrl = "";
    stubFetch((url) => {
      requestedUrl = url;
      return jsonResponse([
        ["1700000000", "100", "36000", "36500", "35800", "36100", "10", "false"],
      ]);
    });
    const bars = await fetchGateKlines("BTCUSD", "h1", {
      beginTimeSec: 1699900000,
      endTimeSec: 1700000000,
    });
    assert.equal(bars.length, 1);
    assert.equal(bars[0]!.volume, 100);
    assert.match(requestedUrl, /from=1699900000/);
    assert.match(requestedUrl, /to=1700000000/);
  });

  it("switches TradFi limit > 500 to begin_time/end_time for aggregated timeframes like h3", async () => {
    const urls: string[] = [];
    stubFetch((url) => {
      urls.push(url);
      return jsonResponse(
        tradfiKlines([
          { t: 1700000000, o: "2000", h: "2010", l: "1990", c: "2005" },
          { t: 1700003600, o: "2005", h: "2015", l: "2000", c: "2012" },
          { t: 1700007200, o: "2012", h: "2020", l: "2008", c: "2018" },
        ]),
      );
    });
    const bars = await fetchGateKlines("XAUUSD", "h3", 300);
    assert.ok(bars.length >= 1);
    assert.ok(urls.some((u) => /kline_type=1h/.test(u) && /begin_time=/.test(u) && /end_time=/.test(u)));
    assert.ok(urls.every((u) => !/limit=/.test(u)));
  });

  it("chunks large Gate Spot range queries into <= 900-candle windows", async () => {
    const urls: string[] = [];
    stubFetch((url) => {
      urls.push(url);
      const m = url.match(/from=(\d+)&to=(\d+)/);
      const from = Number(m?.[1] ?? 0);
      const to = Number(m?.[2] ?? 0);
      return jsonResponse([
        [String(from), "10", "50000", "50100", "49900", "50000", "1", "false"],
        [String(to), "10", "50200", "50300", "50100", "50150", "1", "false"],
      ]);
    });
    const endSec = 1700500000;
    const beginSec = endSec - 2000 * 60; // 2000 m1 bars (> 950 limit)
    const bars = await fetchGateKlines("BTCUSD", "m1", {
      beginTimeSec: beginSec,
      endTimeSec: endSec,
    });
    assert.ok(urls.length >= 3);
    assert.ok(bars.length >= 4);
    for (let i = 1; i < bars.length; i++) {
      assert.ok(bars[i]!.timestamp > bars[i - 1]!.timestamp);
    }
  });

  it("chunks large Gate TradFi range queries into <= 400-bar windows and skips closed weekends", async () => {
    const urls: string[] = [];
    stubFetch((url) => {
      urls.push(url);
      const m = url.match(/begin_time=(\d+)&end_time=(\d+)/);
      const begin = Number(m?.[1] ?? 0);
      const end = Number(m?.[2] ?? 0);
      return jsonResponse(
        tradfiKlines([
          { t: begin, o: "1.08", h: "1.085", l: "1.078", c: "1.082" },
          { t: end, o: "1.082", h: "1.086", l: "1.080", c: "1.084" },
        ]),
      );
    });

    // Span Fri 2026-11-06 10:00 UTC -> Mon 2026-11-09 10:00 UTC (72h across weekend) on m5 (864 slots)
    const beginSec = Math.floor(Date.UTC(2026, 10, 6, 10, 0, 0) / 1000);
    const endSec = Math.floor(Date.UTC(2026, 10, 9, 10, 0, 0) / 1000);
    const bars = await fetchGateKlines("EURUSD", "m5", {
      beginTimeSec: beginSec,
      endTimeSec: endSec,
    });

    // Should execute >= 2 chunks (skipping closed Saturday chunk) and return sorted bars from both sides of the weekend
    assert.ok(urls.length >= 2);
    assert.ok(bars.length >= 4);
    assert.ok(bars[0]!.timestamp <= beginSec * 1000 + 400 * 300_000);
    assert.equal(bars[bars.length - 1]!.timestamp, endSec * 1000);
    for (let i = 1; i < bars.length; i++) {
      assert.ok(bars[i]!.timestamp > bars[i - 1]!.timestamp);
    }
  });

  it("filters out invalid OHLC bars and aligns aggregated H8 TradFi bars to NY rollover", async () => {
    stubFetch(() =>
      jsonResponse(
        tradfiKlines([
          // Sunday 22:00 UTC EST (2026-11-15) + Mon 02:00 + 06:00 + 10:00 UTC
          { t: Math.floor(Date.UTC(2026, 10, 15, 22, 0, 0) / 1000), o: "3860", h: "3870", l: "3855", c: "3868" },
          { t: Math.floor(Date.UTC(2026, 10, 16, 2, 0, 0) / 1000), o: "3868", h: "3875", l: "3862", c: "3872" },
          { t: Math.floor(Date.UTC(2026, 10, 16, 6, 0, 0) / 1000), o: "3872", h: "3880", l: "3870", c: "3878" },
          { t: Math.floor(Date.UTC(2026, 10, 16, 10, 0, 0) / 1000), o: "0", h: "3880", l: "3870", c: "3878" }, // invalid open=0
        ]),
      ),
    );
    const bars = await fetchGateKlines("XAUUSD", "h8");
    assert.equal(bars.length, 2);
    // Bucket 1 starts at 2026-11-15T22:00:00Z (not Sun 16:00 UTC closed hours!)
    assert.equal(bars[0]!.timestamp, Date.UTC(2026, 10, 15, 22, 0, 0));
    // Bucket 2 starts at 2026-11-16T06:00:00Z and invalid 10:00 bar (open=0) was excluded
    assert.equal(bars[1]!.timestamp, Date.UTC(2026, 10, 16, 6, 0, 0));
    assert.equal(bars[1]!.close, 3878);
  });
});

describe("fetchGateTicker", () => {
  it("errors for an unsupported symbol", async () => {
    const r = await fetchGateTicker("NOPE");
    assert.ok("error" in r);
    assert.match(r.error, /not available/);
  });

  it("returns a price for a TradFi symbol", async () => {
    stubFetch((url) => {
      assert.match(url, /tradfi\/symbols\/EURUSD\/tickers/);
      return jsonResponse({ label: "", data: { last_price: "1.2345" } });
    });
    const r = await fetchGateTicker("EURUSD");
    assert.ok("price" in r);
    assert.equal(r.price, 1.2345);
    assert.equal(typeof r.timestamp, "number");
  });

  it("reports HTTP errors", async () => {
    stubFetch(() => jsonResponse({}, false));
    const r = await fetchGateTicker("GBPUSD");
    assert.ok("error" in r);
    assert.match(r.error, /HTTP 500/);
  });

  it("reports an empty ticker (label set / no price)", async () => {
    stubFetch(() => jsonResponse({ label: "ERR", data: {} }));
    const r = await fetchGateTicker("USDJPY");
    assert.ok("error" in r);
    assert.match(r.error, /empty/);
  });

  it("reports an invalid (non-finite) price", async () => {
    stubFetch(() => jsonResponse({ label: "", data: { last_price: "abc" } }));
    const r = await fetchGateTicker("USDCHF");
    assert.ok("error" in r);
    assert.match(r.error, /Invalid price/);
  });

  it("catches thrown fetch errors", async () => {
    stubFetch(() => null);
    const r = await fetchGateTicker("AUDUSD");
    assert.ok("error" in r);
    assert.match(r.error, /Gate ticker error/);
  });

  it("returns a price for a spot (crypto) symbol", async () => {
    stubFetch((url) => {
      assert.match(url, /spot\/tickers/);
      return jsonResponse([{ currency_pair: "BTC_USDT", last: "42000.5" }]);
    });
    const r = await fetchGateTicker("BTCUSD");
    assert.ok("price" in r);
    assert.equal(r.price, 42000.5);
  });

  it("reports an empty spot ticker", async () => {
    stubFetch(() => jsonResponse([]));
    const r = await fetchGateTicker("ETHUSD");
    assert.ok("error" in r);
    assert.match(r.error, /empty/);
  });
});

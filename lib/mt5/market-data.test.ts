import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  parseMtSseFrames,
  parseMtTime,
  toOhlcBars,
  normalizeMtSymbol,
  type MtMarketDataBar,
} from "./market-data";

const SAMPLE_SSE = [
  'event: message',
  'data: {"jsonrpc": "2.0","id": 1,"result": {',
  'data:   "protocolVersion": "2025-06-18",',
  'data:   "capabilities": {"tools": {}},',
  'data:   "serverInfo": {"name": "MarketData","version": "1.0.0"}',
  'data: }}',
  "",
  'event: message',
  'data: {"jsonrpc":"2.0","id":2,"error":{"code":-32601,"message":"Method not found"}}',
  "",
].join("\n");

const SAMPLE_HISTORY = {
  symbol: "XAUUSD",
  timeframe: "1h",
  bars: [
    { time: "2026-08-10T01:00:00.0000000Z", open: 4336.25, high: 4350.02, low: 4307.72, close: 4341.18, volume: 19574 },
    { time: "2026-08-10T02:00:00.0000000Z", open: 4341.33, high: 4348.91, low: 4331.83, close: 4332.65, volume: 11601 },
  ],
};

describe("parseMtSseFrames", () => {
  it("joins multi-line data frames and parses JSON", () => {
    const events = parseMtSseFrames(SAMPLE_SSE);
    assert.equal(events.length, 2);
    const first = events[0] as { result?: { serverInfo?: { name: string } } };
    assert.equal(first.result?.serverInfo?.name, "MarketData");
    const second = events[1] as { error?: { code: number } };
    assert.equal(second.error?.code, -32601);
  });

  it("accepts a Uint8Array payload", () => {
    const events = parseMtSseFrames(new TextEncoder().encode(SAMPLE_SSE));
    assert.equal(events.length, 2);
  });

  it("returns raw text for non-JSON frames without throwing", () => {
    const events = parseMtSseFrames('data: hello\n\n');
    assert.deepEqual(events, ["hello"]);
  });
});

describe("parseMtTime", () => {
  it("parses the 7-digit-fraction Z timestamp correctly (no V8 hour shift)", () => {
    const ms = parseMtTime("2026-08-10T01:00:00.0000000Z");
    assert.equal(ms, Date.parse("2026-08-10T01:00:00Z"));
    const tz = parseMtTime("2026-08-10T01:00:00.0000000+02:00");
    assert.equal(tz, Date.parse("2026-08-09T23:00:00Z"));
  });
});

describe("toOhlcBars", () => {
  it("maps MT bars to OhlcBar with ms timestamps, ascending", () => {
    const bars = toOhlcBars([SAMPLE_HISTORY.bars[1], SAMPLE_HISTORY.bars[0]] as MtMarketDataBar[]);
    assert.equal(bars.length, 2);
    assert.equal(bars[0].timestamp, Date.parse("2026-08-10T01:00:00Z"));
    assert.equal(bars[1].close, 4332.65);
    assert.ok(bars[0].timestamp < bars[1].timestamp);
  });

  it("drops invalid bars", () => {
    const bars = toOhlcBars([
      { time: "garbage", open: 1, high: 2, low: 0, close: 1.5, volume: 0 },
      SAMPLE_HISTORY.bars[0] as MtMarketDataBar,
    ]);
    assert.equal(bars.length, 1);
  });
});

describe("normalizeMtSymbol", () => {
  it("uppercases and trims", () => {
    assert.equal(normalizeMtSymbol("  xauusd "), "XAUUSD");
  });
});

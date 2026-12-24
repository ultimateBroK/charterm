import { describe, expect, it } from "bun:test";
import {
  INITIAL_SERIES_LIMIT,
} from "@/lib/desk/defaults";
import {
  MAX_PREPENDED_BARS,
  canonicalizeSeriesUrl,
  coalescedBypassFetch,
  mergePrependedCandles,
  normalizeBaseCandles,
  reconcileLiveStreamCandles,
  resolveEffectiveFreshness,
  type BufferedLiveCandle,
  type SameBarOverlayState,
} from "./use-terminal-stream-data";
import type { LiveCandle } from "@/lib/forex/candle-aggregator";

describe("use-terminal-stream-data candle continuity", () => {
  const t1518 = Math.floor(Date.UTC(2026, 10, 18, 8, 18, 0) / 1000);
  const t1519 = t1518 + 60;
  const nowSec = t1519 + 120;

  it("normalizeBaseCandles preserves original broker OHLC without fabricating opens or wicks", () => {
    const fridayClose = Math.floor(Date.UTC(2026, 10, 13, 21, 0, 0) / 1000);
    const sundayOpen = Math.floor(Date.UTC(2026, 10, 15, 23, 0, 0) / 1000);

    const normalized = normalizeBaseCandles(
      [
        { time: fridayClose, open: 3740, high: 3745, low: 3738, close: 3742 },
        // Weekend gap -> must preserve gap open
        { time: sundayOpen, open: 3755, high: 3760, low: 3754, close: 3758 },
        // Consecutive active bar with true tick open 3762.08 -> must preserve true OHLC
        { time: sundayOpen + 60, open: 3762.08, high: 3762.08, low: 3761.5, close: 3762.08 },
      ],
      "m1",
      "XAUUSD",
      sundayOpen + 300,
    );

    expect(normalized.length).toBe(3);
    expect(normalized[1]!.open).toBe(3755);
    expect(normalized[2]!.open).toBe(3762.08);
    expect(normalized[2]!.low).toBe(3761.5);
    expect(normalized[2]!.high).toBe(3762.08);
    expect(normalized[2]!.close).toBe(3762.08);
  });

  it("reconcileLiveStreamCandles persists sameBarOverlay across minute rollover without inventing wicks on new bar", () => {
    const baseCandles = normalizeBaseCandles(
      [{ time: t1518, open: 3761.2, high: 3761.4, low: 3760.7, close: 3761.0 }],
      "m1",
      "XAUUSD",
      nowSec,
    );
    const buffer = new Map<number, BufferedLiveCandle>();
    let prevOverlay: SameBarOverlayState = null;

    // Frame 1 (15:18:55): live update moves 15:18 close up to 3761.60
    const tick1518: LiveCandle = {
      symbol: "XAUUSD",
      timeframe: "m1",
      time: t1518,
      open: 3761.2,
      high: 3761.6,
      low: 3760.7,
      close: 3761.6,
      volume: 25,
      isClosed: false,
      timestamp: t1518 * 1000 + 55000,
      source: "mt5",
    };
    const r1 = reconcileLiveStreamCandles({
      baseCandles,
      incoming: [tick1518],
      buffer,
      prevSameBarOverlay: prevOverlay,
      timeframe: "m1",
      symbol: "XAUUSD",
      isMarketClosed: false,
      chartLoading: false,
      liveCandle: tick1518,
      liveSource: "mt5",
      baseSource: "mt5",
      nowSec,
    });
    prevOverlay = r1.nextSameBarOverlay;
    expect(r1.candles[0]!.close).toBe(3761.6);

    // Frame 2 (15:19:01): only 15:19 arrives with true open 3762.08 (15:18 is NOT in incoming)
    const tick1519: LiveCandle = {
      symbol: "XAUUSD",
      timeframe: "m1",
      time: t1519,
      open: 3762.08,
      high: 3762.08,
      low: 3761.8,
      close: 3762.08,
      volume: 3,
      isClosed: false,
      timestamp: t1519 * 1000 + 1000,
      source: "mt5",
    };
    const r2 = reconcileLiveStreamCandles({
      baseCandles,
      incoming: [tick1519],
      buffer,
      prevSameBarOverlay: prevOverlay,
      timeframe: "m1",
      symbol: "XAUUSD",
      isMarketClosed: false,
      chartLoading: false,
      liveCandle: tick1519,
      liveSource: "mt5",
      baseSource: "mt5",
      nowSec,
    });

    expect(r2.candles.length).toBe(2);
    // 15:18 must retain its live 3761.60 close instead of snapping back to 3761.0
    expect(r2.candles[0]!.close).toBe(3761.6);
    // 15:19 must preserve its real OHLC instead of stretching open/low down to 3761.60
    expect(r2.candles[1]!.open).toBe(3762.08);
    expect(r2.candles[1]!.low).toBe(3761.8);
    expect(r2.candles[1]!.high).toBe(3762.08);
    expect(r2.candles[1]!.close).toBe(3762.08);

    // Frame 3 (15:19:05): series refetches with 15:19 now in baseCandles
    const refetchedBase = normalizeBaseCandles(
      [
        { time: t1518, open: 3761.2, high: 3761.6, low: 3760.7, close: 3761.6 },
        { time: t1519, open: 3762.08, high: 3762.08, low: 3761.9, close: 3762.05 },
      ],
      "m1",
      "XAUUSD",
      nowSec,
    );
    const r3 = reconcileLiveStreamCandles({
      baseCandles: refetchedBase,
      incoming: [tick1519],
      buffer,
      prevSameBarOverlay: r2.nextSameBarOverlay,
      timeframe: "m1",
      symbol: "XAUUSD",
      isMarketClosed: false,
      chartLoading: false,
      liveCandle: tick1519,
      liveSource: "mt5",
      baseSource: "mt5",
      nowSec,
    });

    expect(r3.candles.length).toBe(2);
    expect(r3.candles[1]!.open).toBe(3762.08);
    expect(r3.candles[1]!.low).toBe(3761.8);
    expect(r3.candles[1]!.high).toBe(3762.08);
  });

  it("reconcileLiveStreamCandles ignores cross-source live ticks (e.g. Gate vs MT5) so wicks are never combined", () => {
    const baseCandles = normalizeBaseCandles(
      [{ time: t1518, open: 3633.6, high: 3637.1, low: 3632.8, close: 3635.5 }],
      "m5",
      "XAUUSD",
      nowSec,
    );
    const buffer = new Map<number, BufferedLiveCandle>();
    const mt5Tick: LiveCandle = {
      symbol: "XAUUSD",
      timeframe: "m5",
      time: t1518,
      open: 3633.4,
      high: 3636.8,
      low: 3631.5, // Lower MT5 quote must NOT stretch Gate base bar low
      close: 3634.0,
      volume: 10,
      isClosed: false,
      timestamp: t1518 * 1000 + 30000,
      source: "mt5",
    };

    const res = reconcileLiveStreamCandles({
      baseCandles,
      incoming: [mt5Tick],
      buffer,
      prevSameBarOverlay: null,
      timeframe: "m5",
      symbol: "XAUUSD",
      isMarketClosed: false,
      chartLoading: false,
      liveCandle: mt5Tick,
      liveSource: "mt5",
      baseSource: "gate",
      nowSec,
    });

    expect(res.candles[0]!.low).toBe(3632.8);
    expect(res.candles[0]!.close).toBe(3635.5);
    expect(res.nextSameBarOverlay).toBeNull();
  });

  it("mergePrependedCandles supports 50k total budget and preserves contiguous older bars without gaps", () => {
    expect(INITIAL_SERIES_LIMIT + MAX_PREPENDED_BARS).toBe(50_000);

    const makeBar = (t: number) => ({
      time: t,
      open: 100,
      high: 101,
      low: 99,
      close: 100.5,
    });
    const prev = [makeBar(1000), makeBar(1060), makeBar(1120)];
    const incoming = [makeBar(820), makeBar(880), makeBar(940), makeBar(1000)];

    // When within cap, deduplicates overlap and keeps chronological order
    const r1 = mergePrependedCandles(prev, incoming, 10);
    expect(r1.reachedCap).toBe(false);
    expect(r1.merged.map((c) => c.time)).toEqual([820, 880, 940, 1000, 1060, 1120]);

    // When capped, preserves newest contiguous bars adjacent to base series and flags reachedCap
    const r2 = mergePrependedCandles(prev, incoming, 4);
    expect(r2.reachedCap).toBe(true);
    expect(r2.merged.map((c) => c.time)).toEqual([940, 1000, 1060, 1120]);
  });

  it("prefers UTC-grid H4 bars for Propr XYZ100 and keeps weekend ProprWs live updates", () => {
    const utc12 = Math.floor(Date.UTC(2026, 11, 14, 12, 0, 0) / 1000);
    const ny14 = Math.floor(Date.UTC(2026, 11, 14, 14, 0, 0) / 1000);
    // If a stale NY-grid 14:00Z bar ever appears after a Propr 12:00Z UTC bar, keep 12:00Z
    const deduped = normalizeBaseCandles(
      [
        { time: utc12, open: 26342, high: 26685, low: 26268, close: 26599.5 },
        { time: ny14, open: 26358, high: 26704, low: 26055, close: 26125.12 },
      ],
      "h4",
      "XYZ100",
      ny14 + 3600,
      "propr",
    );
    expect(deduped.length).toBe(1);
    expect(deduped[0]!.time).toBe(utc12);
    expect(deduped[0]!.close).toBe(26599.5);

    // Weekend ProprWs tick for XYZ100 must reconcile cleanly
    const satSec = Math.floor(Date.UTC(2026, 11, 12, 16, 0, 0) / 1000);
    const buffer = new Map<number, BufferedLiveCandle>();
    const liveSat: LiveCandle = {
      symbol: "XYZ100",
      timeframe: "h4",
      time: satSec,
      open: 26400,
      high: 26406,
      low: 26371,
      close: 26387,
      volume: 234,
      isClosed: false,
      timestamp: satSec * 1000 + 5000,
      source: "propr-ws",
    };
    const res = reconcileLiveStreamCandles({
      baseCandles: [
        { time: satSec - 14400, open: 26358, high: 26416, low: 26346, close: 26399 },
      ],
      incoming: [liveSat],
      buffer,
      prevSameBarOverlay: null,
      timeframe: "h4",
      symbol: "XYZ100",
      isMarketClosed: false,
      chartLoading: false,
      liveCandle: liveSat,
      liveSource: "propr-ws",
      baseSource: "propr",
      nowSec: satSec + 300,
    });
    expect(res.candles.length).toBe(2);
    expect(res.candles[1]!.time).toBe(satSec);
    expect(res.candles[1]!.close).toBe(26387);
  });

  it("resolveEffectiveFreshness downgrades stale LIVE state to DISCONNECTED when SSE disconnects", () => {
    const live = {
      status: "LIVE" as const,
      vendorTsMs: 1_797_249_599_760,
      serverRxMs: 1_797_249_599_800,
      ageMs: 240,
      ageBasis: "vendor_ts" as const,
    };

    const disconnected = resolveEffectiveFreshness({
      rawFreshness: live,
      isLiveConnected: false,
      isMarketClosed: false,
    });
    expect(disconnected).toEqual({
      status: "DISCONNECTED",
      vendorTsMs: null,
      serverRxMs: null,
      ageMs: null,
      ageBasis: "none",
    });

    const connected = resolveEffectiveFreshness({
      rawFreshness: live,
      isLiveConnected: true,
      isMarketClosed: false,
    });
    expect(connected).toEqual(live);
  });

  it("resolveEffectiveFreshness preserves MARKET_CLOSED freshness and strips live metrics in REPLAY", () => {
    const closedFreshness = {
      status: "MARKET_CLOSED" as const,
      vendorTsMs: null,
      serverRxMs: 1_797_249_500_000,
      ageMs: 100_000,
      ageBasis: "server_rx" as const,
    };

    expect(
      resolveEffectiveFreshness({
        rawFreshness: closedFreshness,
        isLiveConnected: false,
        isMarketClosed: true,
      }),
    ).toEqual(closedFreshness);

    expect(
      resolveEffectiveFreshness({
        rawFreshness: {
          status: "LIVE",
          vendorTsMs: 1_797_249_599_760,
          serverRxMs: 1_797_249_599_800,
          ageMs: 240,
          ageBasis: "vendor_ts",
        },
        isLiveConnected: true,
        isMarketClosed: false,
        isReplayActive: true,
      }),
    ).toEqual({
      status: "REPLAY",
      vendorTsMs: null,
      serverRxMs: null,
      ageMs: null,
      ageBasis: "none",
    });
  });

  it("canonicalizeSeriesUrl normalizes symbol/timeframe casing and param order", () => {
    expect(canonicalizeSeriesUrl("xauusd", "H1", "gate", INITIAL_SERIES_LIMIT)).toBe(
      canonicalizeSeriesUrl("XAUUSD", "h1", "gate", INITIAL_SERIES_LIMIT),
    );
    expect(canonicalizeSeriesUrl("eurusd", "15m", "MT5", 500)).toBe(
      "/api/desk/series?symbol=EURUSD&timeframe=m15&source=mt5&limit=500",
    );
  });

  it("coalescedBypassFetch deduplicates concurrent bypass requests and enforces 15s cooldown", async () => {
    let calls = 0;
    let resolveFetch!: (res: Response) => void;
    const fakeFetch = () => {
      calls += 1;
      return new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      });
    };

    const url = canonicalizeSeriesUrl("XAUUSD", "h1", "gate", 500);
    const p1 = coalescedBypassFetch(url, fakeFetch, { nowMs: 1_000 });
    const p2 = coalescedBypassFetch(url, fakeFetch, { nowMs: 1_100 });
    expect(calls).toBe(1);

    resolveFetch(
      new Response(JSON.stringify({ symbol: "XAUUSD", timeframe: "h1" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1?.symbol).toBe("XAUUSD");
    expect(r2?.symbol).toBe("XAUUSD");

    // Within 15s cooldown -> suppressed (no extra fetch)
    const r3 = await coalescedBypassFetch(url, fakeFetch, { nowMs: 10_000 });
    expect(r3).toBeNull();
    expect(calls).toBe(1);

    // After 15s cooldown -> allowed again
    const p4 = coalescedBypassFetch(url, fakeFetch, { nowMs: 17_000 });
    expect(calls).toBe(2);
    resolveFetch(
      new Response(JSON.stringify({ symbol: "XAUUSD", timeframe: "h1" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    const r4 = await p4;
    expect(r4?.symbol).toBe("XAUUSD");
  });
});

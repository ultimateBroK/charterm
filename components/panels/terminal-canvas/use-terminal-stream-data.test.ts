import { describe, expect, it } from "bun:test";
import {
  normalizeBaseCandles,
  reconcileLiveStreamCandles,
  type BufferedLiveCandle,
  type SameBarOverlayState,
} from "./use-terminal-stream-data";
import type { LiveCandle } from "@/lib/forex/candle-aggregator";

describe("use-terminal-stream-data candle continuity", () => {
  const t1518 = Math.floor(Date.UTC(2026, 10, 18, 8, 18, 0) / 1000);
  const t1519 = t1518 + 60;
  const nowSec = t1519 + 120;

  it("normalizeBaseCandles anchors consecutive open-market bars to prior close while preserving closed-market gaps", () => {
    const fridayClose = Math.floor(Date.UTC(2026, 10, 13, 21, 0, 0) / 1000);
    const sundayOpen = Math.floor(Date.UTC(2026, 10, 15, 23, 0, 0) / 1000);

    const normalized = normalizeBaseCandles(
      [
        { time: fridayClose, open: 3740, high: 3745, low: 3738, close: 3742 },
        // Weekend gap -> must preserve gap open
        { time: sundayOpen, open: 3755, high: 3760, low: 3754, close: 3758 },
        // Consecutive active bar with slipped open -> must anchor to 3758
        { time: sundayOpen + 60, open: 3762.08, high: 3762.08, low: 3761.5, close: 3762.08 },
      ],
      "m1",
      "XAUUSD",
      sundayOpen + 300,
    );

    expect(normalized.length).toBe(3);
    expect(normalized[1]!.open).toBe(3755);
    expect(normalized[2]!.open).toBe(3758);
    expect(normalized[2]!.low).toBe(3758);
    expect(normalized[2]!.high).toBe(3762.08);
    expect(normalized[2]!.close).toBe(3762.08);
  });

  it("reconcileLiveStreamCandles persists sameBarOverlay across minute rollover and anchors new bar to live close", () => {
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
      nowSec,
    });
    prevOverlay = r1.nextSameBarOverlay;
    expect(r1.candles[0]!.close).toBe(3761.6);

    // Frame 2 (15:19:01): only 15:19 arrives with slipped open 3762.08 (15:18 is NOT in incoming)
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
      nowSec,
    });

    expect(r2.candles.length).toBe(2);
    // 15:18 must retain its live 3761.60 close instead of snapping back to 3761.0
    expect(r2.candles[0]!.close).toBe(3761.6);
    // 15:19 must open at 3761.60 instead of detaching at 3762.08
    expect(r2.candles[1]!.open).toBe(3761.6);
    expect(r2.candles[1]!.low).toBe(3761.6);
    expect(r2.candles[1]!.high).toBe(3762.08);
    expect(r2.candles[1]!.close).toBe(3762.08);

    // Frame 3 (15:19:05): series refetches with 15:19 now in baseCandles (slipped open 3762.08)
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
      nowSec,
    });

    expect(r3.candles.length).toBe(2);
    expect(r3.candles[1]!.open).toBe(3761.6);
    expect(r3.candles[1]!.low).toBe(3761.6);
    expect(r3.candles[1]!.high).toBe(3762.08);
  });
});

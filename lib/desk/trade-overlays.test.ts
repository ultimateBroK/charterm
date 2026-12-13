import { describe, expect, it, beforeEach } from "bun:test";
import {
  parseMt5TimeToUtcMs,
  findMatchingCandle,
  findMatchingCandleTime,
  buildTradeOverlays,
  loadTradeOverlayPrefs,
  matchesNewsPriority,
  saveTradeOverlayPrefs,
  DEFAULT_TRADE_OVERLAY_CONFIG,
  TRADE_OVERLAY_PREF_KEY,
  normalizeMt5Symbol,
  isMatchingSymbol,
  detectBrokerOffsetHours,
} from "./trade-overlays";
import type { TradingCandle } from "@/lib/charts/types";
import type { Mt5Position, Mt5HistoryTrade } from "@/lib/mt5/types";

// ── Minimal browser env polyfill (Map-backed localStorage) ────────────────
class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string): string | null {
    return this.m.has(k) ? this.m.get(k)! : null;
  }
  setItem(k: string, v: string): void {
    this.m.set(k, String(v));
  }
  removeItem(k: string): void {
    this.m.delete(k);
  }
  clear(): void {
    this.m.clear();
  }
}

const g = globalThis as unknown as {
  window?: { localStorage?: MemoryStorage };
  localStorage?: MemoryStorage;
};

function installBrowserEnv(): MemoryStorage {
  const storage = new MemoryStorage();
  g.localStorage = storage;
  g.window = { localStorage: storage };
  return storage;
}

function tearDownBrowserEnv(): void {
  delete g.window;
  delete g.localStorage;
}
import { afterEach } from "bun:test";

// Mock candles: 5-minute bars starting at 2025-02-26 12:00:00 UTC (1740571200)
const baseTime = 1740571200; // 2025-02-26T12:00:00Z
const mockCandles: TradingCandle[] = [
  { time: baseTime, open: 2900, high: 2910, low: 2895, close: 2905 },
  { time: baseTime + 300, open: 2905, high: 2920, low: 2900, close: 2915 },
  { time: baseTime + 600, open: 2915, high: 2925, low: 2910, close: 2920 },
  { time: baseTime + 900, open: 2920, high: 2930, low: 2915, close: 2925 },
  { time: baseTime + 1200, open: 2925, high: 2935, low: 2920, close: 2930 },
];
describe("normalizeMt5Symbol & isMatchingSymbol", () => {
  it("strips broker suffixes like .x, .m, .raw, etc.", () => {
    expect(normalizeMt5Symbol("XAUUSD.x")).toBe("XAUUSD");
    expect(normalizeMt5Symbol("XAUUSD.m")).toBe("XAUUSD");
    expect(normalizeMt5Symbol("XAUUSD.raw")).toBe("XAUUSD");
    expect(normalizeMt5Symbol("XAUUSDm")).toBe("XAUUSD");
    expect(normalizeMt5Symbol("EURUSD.x")).toBe("EURUSD");
    expect(normalizeMt5Symbol("BTCUSDT")).toBe("BTCUSD");
  });

  it("resolves symbol aliases", () => {
    expect(normalizeMt5Symbol("GOLD")).toBe("XAUUSD");
    expect(normalizeMt5Symbol("SILVER")).toBe("XAGUSD");
    expect(normalizeMt5Symbol("OIL")).toBe("XTIUSD");
  });

  it("matches broker symbols with chart symbols bidirectionally", () => {
    expect(isMatchingSymbol("XAUUSD.x", "XAUUSD")).toBe(true);
    expect(isMatchingSymbol("XAUUSD", "XAUUSD.x")).toBe(true);
    expect(isMatchingSymbol("GOLD", "XAUUSD")).toBe(true);
    expect(isMatchingSymbol("EURUSD.m", "EURUSD")).toBe(true);
    expect(isMatchingSymbol("EURUSD", "GBPUSD")).toBe(false);
  });
});


describe("parseMt5TimeToUtcMs", () => {
  it("handles null, undefined, empty string", () => {
    expect(parseMt5TimeToUtcMs(null)).toBeNull();
    expect(parseMt5TimeToUtcMs(undefined)).toBeNull();
    expect(parseMt5TimeToUtcMs("")).toBeNull();
    expect(parseMt5TimeToUtcMs("   ")).toBeNull();
  });

  it("handles numeric epoch seconds and milliseconds", () => {
    const sec = 1740571200;
    expect(parseMt5TimeToUtcMs(sec)).toBe(sec * 1000);
    expect(parseMt5TimeToUtcMs(String(sec))).toBe(sec * 1000);

    const ms = 1740571200000;
    expect(parseMt5TimeToUtcMs(ms)).toBe(ms);
    expect(parseMt5TimeToUtcMs(String(ms))).toBe(ms);
  });

  it("handles ISO strings with Z or timezone offsets", () => {
    const isoUtc = "2025-02-26T12:00:00Z";
    expect(parseMt5TimeToUtcMs(isoUtc)).toBe(1740571200000);

    const isoOffset = "2025-02-26T19:00:00+07:00";
    expect(parseMt5TimeToUtcMs(isoOffset)).toBe(1740571200000);
  });

  it("handles MT5 broker string matching candle with price range", () => {
    // 12:05 UTC corresponds to 15:05 MT5 broker time (UTC+3)
    // Candle at baseTime + 300 has low 2900, high 2920
    const brokerStr = "2025.02.26 15:05:30";
    const parsed = parseMt5TimeToUtcMs(brokerStr, mockCandles, 2910);
    expect(parsed).not.toBeNull();
    const parsedSec = Math.floor(parsed! / 1000);
    expect(parsedSec).toBeGreaterThanOrEqual(baseTime + 300);
    expect(parsedSec).toBeLessThan(baseTime + 600);
  });

  it("falls back to UTC+3 for MT5 broker string if no price provided", () => {
    // 2025-02-26 15:00:00 - 3h = 12:00:00 UTC
    const brokerStr = "2025.02.26 15:00:00";
    const parsed = parseMt5TimeToUtcMs(brokerStr);
    expect(parsed).toBe(Date.UTC(2025, 1, 26, 12, 0, 0));
  });
});

describe("findMatchingCandle and findMatchingCandleTime", () => {
  it("returns null if candles array is empty", () => {
    expect(findMatchingCandle("2025-02-26T12:00:00Z", [])).toBeNull();
    expect(findMatchingCandleTime("2025-02-26T12:00:00Z", [])).toBeNull();
  });

  it("detects timestamp before chart boundary", () => {
    const earlyTime = "2025-02-26T11:00:00Z"; // 1 hour before baseTime
    const match = findMatchingCandle(earlyTime, mockCandles);
    expect(match).not.toBeNull();
    expect(match?.isBeforeChart).toBe(true);
    expect(match?.candle.time).toBe(mockCandles[0].time);
  });

  it("matches the exact candle enclosing timestamp", () => {
    // baseTime + 450 is inside candle 1 (baseTime + 300 to baseTime + 600)
    const midTime = new Date((baseTime + 450) * 1000).toISOString();
    const match = findMatchingCandle(midTime, mockCandles);
    expect(match).not.toBeNull();
    expect(match?.index).toBe(1);
    expect(match?.candle.time).toBe(baseTime + 300);
    expect(match?.isBeforeChart).toBeFalsy();
  });

  it("matches the last candle when timestamp is at or after last candle", () => {
    const lateTime = new Date((baseTime + 2000) * 1000).toISOString();
    const match = findMatchingCandle(lateTime, mockCandles);
    expect(match).not.toBeNull();
    expect(match?.index).toBe(mockCandles.length - 1);
    expect(match?.isAfterChart).toBe(true);
  });
});

describe("buildTradeOverlays - Open Positions", () => {
  const positions: Mt5Position[] = [
    {
      ticket: 101,
      symbol: "XAUUSD",
      type: "BUY",
      volume: 0.5,
      openPrice: 2905.5,
      currentPrice: 2915.0,
      sl: 2895.0,
      tp: 2930.0,
      profit: 475.0,
      swap: -2.5,
      commission: -5.0,
      openTime: new Date((baseTime + 350) * 1000).toISOString(),
    },
    {
      ticket: 102,
      symbol: "EURUSD",
      type: "SELL",
      volume: 1.0,
      openPrice: 1.085,
      currentPrice: 1.082,
      sl: 1.09,
      tp: 1.075,
      profit: 300.0,
      swap: 0,
      commission: -6.0,
      openTime: new Date((baseTime + 650) * 1000).toISOString(),
    },
  ];

  it("filters positions by symbol (case-insensitive) and creates right-anchored SL/TP/Entry rays", () => {
    // Default entryStyle is "ray" -> Entry, SL, TP as right-anchored segments
    const resRay = buildTradeOverlays({
      positions,
      symbol: "xauusd",
      candles: mockCandles,
    });
    expect(resRay.openPositionsCount).toBe(1);
    expect(resRay.levels.length).toBe(0);
    const slSeg = resRay.segments.find((s) => s.id === "pos-sl-101");
    const tpSeg = resRay.segments.find((s) => s.id === "pos-tp-101");
    const entrySeg = resRay.segments.find((s) => s.id === "pos-ray-101");
    expect(entrySeg?.labelLane).toBe("position");
    expect(slSeg?.label).toBe("SL (-10.50 pts)");
    expect(slSeg?.extend).toBe("right");
    expect(slSeg?.labelPosition).toBe("right");
    expect(slSeg?.labelLane).toBe("position");
    expect(tpSeg?.label).toBe("TP (+24.50 pts)");
    expect(tpSeg?.extend).toBe("right");
    expect(tpSeg?.labelPosition).toBe("right");
    expect(tpSeg?.labelLane).toBe("position");

    // Detailed mode includes ticket and exact SL/TP prices
    const resDetailed = buildTradeOverlays({
      positions,
      symbol: "xauusd",
      candles: mockCandles,
      config: { density: "detailed" },
    });
    expect(resDetailed.segments.find((s) => s.id === "pos-sl-101")?.label).toContain(
      "SL #101 @2895.00 (-10.50 pts)",
    );
    expect(resDetailed.segments.find((s) => s.id === "pos-tp-101")?.label).toContain(
      "TP #101 @2930.00 (+24.50 pts)",
    );
  });

  it("generates entry marker and running ray segment for open position", () => {
    // Default sleek mode: text is undefined for sleek chart display
    const res = buildTradeOverlays({
      positions,
      symbol: "XAUUSD",
      candles: mockCandles,
    });

    expect(res.markers.length).toBe(1);
    expect(res.markers[0].shape).toBe("arrowUp");
    expect(res.markers[0].time).toBe(baseTime + 300);
    expect(res.markers[0].text).toBeUndefined();

    // Detailed mode: text contains type and volume
    const resDetailed = buildTradeOverlays({
      positions,
      symbol: "XAUUSD",
      candles: mockCandles,
      config: { density: "detailed" },
    });
    expect(resDetailed.markers[0].text).toBe("BUY 0.50L");

    expect(res.segments.length).toBe(3);
    const seg = res.segments.find((s) => s.id === "pos-ray-101")!;
    expect(seg).toBeDefined();
    expect(seg.t1).toBe(baseTime + 300);
    expect(seg.t2).toBe(mockCandles[mockCandles.length - 1].time);
    expect(seg.y1).toBe(2905.5);
    expect(seg.y2).toBe(2905.5);
    expect(seg.lineStyle).toBe("dashed");
    expect(seg.endpoint).toBe("circle");
    expect(seg.extend).toBe("right");
    expect(seg.labelPosition).toBe("right");
    expect(seg.label).toBe("BUY 0.50L • +$475.00");
    expect(
      resDetailed.segments.find((s) => s.id === "pos-ray-101")?.label,
    ).toContain("BUY #101 (0.50L) @ 2905.50 (+$475.00)");
  });

  it("respects showSlTp configuration", () => {
    const resNoSlTp = buildTradeOverlays({
      positions,
      symbol: "XAUUSD",
      candles: mockCandles,
      config: { showSlTp: false },
    });
    expect(resNoSlTp.levels.length).toBe(0);
    expect(resNoSlTp.segments.some((s) => s.id.startsWith("pos-sl-"))).toBe(false);
    expect(resNoSlTp.segments.some((s) => s.id.startsWith("pos-tp-"))).toBe(false);
  });

  it("handles compact density with clean markers and labels", () => {
    const resCompact = buildTradeOverlays({
      positions,
      symbol: "XAUUSD",
      candles: mockCandles,
      config: { density: "compact" },
    });
    expect(resCompact.markers[0].text).toBeUndefined();
    expect(resCompact.segments.find((s) => s.id === "pos-ray-101")?.label).toBeUndefined();
    expect(resCompact.segments.find((s) => s.id === "pos-sl-101")?.label).toBe("SL");
    expect(resCompact.segments.find((s) => s.id === "pos-tp-101")?.label).toBe("TP");
  });

  it("handles position opened before first candle by extending ray both left and right", () => {
    const earlyPos: Mt5Position[] = [
      {
        ticket: 99,
        symbol: "XAUUSD",
        type: "SELL",
        volume: 0.2,
        openPrice: 2950.0,
        currentPrice: 2915.0,
        sl: 2965.0,
        tp: 2880.0,
        profit: 700.0,
        swap: 0,
        commission: 0,
        openTime: new Date((baseTime - 3600) * 1000).toISOString(),
      },
    ];

    const res = buildTradeOverlays({
      positions: earlyPos,
      symbol: "XAUUSD",
      candles: mockCandles,
    });

    // Marker on bar cannot be placed before chart start, so markers is 0
    expect(res.markers.length).toBe(0);
    // Entry ray extends both left (origin before chart) and right (badge pinned right)
    expect(res.segments.length).toBe(3);
    const entryRay = res.segments.find((s) => s.id === "pos-ray-99")!;
    expect(entryRay.extend).toBe("both");
    expect(entryRay.t1).toBe(mockCandles[0].time);
  });

  it("omits positions when showPositions is false", () => {
    const res = buildTradeOverlays({
      positions,
      symbol: "XAUUSD",
      candles: mockCandles,
      config: { showPositions: false },
    });

    expect(res.levels.length).toBe(0);
    expect(res.markers.length).toBe(0);
    expect(res.segments.length).toBe(0);
    expect(res.openPositionsCount).toBe(1);
  });
});

describe("buildTradeOverlays - Closed History Trades", () => {
  const history: Mt5HistoryTrade[] = [
    {
      ticket: 201,
      symbol: "XAUUSD",
      type: "BUY",
      volume: 0.2,
      openPrice: 2902.0,
      closePrice: 2918.0,
      profit: 320.0,
      swap: -2.0,
      commission: -4.0,
      openTime: new Date((baseTime + 100) * 1000).toISOString(),
      closeTime: new Date((baseTime + 700) * 1000).toISOString(),
    },
    {
      ticket: 202,
      symbol: "XAUUSD",
      type: "SELL",
      volume: 0.1,
      openPrice: 2922.0,
      closePrice: 2928.0,
      profit: -60.0,
      swap: 0,
      commission: -2.0,
      openTime: new Date((baseTime + 750) * 1000).toISOString(),
      closeTime: new Date((baseTime + 1050) * 1000).toISOString(),
    },
    {
      ticket: 203,
      symbol: "XAUUSD",
      type: "BUY",
      volume: 0.1,
      openPrice: 2850.0,
      closePrice: 2860.0,
      profit: 100.0,
      swap: 0,
      commission: 0,
      // Both open and close before mock candles
      openTime: new Date((baseTime - 7200) * 1000).toISOString(),
      closeTime: new Date((baseTime - 3600) * 1000).toISOString(),
    },
  ];

  it("filters history, generates entry/exit markers and trade segments", () => {
    const res = buildTradeOverlays({
      history,
      symbol: "XAUUSD",
      candles: mockCandles,
    });

    expect(res.historyTradesCount).toBe(3);
    // Ticket 203 closed before chart so it is excluded from markers/segments
    // Ticket 201: Win (net $314) -> Entry marker (cyan arrowUp) + Exit marker (green circle)
    // Ticket 202: Loss (net -$62) -> Entry marker (magenta arrowDown) + Exit marker (red square)
    expect(res.markers.length).toBe(4);

    // Segment connecting Entry to Exit
    expect(res.segments.length).toBe(2);
    const winSeg = res.segments.find((s) => s.id === "hist-seg-201");
    expect(winSeg).toBeDefined();
    expect(winSeg?.y1).toBe(2902.0);
    expect(winSeg?.y2).toBe(2918.0);
    expect(winSeg?.lineStyle).toBe("dashed");
    expect(winSeg?.endpoint).toBe("none");
    expect(winSeg?.labelPosition).toBe("right");
    expect(winSeg?.labelBgColor).toBe("rgba(6, 78, 59, 0.9)");
    expect(winSeg?.labelColor).toBe("#10b981");
    expect(winSeg?.label).toContain("+$314.00");

    const lossSeg = res.segments.find((s) => s.id === "hist-seg-202");
    expect(lossSeg).toBeDefined();
    expect(lossSeg?.lineStyle).toBe("dashed");
    expect(lossSeg?.endpoint).toBe("none");
    expect(lossSeg?.labelPosition).toBe("right");
    expect(lossSeg?.labelBgColor).toBe("rgba(136, 19, 55, 0.9)");
    expect(lossSeg?.labelColor).toBe("#f43f5e");
    expect(lossSeg?.label).toContain("-$62.00");
  });

  it("respects historyLimit when positive, and renders all when 0 or default", () => {
    const resLimited = buildTradeOverlays({
      history,
      symbol: "XAUUSD",
      candles: mockCandles,
      config: { historyLimit: 1 },
    });

    // Only newest history trade (ticket 202, closed at baseTime + 1050)
    expect(resLimited.segments.length).toBe(1);
    expect(resLimited.segments[0].id).toBe("hist-seg-202");

    const resUnlimited = buildTradeOverlays({
      history,
      symbol: "XAUUSD",
      candles: mockCandles,
      config: { historyLimit: 0 },
    });

    // Both ticket 201 and 202 rendered (ticket 203 is before chart start)
    expect(resUnlimited.segments.length).toBe(2);
    expect(resUnlimited.segments.map((s) => s.id)).toEqual(["hist-seg-202", "hist-seg-201"]);
  });

  it("renders all trades beyond 10 when historyLimit is 0 (default)", () => {
    // Generate 15 closed trades within the mock candle range
    const manyHistory: Mt5HistoryTrade[] = Array.from({ length: 15 }, (_, i) => ({
      ticket: 300 + i,
      symbol: "XAUUSD",
      type: "BUY" as const,
      volume: 0.1,
      openPrice: 2900 + i,
      closePrice: 2905 + i,
      profit: 50,
      swap: 0,
      commission: 0,
      openTime: new Date((baseTime + 10 + i * 10) * 1000).toISOString(),
      closeTime: new Date((baseTime + 50 + i * 10) * 1000).toISOString(),
    }));

    const res = buildTradeOverlays({
      history: manyHistory,
      symbol: "XAUUSD",
      candles: mockCandles,
      config: DEFAULT_TRADE_OVERLAY_CONFIG,
    });

    // All 15 trades should be rendered as segments (no artificial 10 limit)
    expect(res.segments.length).toBe(15);
    expect(res.historyTradesCount).toBe(15);
  });

  it("omits history when showHistory is false", () => {
    const res = buildTradeOverlays({
      history,
      symbol: "XAUUSD",
      candles: mockCandles,
      config: { showHistory: false },
    });

    expect(res.markers.length).toBe(0);
    expect(res.segments.length).toBe(0);
    expect(res.historyTradesCount).toBe(3);
  });

  it("omits lines when showHistoryLines is false", () => {
    const res = buildTradeOverlays({
      history,
      symbol: "XAUUSD",
      candles: mockCandles,
      config: { showHistoryLines: false },
    });

    // Markers still present
    expect(res.markers.length).toBe(4);
    // Segments omitted
    expect(res.segments.length).toBe(0);
  });

  it("omits pnl label when showHistoryPnlLabel is false and uses hover visibility in sleek mode", () => {
    const resSleek = buildTradeOverlays({
      history,
      symbol: "XAUUSD",
      candles: mockCandles,
    });
    expect(resSleek.segments[0]?.labelVisibility).toBe("hover");

    const resDetailed = buildTradeOverlays({
      history,
      symbol: "XAUUSD",
      candles: mockCandles,
      config: { density: "detailed" },
    });
    expect(resDetailed.segments[0]?.labelVisibility).toBe("always");

    const res = buildTradeOverlays({
      history,
      symbol: "XAUUSD",
      candles: mockCandles,
      config: { showHistoryPnlLabel: false },
    });

    expect(res.segments.length).toBe(2);
    expect(res.segments[0].label).toBeUndefined();
  });

  it("does not jump old closed trade to the current candle when closeTime is outside visible chart range", () => {
    // Trade closed before the visible chart range (e.g. 1 hour before baseTime)
    const oldClosedTrade: Mt5HistoryTrade[] = [
      {
        ticket: 46275603,
        symbol: "XAUUSD",
        type: "SELL",
        volume: 0.04,
        openPrice: 2850.0,
        closePrice: 2860.0,
        profit: -40.0,
        swap: 0,
        commission: 0,
        // Open at baseTime - 7200, Close at baseTime - 3600 (both before chart)
        openTime: new Date((baseTime - 7200) * 1000).toISOString(),
        closeTime: new Date((baseTime - 3600) * 1000).toISOString(),
      },
    ];

    const res = buildTradeOverlays({
      history: oldClosedTrade,
      symbol: "XAUUSD",
      candles: mockCandles,
    });

    // Must be completely omitted — NOT clamped to lastCandle!
    expect(res.markers.length).toBe(0);
    expect(res.segments.length).toBe(0);
  });

  it("does not clamp future closed trade to lastCandle if after chart range", () => {
    // Trade with closeTime after the latest candle on chart
    const futureClosedTrade: Mt5HistoryTrade[] = [
      {
        ticket: 46275604,
        symbol: "XAUUSD",
        type: "BUY",
        volume: 0.1,
        openPrice: 2905.0,
        closePrice: 2925.0,
        profit: 200.0,
        openTime: new Date((baseTime + 300) * 1000).toISOString(),
        // Close at baseTime + 5000 (after mockCandles which ends at baseTime + 1200)
        closeTime: new Date((baseTime + 5000) * 1000).toISOString(),
      },
    ];

    const res = buildTradeOverlays({
      history: futureClosedTrade,
      symbol: "XAUUSD",
      candles: mockCandles,
    });

    // When closeTime is after chart, it must NOT pin the exit to lastCandle
    expect(res.segments.length).toBe(0);
    expect(res.markers.length).toBe(0);
  });

  it("enforces consistent broker server timezone offset for both openTime and closeTime", () => {
    // Naive MT5 broker date strings (e.g. UTC+3 broker time)
    // Open: 15:05 MT5 = 12:05 UTC (candle 1: baseTime + 300)
    // Close: 15:15 MT5 = 12:15 UTC (candle 3: baseTime + 900)
    const brokerTrade: Mt5HistoryTrade[] = [
      {
        ticket: 46275605,
        symbol: "XAUUSD",
        type: "BUY",
        volume: 0.05,
        openPrice: 2910.0,
        closePrice: 2922.0,
        profit: 60.0,
        openTime: "2025.02.26 15:05:00",
        closeTime: "2025.02.26 15:15:00",
      },
    ];

    const res = buildTradeOverlays({
      history: brokerTrade,
      symbol: "XAUUSD",
      candles: mockCandles,
    });

    expect(res.segments.length).toBe(1);
    const seg = res.segments[0];
    // Both openTime and closeTime MUST use the same broker offset (+3h)
    expect(seg.t1).toBe(baseTime + 300);
    expect(seg.t2).toBe(baseTime + 900);
    expect(seg.t1).toBeLessThanOrEqual(seg.t2);
  });

  it("detectBrokerOffsetHours avoids candidate offsets that cause future timestamp violations", () => {
    const nowSec = Math.floor(Date.now() / 1000);
    // A recent position opened 10 minutes ago in UTC+3 (so broker string is now + 3h)
    const nowD = new Date((nowSec + 3 * 3600 - 600) * 1000);
    const y = nowD.getUTCFullYear();
    const m = String(nowD.getUTCMonth() + 1).padStart(2, "0");
    const d = String(nowD.getUTCDate()).padStart(2, "0");
    const hh = String(nowD.getUTCHours()).padStart(2, "0");
    const mm = String(nowD.getUTCMinutes()).padStart(2, "0");
    const ss = String(nowD.getUTCSeconds()).padStart(2, "0");
    const brokerTimeStr = `${y}-${m}-${d}T${hh}:${mm}:${ss}`;

    const liveCandles: TradingCandle[] = [
      { time: nowSec - 1800, open: 4000, high: 4010, low: 3995, close: 4005 },
      { time: nowSec - 600, open: 4005, high: 4020, low: 4000, close: 4010 },
      { time: nowSec, open: 4010, high: 4015, low: 4005, close: 4012 },
    ];

    const pos: Mt5Position[] = [
      {
        ticket: 101,
        symbol: "XAUUSD",
        type: "BUY",
        volume: 0.1,
        openPrice: 4005.0,
        currentPrice: 4012.0,
        profit: 70,
        openTime: brokerTimeStr,
      },
    ];

    const offset = detectBrokerOffsetHours(pos, [], liveCandles);
    // Must be +3 (broker offset), and NOT 0, -5, or 7 which would project the trade into the future
    expect(offset).toBe(3);
  });

  it("detectBrokerOffsetHours matches Gold with adaptive 3.0 pts price tolerance", () => {
    const baseTimeSec = 1761825600; // Thursday 12:00 UTC
    const candles: TradingCandle[] = [
      {
        time: baseTimeSec,
        open: 2700,
        high: 2705,
        low: 2698,
        close: 2702,
      },
      {
        time: baseTimeSec + 900,
        open: 2702,
        high: 2708,
        low: 2701,
        close: 2706,
      },
    ];

    // Trade in MT5 broker time at baseTimeSec + 2 hours (EET UTC+2)
    // Open price is 2706.5 (1.5 pts higher than candle high of 2705, but within 3.0 pts tolerance)
    const pos: Mt5Position[] = [
      {
        ticket: 8881,
        symbol: "XAUUSD",
        type: "BUY",
        volume: 0.1,
        openPrice: 2706.5,
        currentPrice: 2710,
        profit: 35,
        openTime: new Date((baseTimeSec + 2 * 3600) * 1000).toISOString().replace("T", " ").replace("Z", ""),
      },
    ];

    const detected = detectBrokerOffsetHours(pos, [], candles, "XAUUSD");
    expect(detected).toBe(2);
  });

  it("buildTradeOverlays uses explicit brokerOffsetHours parameter without heuristic guessing", () => {
    const baseTimeSec = 1761825600;
    const candles: TradingCandle[] = [
      {
        time: baseTimeSec,
        open: 2700,
        high: 2705,
        low: 2698,
        close: 2702,
      },
    ];

    const pos: Mt5Position[] = [
      {
        ticket: 9991,
        symbol: "XAUUSD",
        type: "BUY",
        volume: 0.1,
        openPrice: 2700,
        currentPrice: 2710,
        profit: 100,
        openTime: new Date((baseTimeSec + 2 * 3600) * 1000).toISOString().replace("T", " ").replace("Z", ""),
      },
    ];

    const result = buildTradeOverlays({
      positions: pos,
      symbol: "XAUUSD",
      candles,
      brokerOffsetHours: 2,
    });

    // Position segment should be placed at baseTimeSec (brokerTime - 2h = baseTimeSec)
    const seg = result.segments.find((s) => s.id === "pos-ray-9991");
    expect(seg).toBeDefined();
    expect(seg?.t1).toBe(baseTimeSec);
  });

  it("buildTradeOverlays adaptively selects matching offset when preferredOffset misses candle price", () => {
    const baseTimeSec = 1761825600;
    // Candle at baseTimeSec has price 3965
    // Candle at baseTimeSec + 3600 has price 3900
    const candles: TradingCandle[] = [
      {
        time: baseTimeSec,
        open: 3964,
        high: 3967,
        low: 3963,
        close: 3965,
      },
      {
        time: baseTimeSec + 3600,
        open: 3900,
        high: 3905,
        low: 3895,
        close: 3902,
      },
    ];

    // Trade in MT5 recorded under UTC+3 (summer time):
    // Broker time string: baseTimeSec + 3h
    // If interpreted with preferredOffset=2 -> baseTimeSec + 1h (price 3900, MISMATCH for 3965)
    // If interpreted with matchingOffset=3 -> baseTimeSec (price 3965, PERFECT MATCH)
    const hist: Mt5HistoryTrade[] = [
      {
        ticket: 88771,
        symbol: "XAUUSD",
        type: "SELL",
        volume: 0.1,
        openPrice: 3965,
        closePrice: 3900,
        profit: 65,
        openTime: new Date((baseTimeSec + 3 * 3600) * 1000).toISOString().replace("T", " ").replace("Z", ""),
        closeTime: new Date((baseTimeSec + 3600 + 3 * 3600) * 1000).toISOString().replace("T", " ").replace("Z", ""),
      },
    ];

    const result = buildTradeOverlays({
      history: hist,
      symbol: "XAUUSD",
      candles,
      brokerOffsetHours: 2, // Runtime server offset (winter hint)
    });

    const seg = result.segments.find((s) => s.id === "hist-seg-88771");
    expect(seg).toBeDefined();
    // Must snap to baseTimeSec (offset 3) where price was 3965, not baseTimeSec + 3600 (offset 2)
    expect(seg?.t1).toBe(baseTimeSec);
    expect(seg?.t2).toBe(baseTimeSec + 3600);
  });
});
describe("loadTradeOverlayPrefs and saveTradeOverlayPrefs", () => {
  let storage: MemoryStorage;

  beforeEach(() => {
    storage = installBrowserEnv();
  });

  afterEach(() => {
    tearDownBrowserEnv();
  });

  it("returns default config when localStorage is empty", () => {
    const prefs = loadTradeOverlayPrefs();
    expect(prefs).toEqual(DEFAULT_TRADE_OVERLAY_CONFIG);
  });
  it("defaults historyLimit to 0 (unlimited)", () => {
    expect(DEFAULT_TRADE_OVERLAY_CONFIG.historyLimit).toBe(0);
    const prefs = loadTradeOverlayPrefs();
    expect(prefs.historyLimit).toBe(0);
  });

  it("allows saving historyLimit of 0", () => {
    saveTradeOverlayPrefs({ historyLimit: 0 });
    const loaded = loadTradeOverlayPrefs();
    expect(loaded.historyLimit).toBe(0);
  });

  it("returns default config when SSR (no window or storage)", () => {
    tearDownBrowserEnv();
    const prefs = loadTradeOverlayPrefs();
    expect(prefs).toEqual(DEFAULT_TRADE_OVERLAY_CONFIG);
    saveTradeOverlayPrefs({ showPositions: false }); // should not throw
  });

  it("saves and reloads custom preferences including showPositionHud", () => {
    saveTradeOverlayPrefs({
      showPositionHud: true,
      showPositions: false,
      historyLimit: 50,
      showHistoryPnlLabel: false,
    });

    const loaded = loadTradeOverlayPrefs();
    expect(loaded.showPositionHud).toBe(true);
    expect(loaded.showPositions).toBe(false);
    expect(loaded.showHistory).toBe(true); // preserved default
    expect(loaded.historyLimit).toBe(50);
    expect(loaded.showHistoryPnlLabel).toBe(false);
  });

  it("handles corrupted JSON gracefully", () => {
    storage.setItem(TRADE_OVERLAY_PREF_KEY, "{bad json");
    const loaded = loadTradeOverlayPrefs();
    expect(loaded).toEqual(DEFAULT_TRADE_OVERLAY_CONFIG);
  });
});

describe("buildTradeOverlays - Theme Awareness (Light & Dark)", () => {
  const baseTime = 1710000000;
  const mockCandles: TradingCandle[] = [
    { time: baseTime, open: 2900, high: 2920, low: 2895, close: 2910 },
    { time: baseTime + 60, open: 2910, high: 2925, low: 2905, close: 2918 },
  ];
  const positions: Mt5Position[] = [
    {
      ticket: 301,
      symbol: "XAUUSD",
      type: "BUY",
      volume: 0.5,
      openPrice: 2905.0,
      openTime: baseTime + 60,
      profit: 150.0,
      sl: 2890.0,
      tp: 2930.0,
    },
  ];
  const history: Mt5HistoryTrade[] = [
    {
      ticket: 401,
      symbol: "XAUUSD",
      type: "BUY",
      volume: 1.0,
      openPrice: 2902.0,
      closePrice: 2918.0,
      openTime: baseTime,
      closeTime: baseTime + 60,
      profit: 200.0,
    },
  ];

  it("adapts colors for light mode with high contrast", () => {
    const res = buildTradeOverlays({
      positions,
      history,
      symbol: "XAUUSD",
      candles: mockCandles,
      isDark: false,
    });

    // Open position ray in light mode has crisp profit-tinted badge and deep green text
    const posRay = res.segments.find((s) => s.id === "pos-ray-301");
    expect(posRay).toBeDefined();
    expect(posRay?.labelBgColor).toBe("rgba(240, 253, 244, 0.95)");
    expect(posRay?.labelBorderColor).toBe("rgba(5, 150, 105, 0.85)");
    expect(posRay?.labelColor).toBe("#047857");
    expect(posRay?.color).toBe("rgba(5, 150, 105, 0.85)");
    // History segment in light mode has crisp light green tint badge and deep green text
    const histSeg = res.segments.find((s) => s.id === "hist-seg-401");
    expect(histSeg).toBeDefined();
    expect(histSeg?.labelBgColor).toBe("rgba(240, 253, 244, 0.96)");
    expect(histSeg?.labelColor).toBe("#047857");

    // History entry marker is deep sky blue for high contrast against white
    const histMarker = res.markers.find((m) => m.time === baseTime && m.shape === "arrowUp");
    expect(histMarker).toBeDefined();
    expect(histMarker?.color).toBe("#0284c7");

    // Position entry marker is emerald for open position
    const posMarker = res.markers.find((m) => m.time === baseTime + 60 && m.shape === "arrowUp");
    expect(posMarker).toBeDefined();
    expect(posMarker?.color).toBe("#059669");
  });

  it("preserves vibrant luminous colors for dark mode", () => {
    const res = buildTradeOverlays({
      positions,
      history,
      symbol: "XAUUSD",
      candles: mockCandles,
      isDark: true,
    });

    const posRay = res.segments.find((s) => s.id === "pos-ray-301");
    expect(posRay?.labelBgColor).toBe("rgba(6, 78, 59, 0.85)");
    expect(posRay?.labelBorderColor).toBe("rgba(16, 185, 129, 0.8)");
    expect(posRay?.labelColor).toBe("#10b981");
    const histSeg = res.segments.find((s) => s.id === "hist-seg-401");
    expect(histSeg?.labelBgColor).toBe("rgba(6, 78, 59, 0.9)");
    expect(histSeg?.labelColor).toBe("#10b981");
  });

  it("renders positive profit as green and negative profit as red regardless of order type", () => {
    const sellProfit: Mt5Position = {
      ticket: 501,
      symbol: "XAUUSD",
      type: "SELL",
      volume: 0.04,
      openPrice: 2920.0,
      openTime: baseTime + 60,
      profit: 9.32,
    };
    const buyLoss: Mt5Position = {
      ticket: 502,
      symbol: "XAUUSD",
      type: "BUY",
      volume: 0.1,
      openPrice: 2925.0,
      openTime: baseTime + 60,
      profit: -15.50,
    };

    // Dark mode
    const resDark = buildTradeOverlays({
      positions: [sellProfit, buyLoss],
      symbol: "XAUUSD",
      candles: mockCandles,
      isDark: true,
      config: { entryStyle: "full" },
    });

    const sellRayDark = resDark.segments.find((s) => s.id === "pos-ray-501");
    expect(sellRayDark?.labelColor).toBe("#10b981");
    expect(sellRayDark?.labelBorderColor).toBe("rgba(16, 185, 129, 0.8)");
    expect(sellRayDark?.labelBgColor).toBe("rgba(6, 78, 59, 0.85)");
    // Line color itself preserves order direction
    expect(sellRayDark?.color).toBe("rgba(244, 63, 94, 0.75)");

    const buyRayDark = resDark.segments.find((s) => s.id === "pos-ray-502");
    expect(buyRayDark?.labelColor).toBe("#f43f5e");
    expect(buyRayDark?.labelBorderColor).toBe("rgba(244, 63, 94, 0.8)");
    expect(buyRayDark?.labelBgColor).toBe("rgba(136, 19, 55, 0.85)");
    expect(buyRayDark?.color).toBe("rgba(16, 185, 129, 0.75)");

    // Full entry level textColor matches PnL
    const sellLevelDark = resDark.levels.find((l) => l.title.includes("0.04L"));
    expect(sellLevelDark?.textColor).toBe("#10b981");
    const buyLevelDark = resDark.levels.find((l) => l.title.includes("0.10L"));
    expect(buyLevelDark?.textColor).toBe("#f43f5e");

    // Light mode
    const resLight = buildTradeOverlays({
      positions: [sellProfit, buyLoss],
      symbol: "XAUUSD",
      candles: mockCandles,
      isDark: false,
      config: { entryStyle: "full" },
    });

    const sellRayLight = resLight.segments.find((s) => s.id === "pos-ray-501");
    expect(sellRayLight?.labelColor).toBe("#047857");
    expect(sellRayLight?.labelBorderColor).toBe("rgba(5, 150, 105, 0.85)");
    expect(sellRayLight?.labelBgColor).toBe("rgba(240, 253, 244, 0.95)");

    const buyRayLight = resLight.segments.find((s) => s.id === "pos-ray-502");
    expect(buyRayLight?.labelColor).toBe("#b91c1c");
    expect(buyRayLight?.labelBorderColor).toBe("rgba(220, 38, 38, 0.85)");
    expect(buyRayLight?.labelBgColor).toBe("rgba(255, 241, 242, 0.95)");

    const sellLevelLight = resLight.levels.find((l) => l.title.includes("0.04L"));
    expect(sellLevelLight?.textColor).toBe("#047857");
    const buyLevelLight = resLight.levels.find((l) => l.title.includes("0.10L"));
    expect(buyLevelLight?.textColor).toBe("#b91c1c");
  });
});

describe("buildTradeOverlays - Timeframe Consistency", () => {
  it("extends open position ray right when position opened in the latest candle (e.g. H1/H4/D1)", () => {
    const h4Start = Math.floor(Date.now() / 1000) - 3 * 3600;
    const h4Candles: TradingCandle[] = [
      { time: h4Start - 8 * 3600, open: 2900, high: 2910, low: 2895, close: 2905 },
      { time: h4Start - 4 * 3600, open: 2905, high: 2915, low: 2900, close: 2910 },
      { time: h4Start, open: 2910, high: 2925, low: 2908, close: 2920 },
    ];
    const recentPos: Mt5Position = {
      ticket: 777,
      symbol: "XAUUSD",
      type: "BUY",
      volume: 0.5,
      openPrice: 2918.0,
      currentPrice: 2920.0,
      sl: 2905.0,
      tp: 2945.0,
      profit: 100.0,
      swap: 0,
      commission: 0,
      // Opened 2 hours after H4 candle open (still inside lastCandle)
      openTime: new Date((h4Start + 2 * 3600) * 1000).toISOString(),
    };

    const res = buildTradeOverlays({
      positions: [recentPos],
      symbol: "XAUUSD",
      candles: h4Candles,
    });

    const ray = res.segments.find((s) => s.id === "pos-ray-777");
    expect(ray).toBeDefined();
    expect(ray?.t1).toBe(h4Start);
    expect(ray?.t2).toBe(h4Start);
    // Must extend right instead of collapsing to a 0-px segment
    expect(ray?.extend).toBe("right");
  });

  it("matches MT5 server timestamps >1 hour inside current H4/D1 candle using candle span", () => {
    // H4 candles ending at a recent bar [08:00..12:00 UTC]
    const bar2Start = Math.floor(Date.now() / 14400_000) * 14400 - 14400;
    const h4Candles: TradingCandle[] = [
      { time: bar2Start - 2 * 14400, open: 2900, high: 2910, low: 2890, close: 2905 },
      { time: bar2Start - 14400, open: 2905, high: 2930, low: 2900, close: 2925 },
      { time: bar2Start, open: 2925, high: 2950, low: 2920, close: 2945 },
    ];
    // Trade 3.5 hours into bar2 (past the old hardcoded +3600s cap), broker offset -5h
    const tradeUtcMs = (bar2Start + 3.5 * 3600) * 1000;
    const srvDate = new Date(tradeUtcMs - 5 * 3600 * 1000);
    const pad = (n: number) => String(n).padStart(2, "0");
    const mt5Str = `${srvDate.getUTCFullYear()}.${pad(srvDate.getUTCMonth() + 1)}.${pad(srvDate.getUTCDate())} ${pad(srvDate.getUTCHours())}:${pad(srvDate.getUTCMinutes())}:00`;

    // Price 2948 only fits h4Candles[2] (high 2950); offsets 3,2,1,0 land in bar0/bar1 (high <= 2930)
    const parsedMs = parseMt5TimeToUtcMs(mt5Str, h4Candles, 2948, undefined, "XAUUSD");
    expect(parsedMs).toBe(tradeUtcMs);
  });

  it("estimates candle span robustly even when candles[0] and candles[1] cross a weekend gap", () => {
    const friBar = 1763154000; // Friday bar
    const monBar = friBar + 48 * 3600; // 48h weekend gap between bar 0 and bar 1
    const m15Candles: TradingCandle[] = [
      { time: friBar, open: 2900, high: 2905, low: 2895, close: 2902 },
      { time: monBar, open: 2903, high: 2910, low: 2900, close: 2908 },
      { time: monBar + 900, open: 2908, high: 2915, low: 2905, close: 2912 },
      { time: monBar + 1800, open: 2912, high: 2918, low: 2910, close: 2916 },
    ];
    // 2 hours after last M15 candle should be marked isAfterChart (not swallowed by 48h gap!)
    const futureAfterM15 = new Date((monBar + 1800 + 2 * 3600) * 1000).toISOString();
    const match = findMatchingCandle(futureAfterM15, m15Candles, 2916, 0, "XAUUSD");
    expect(match?.isAfterChart).toBe(true);
  });

  it("appends optional strategyTags to detailed segment and marker labels", () => {
    const baseTime = 1710000000;
    const mockCandles: TradingCandle[] = [
      { time: baseTime, open: 2900, high: 2920, low: 2895, close: 2910 },
      { time: baseTime + 60, open: 2910, high: 2925, low: 2905, close: 2918 },
    ];
    const history: Mt5HistoryTrade[] = [
      {
        ticket: 901,
        symbol: "XAUUSD",
        type: "SELL",
        volume: 0.04,
        openPrice: 2915,
        closePrice: 2900,
        openTime: baseTime,
        closeTime: baseTime + 60,
        profit: 60,
      },
    ];

    const res = buildTradeOverlays({
      history,
      symbol: "XAUUSD",
      candles: mockCandles,
      config: { density: "detailed" },
      strategyTags: { 901: { shortTag: "Sweep" } },
    });

    const seg = res.segments.find((s) => s.id === "hist-seg-901");
    expect(seg?.label).toContain("[Sweep]");
    const entryMarker = res.markers.find((m) => m.time === baseTime && m.shape === "arrowDown");
    expect(entryMarker?.text).toContain("[Sweep]");
  });

  it("matchesNewsPriority defaults to high-impact red news and supports medium_high and all", () => {
    expect(DEFAULT_TRADE_OVERLAY_CONFIG.showTimelineNews).toBe(true);
    expect(DEFAULT_TRADE_OVERLAY_CONFIG.showTimelineTrades).toBe(true);
    expect(DEFAULT_TRADE_OVERLAY_CONFIG.newsPriorityFilter).toBe("high");

    expect(matchesNewsPriority("high", "high")).toBe(true);
    expect(matchesNewsPriority("medium", "high")).toBe(false);
    expect(matchesNewsPriority("low", "high")).toBe(false);

    expect(matchesNewsPriority("high", "medium_high")).toBe(true);
    expect(matchesNewsPriority("medium", "medium_high")).toBe(true);
    expect(matchesNewsPriority("low", "medium_high")).toBe(false);

    expect(matchesNewsPriority("low", "all")).toBe(true);
  });

  it("tags open position markers with higher priority than closed history markers and softens sleek history lines", () => {
    const res = buildTradeOverlays({
      positions: [
        {
          ticket: 101,
          symbol: "XAUUSD",
          type: "BUY",
          volume: 0.1,
          openPrice: 2905,
          currentPrice: 2920,
          profit: 150,
          openTime: baseTime,
        },
      ],
      history: [
        {
          ticket: 202,
          symbol: "XAUUSD",
          type: "SELL",
          volume: 0.1,
          openPrice: 2915,
          closePrice: 2905,
          profit: 100,
          openTime: baseTime + 300,
          closeTime: baseTime + 600,
        },
      ],
      symbol: "XAUUSD",
      candles: mockCandles,
      config: { density: "sleek" },
      isDark: true,
    });

    const posMarker = res.markers.find((m) => m.kind === "position");
    const histMarkers = res.markers.filter((m) => m.kind === "history");
    expect(posMarker).toBeDefined();
    expect(histMarkers.length).toBe(2);
    expect((posMarker!.priority ?? 0)).toBeGreaterThan(histMarkers[0]!.priority ?? 0);
    const histSeg = res.segments.find((s) => s.id === "hist-seg-202");
    expect(histSeg?.color).toBe("rgba(16, 185, 129, 0.32)");
  });

  it("renders pending limit orders with dotted rays, hollow start circle, attached SL/TP, and toggle support", () => {
    const res = buildTradeOverlays({
      pendingOrders: [
        {
          id: "ord-1",
          symbol: "XAUUSD",
          side: "BUY",
          orderType: "limit",
          volume: 0.5,
          filledVolume: 0.1,
          price: 2890,
          sl: 2875,
          tp: 2940,
          timeInForce: "GTX",
          createdAt: new Date((baseTime + 350) * 1000).toISOString(),
        },
        {
          id: "ord-other",
          symbol: "EURUSD",
          side: "SELL",
          orderType: "limit",
          volume: 1,
          price: 1.09,
        },
      ],
      symbol: "XAUUSD",
      candles: mockCandles,
      isPropr: true,
      config: { density: "detailed" },
    });

    expect(res.pendingOrdersCount).toBe(1);
    const ray = res.segments.find((s) => s.id === "limit-ray-ord-1");
    const slRay = res.segments.find((s) => s.id === "limit-sl-ord-1");
    const tpRay = res.segments.find((s) => s.id === "limit-tp-ord-1");
    expect(ray).toBeDefined();
    expect(ray?.lineStyle).toBe("dotted");
    expect(ray?.endpointStart).toBe("hollow_circle");
    expect(ray?.labelLane).toBe("position");
    expect(ray?.t1).toBe(baseTime + 300);
    expect(ray?.label).toContain("BUY LIMIT [GTX] 0.1/0.5 GOLD • @2890.00 (-40.00 pts)");
    expect(slRay?.label).toBe("LIMIT SL @2875.00 (-15.00 pts)");
    expect(tpRay?.label).toBe("LIMIT TP @2940.00 (+50.00 pts)");

    // entryStyle: "full" adds horizontal level
    const resFull = buildTradeOverlays({
      pendingOrders: [
        {
          id: "ord-1",
          symbol: "XAUUSD",
          side: "SELL",
          orderType: "limit",
          volume: 1,
          price: 2950,
          reduceOnly: true,
        },
      ],
      symbol: "XAUUSD",
      candles: mockCandles,
      config: { entryStyle: "full" },
    });
    expect(resFull.levels).toHaveLength(1);
    expect(resFull.levels[0]?.title).toContain("SELL LIMIT [Reduce]");
    expect(resFull.levels[0]?.dashed).toBe(true);

    // showPendingOrders: false hides limit overlays
    const resHidden = buildTradeOverlays({
      pendingOrders: [
        {
          id: "ord-1",
          symbol: "XAUUSD",
          side: "BUY",
          orderType: "limit",
          volume: 1,
          price: 2890,
          sl: 2875,
          tp: 2940,
        },
      ],
      symbol: "XAUUSD",
      candles: mockCandles,
      config: { showPendingOrders: false },
    });
    expect(resHidden.segments.some((s) => s.id.startsWith("limit-"))).toBe(false);
    expect(resHidden.levels).toHaveLength(0);
  });
});

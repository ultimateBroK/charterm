import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildCleanLevels,
  buildCleanBoxes,
  buildCleanMarkers,
  buildCleanLines,
  buildCleanSegments,
  detectHistoricalPivotZones,
  formatKillzoneRange,
  isKillzoneVisibleTimeframe,
} from "./chart-cleaner";
import { PRESETS, type IndicatorVisibility } from "./indicator-profiles";
import type { TradingCandle } from "@/lib/charts/types";
import type { DeskIndicatorSuite } from "./types";

const OB_LIQ_VIS: IndicatorVisibility = { ...PRESETS.clean, ob: true, liq: true, breaks: true };
const KEY_LEVELS_VIS: IndicatorVisibility = { ...PRESETS.clean, liq: true, htf: true, kz: true, breaks: true };
const VWAP_VIS: IndicatorVisibility = { ...PRESETS.clean, vwap: true, breaks: true };
const PIVOTS_VIS: IndicatorVisibility = { ...PRESETS.clean, pp: true, breaks: true };

const sampleCandles: TradingCandle[] = [
  { time: 1710000000, open: 2150, high: 2160, low: 2145, close: 2155 },
  { time: 1710000060, open: 2155, high: 2165, low: 2150, close: 2160 },
  { time: 1710000120, open: 2160, high: 2170, low: 2158, close: 2168 },
  { time: 1710000180, open: 2168, high: 2175, low: 2162, close: 2165 },
  { time: 1710000240, open: 2165, high: 2180, low: 2160, close: 2172 },
];

const mockSuiteData: DeskIndicatorSuite = {
  vwap: {
    vwap: sampleCandles.map((c) => ({ time: c.time, value: 2162 })),
    upperBand: sampleCandles.map((c) => ({ time: c.time, value: 2175 })),
    lowerBand: sampleCandles.map((c) => ({ time: c.time, value: 2150 })),
  },
  ema: {
    ema89: sampleCandles.map((c) => ({ time: c.time, value: 2152 })),
  },
  smc: {
    bullObs: [
      {
        top: 2155,
        bottom: 2148,
        mid: 2151.5,
        startTime: 1710000000,
        endTime: 1710000240,
        isBull: true,
        isBreaker: false,
        mitigated: false,
      },
    ],
    bearObs: [],
    bullBbs: [],
    bearBbs: [
      {
        top: 2185,
        bottom: 2178,
        mid: 2181.5,
        startTime: 1710000000,
        endTime: 1710000240,
        isBull: false,
        isBreaker: true,
        mitigated: false,
      },
    ],
  },
  htf: {
    pdh: 2175,
    pdl: 2140,
    d2High: 2180,
    d2Low: 2135,
    pwh: 2200,
    pwl: 2120,
  },
  killzones: [
    {
      name: "London",
      startTime: 1710000000,
      endTime: 1710000180,
      high: 2175,
      low: 2150,
      range: 25,
    },
  ],
  mtfDashboard: {
    bullCount: 8,
    totalCount: 10,
    scorePct: 80,
    ratingText: "SIÊU TĂNG (80%)",
    ratingColor: "#00E676",
    ratingBg: "#133816",
    isHighConfluence: true,
    timeframes: [],
    ema89Trend: {
      emaValue: 2152,
      lastPrice: 2172,
      isAbove: true,
      diffPct: 0.93,
    },
  },
};

describe("Chart Cleaner Suite", () => {
  describe("buildCleanLevels", () => {
    it("returns empty levels (HTF key levels are now right rays in buildCleanSegments)", () => {
      const levels = buildCleanLevels({
        suite: mockSuiteData,
        indicators: KEY_LEVELS_VIS,
      });
      assert.equal(levels.length, 0);
    });
  });

  describe("buildCleanBoxes", () => {
    it("returns empty boxes for clean preset", () => {
      const boxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: PRESETS.clean,
        candles: sampleCandles,
      });
      assert.equal(boxes.length, 0);
    });

    it("renders SMC OB and BB boxes with 50% Mean Threshold in smc_blocks preset", () => {
      const boxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: OB_LIQ_VIS,
        candles: sampleCandles,
      });
      assert.equal(boxes.length, 2);
      const ob = boxes.find((b) => b.kind === "ob");
      const bb = boxes.find((b) => b.kind === "breaker");
      assert.ok(ob && bb);
      assert.equal(ob.midline, true);
      assert.equal(ob.midlineLabel, "50% MT");
      assert.equal(ob.extendRight, false);
      assert.equal(bb.extendRight, false);
      assert.equal(bb.borderStyle, "dashed");
      assert.notEqual(bb.dashed, true);
    });

    it("deduplicates overlapping same-side OB and BB zones to avoid visual clutter", () => {
      const overlappingSuite: DeskIndicatorSuite = {
        ...mockSuiteData,
        smc: {
          bullObs: [],
          bullBbs: [],
          bearObs: [
            {
              top: 3756.0,
              bottom: 3754.2,
              mid: 3755.1,
              startTime: 1710000180,
              endTime: 1710000240,
              isBull: false,
              isBreaker: false,
              mitigated: false,
            },
          ],
          bearBbs: [
            {
              top: 3755.1,
              bottom: 3753.6,
              mid: 3754.35,
              startTime: 1710000060,
              endTime: 1710000240,
              isBull: false,
              isBreaker: true,
              mitigated: false,
            },
            {
              top: 3775.0,
              bottom: 3772.0,
              mid: 3773.5,
              startTime: 1710000000,
              endTime: 1710000240,
              isBull: false,
              isBreaker: true,
              mitigated: false,
            },
          ],
        },
      };

      const boxes = buildCleanBoxes({
        suite: overlappingSuite,
        indicators: OB_LIQ_VIS,
        candles: sampleCandles,
      });

      // Overlapping older -BB (3753.6..3755.1) suppressed in favor of newer -OB (3754.2..3756.0); distant -BB kept
      assert.equal(boxes.length, 2);
      assert.ok(boxes.some((b) => b.kind === "ob" && b.top === 3756.0));
      assert.ok(boxes.some((b) => b.kind === "breaker" && b.top === 3775.0));
    });

    it("caps same-side OB/BB density, differentiates mitigated OBs, and pads live box right edge", () => {
      const candles = sampleCandles;
      const lastT = candles[candles.length - 1]!.time;
      const step = candles[candles.length - 1]!.time - candles[candles.length - 2]!.time;
      const denseSuite: DeskIndicatorSuite = {
        ...mockSuiteData,
        smc: {
          bullObs: [
            { top: 2150, bottom: 2145, mid: 2147.5, startTime: candles[0]!.time, endTime: lastT, isBull: true, isBreaker: false, mitigated: false },
            { top: 2138, bottom: 2133, mid: 2135.5, startTime: candles[1]!.time, endTime: lastT, isBull: true, isBreaker: false, mitigated: true },
            { top: 2124, bottom: 2119, mid: 2121.5, startTime: candles[0]!.time, endTime: lastT, isBull: true, isBreaker: false, mitigated: false },
            { top: 2090, bottom: 2085, mid: 2087.5, startTime: candles[0]!.time, endTime: lastT, isBull: true, isBreaker: false, mitigated: true },
          ],
          bearObs: [],
          bullBbs: [],
          bearBbs: [
            { top: 2210, bottom: 2205, mid: 2207.5, startTime: candles[0]!.time, endTime: lastT, isBull: false, isBreaker: true, mitigated: false },
            { top: 2230, bottom: 2225, mid: 2227.5, startTime: candles[0]!.time, endTime: lastT, isBull: false, isBreaker: true, mitigated: false },
            { top: 2260, bottom: 2255, mid: 2257.5, startTime: candles[0]!.time, endTime: lastT, isBull: false, isBreaker: true, mitigated: false },
          ],
        },
      };

      const boxes = buildCleanBoxes({
        suite: denseSuite,
        indicators: OB_LIQ_VIS,
        candles,
        currentPrice: 2158,
        atrValue: 5,
      });

      const obs = boxes.filter((b) => b.kind === "ob");
      const bbs = boxes.filter((b) => b.kind === "breaker");
      assert.equal(obs.length, 3);
      assert.equal(bbs.length, 2);
      assert.ok(obs.every((b) => b.endTime === lastT + step * 12));
      assert.ok(obs.every((b) => b.compactLabel === "+OB"));
      assert.ok(bbs.every((b) => b.compactLabel === "-BB"));
      const mitOb = obs.find((b) => b.top === 2138);
      assert.ok(mitOb);
      assert.equal(mitOb!.borderStyle, "dotted");
      // Older farther mitigated OB (2090) trimmed by maxObs=3 cap
      assert.equal(obs.some((b) => b.top === 2090), false);
    });

    it("keeps OB bright (not dimmed/dotted) when current price is inside the OB zone even after MT touch", () => {
      const lastT = sampleCandles[sampleCandles.length - 1]!.time;
      const activePriceSuite: DeskIndicatorSuite = {
        ...mockSuiteData,
        smc: {
          bullObs: [
            {
              top: 2174,
              bottom: 2168,
              mid: 2171,
              startTime: sampleCandles[0]!.time,
              endTime: lastT,
              isBull: true,
              isBreaker: false,
              mitigated: true,
            },
            {
              top: 2138,
              bottom: 2133,
              mid: 2135.5,
              startTime: sampleCandles[1]!.time,
              endTime: lastT,
              isBull: true,
              isBreaker: false,
              mitigated: true,
            },
          ],
          bearObs: [],
          bullBbs: [],
          bearBbs: [],
        },
      };

      const boxes = buildCleanBoxes({
        suite: activePriceSuite,
        indicators: OB_LIQ_VIS,
        candles: sampleCandles,
        currentPrice: 2170,
        atrValue: 5,
      });

      const inZoneOb = boxes.find((b) => b.kind === "ob" && b.top === 2174);
      const outOfZoneOb = boxes.find((b) => b.kind === "ob" && b.top === 2138);
      assert.ok(inZoneOb && outOfZoneOb);
      assert.equal(inZoneOb.color, "rgba(16, 185, 129, 0.065)");
      assert.equal(inZoneOb.borderColor, "rgba(52, 211, 153, 0.68)");
      assert.equal(inZoneOb.borderStyle, undefined);
      assert.equal(inZoneOb.borderWidth, 1.25);
      assert.equal(inZoneOb.proximity, 1);

      assert.equal(outOfZoneOb.color, "rgba(16, 185, 129, 0.03)");
      assert.equal(outOfZoneOb.borderColor, "rgba(52, 211, 153, 0.32)");
      assert.equal(outOfZoneOb.borderStyle, "dotted");
    });

    it("renders ICT Killzone box in key_levels preset", () => {
      const boxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: KEY_LEVELS_VIS,
        candles: sampleCandles,
      });
      const kz = boxes.find((b) => b.kind === "session");
      assert.ok(kz);
      assert.equal(kz.subKind, "killzone");
      assert.equal(kz.top, 2175);
      assert.equal(kz.bottom, 2150);
      assert.equal(kz.midline, true);
      assert.equal(kz.midlineLabel, "50%");
      assert.ok(kz.label?.includes("London"));
      assert.equal(kz.sessionTag, "London");
      assert.equal(kz.rangeText, "Δ 25");
    });

    it("formats ICT Killzone High-Low range across XAUUSD, EURUSD, USDJPY, BTCUSD and edge cases", () => {
      assert.deepEqual(formatKillzoneRange(62.56, "XAUUSD", 2), {
        full: "Δ 62.56 (625.6 pts)",
        compact: "Δ 62.56",
      });
      assert.deepEqual(formatKillzoneRange(0.0045, "EURUSD", 5), {
        full: "Δ 45 pips",
        compact: "Δ 45 pips",
      });
      assert.deepEqual(formatKillzoneRange(0.652, "USDJPY", 3), {
        full: "Δ 65.2 pips",
        compact: "Δ 65.2 pips",
      });
      assert.deepEqual(formatKillzoneRange(1210.5, "BTCUSD", 2), {
        full: "Δ 1210.5 pts",
        compact: "Δ 1210.5 pts",
      });
      assert.equal(formatKillzoneRange(0, "XAUUSD", 2), null);
      assert.equal(formatKillzoneRange(-5, "XAUUSD", 2), null);
      assert.equal(formatKillzoneRange(Number.NaN, "XAUUSD", 2), null);
      assert.deepEqual(formatKillzoneRange(12.34, undefined, 2), {
        full: "Δ 12.34",
        compact: "Δ 12.34",
      });

      const xauSuite: DeskIndicatorSuite = {
        ...mockSuiteData,
        killzones: [
          {
            name: "NY PM",
            startTime: 1710000000,
            endTime: 1710000180,
            high: 3588.14,
            low: 3525.58,
            range: 62.56,
          },
        ],
      };
      const xauBoxes = buildCleanBoxes({
        suite: xauSuite,
        indicators: KEY_LEVELS_VIS,
        candles: sampleCandles,
        symbol: "XAUUSD",
        decimals: 2,
      });
      const xauKz = xauBoxes.find((b) => b.subKind === "killzone");
      assert.ok(xauKz);
      assert.equal(xauKz!.sessionTag, "NY PM");
      assert.equal(xauKz!.rangeText, "Δ 62.56 (625.6 pts)");
      assert.equal(xauKz!.compactRangeText, "Δ 62.56");
      assert.equal(xauKz!.label, "NY PM · Δ 62.56 (625.6 pts)");
    });

    it("caps ICT Killzone boxes at max M30 timeframe and hides on H1+", () => {
      assert.equal(isKillzoneVisibleTimeframe("m1"), true);
      assert.equal(isKillzoneVisibleTimeframe("m15"), true);
      assert.equal(isKillzoneVisibleTimeframe("m30"), true);
      assert.equal(isKillzoneVisibleTimeframe("30m"), true);
      assert.equal(isKillzoneVisibleTimeframe("M30"), true);
      assert.equal(isKillzoneVisibleTimeframe("m45"), false);
      assert.equal(isKillzoneVisibleTimeframe("h1"), false);
      assert.equal(isKillzoneVisibleTimeframe("1h"), false);
      assert.equal(isKillzoneVisibleTimeframe("h4"), false);
      assert.equal(isKillzoneVisibleTimeframe("d1"), false);
      assert.equal(isKillzoneVisibleTimeframe("w1"), false);
      assert.equal(isKillzoneVisibleTimeframe("mn"), false);

      for (const tf of ["m1", "m5", "m15", "m30"]) {
        const boxes = buildCleanBoxes({
          suite: mockSuiteData,
          indicators: KEY_LEVELS_VIS,
          candles: sampleCandles,
          timeframe: tf,
        });
        assert.ok(boxes.some((b) => b.subKind === "killzone"), `expected killzone on ${tf}`);
      }

      for (const tf of ["m45", "h1", "h4", "d1", "w1", "mn"]) {
        const boxes = buildCleanBoxes({
          suite: mockSuiteData,
          indicators: KEY_LEVELS_VIS,
          candles: sampleCandles,
          timeframe: tf,
        });
        assert.equal(boxes.some((b) => b.subKind === "killzone"), false, `unexpected killzone on ${tf}`);
      }
    });

    it("renders market break boxes when breaks indicator is enabled with symbol", () => {
      const friSec = Math.floor(new Date("2026-03-20T12:00:00Z").getTime() / 1000);
      const monSec = Math.floor(new Date("2026-03-23T12:00:00Z").getTime() / 1000);
      const weekendCandles: TradingCandle[] = [
        { time: friSec, open: 2150, high: 2160, low: 2140, close: 2155 },
        { time: monSec, open: 2155, high: 2165, low: 2150, close: 2160 },
      ];

      const boxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles: weekendCandles,
        symbol: "XAUUSD",
      });
      const breakBox = boxes.find((b) => b.sessionTag === "Weekend Break");
      assert.ok(breakBox != null);
      assert.equal(breakBox.kind, "session");
      assert.equal(breakBox.isSeparator, true);
      assert.equal(breakBox.subKind, "weekend_separator");
      assert.equal(breakBox.startBarIndex, 0);
      assert.equal(breakBox.endBarIndex, 1);

      const btcBoxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles: weekendCandles,
        symbol: "BTCUSD",
      });
      assert.equal(btcBoxes.length, 0);
    });

    it("calculates weekend gap for Gold and Forex pairs", () => {
      const friSec = Math.floor(new Date("2026-03-20T12:00:00Z").getTime() / 1000);
      const monSec = Math.floor(new Date("2026-03-23T12:00:00Z").getTime() / 1000);

      // Gold: Close 2150 -> Open 2155 (+5.0 USD = +50 pts)
      const goldCandles: TradingCandle[] = [
        { time: friSec, open: 2145, high: 2155, low: 2140, close: 2150 },
        { time: monSec, open: 2155, high: 2165, low: 2150, close: 2160 },
      ];
      const goldBoxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles: goldCandles,
        symbol: "XAUUSD",
        timeframe: "m15",
      });
      const goldBox = goldBoxes.find((b) => b.sessionTag === "Weekend Break");
      assert.ok(goldBox != null);
      assert.equal(goldBox.gapPips, 50);
      assert.equal(goldBox.gapDirection, "up");
      assert.equal(goldBox.gapText, "Gap +50 pts");
      assert.match(goldBox.label ?? "", /Gap \+50 pts/);

      // EURUSD: Close 1.0800 -> Open 1.0825 (+25 pips)
      const eurusdCandles: TradingCandle[] = [
        { time: friSec, open: 1.0780, high: 1.0810, low: 1.0770, close: 1.0800 },
        { time: monSec, open: 1.0825, high: 1.0850, low: 1.0820, close: 1.0840 },
      ];
      const eurusdBoxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles: eurusdCandles,
        symbol: "EURUSD",
        timeframe: "h1",
      });
      const eurusdBox = eurusdBoxes.find((b) => b.sessionTag === "Weekend Break");
      assert.ok(eurusdBox != null);
      assert.equal(eurusdBox.gapPips, 25);
      assert.equal(eurusdBox.gapDirection, "up");
      assert.equal(eurusdBox.gapText, "Gap +25 pips");
    });

    it("does not create New Week break boxes between adjacent intraday candles during weekend hours", () => {
      // Friday 2026-10-30: 10 consecutive 5M candles from 21:00 to 21:50 UTC (post-close DST overlap)
      const t2100Sec = Math.floor(new Date("2026-10-30T21:00:00Z").getTime() / 1000);
      const consecutiveCandles: TradingCandle[] = [];
      for (let i = 0; i < 10; i++) {
        consecutiveCandles.push({
          time: t2100Sec + i * 300,
          open: 2740 + i,
          high: 2745 + i,
          low: 2738 + i,
          close: 2742 + i,
        });
      }

      const boxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles: consecutiveCandles,
        symbol: "XAUUSD",
        timeframe: "m5",
      });

      // None of the adjacent 5M candles should produce a historical "Weekend Break" or "New Week" box
      const historicalBreakBoxes = boxes.filter(
        (b) => !b.isLiveHalt && (b.sessionTag === "Weekend Break" || b.label?.includes("New Week") || b.label?.includes("Tuần Mới"))
      );
      assert.equal(historicalBreakBoxes.length, 0);
    });

    it("respects timeframe awareness (omits on W1/MN1, cleans chip on D1)", () => {
      const friSec = Math.floor(new Date("2026-03-20T12:00:00Z").getTime() / 1000);
      const monSec = Math.floor(new Date("2026-03-23T12:00:00Z").getTime() / 1000);
      const candles: TradingCandle[] = [
        { time: friSec, open: 2145, high: 2155, low: 2140, close: 2150 },
        { time: monSec, open: 2155, high: 2165, low: 2150, close: 2160 },
      ];

      // Macro timeframe W1: 0 break boxes
      const w1Boxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles,
        symbol: "XAUUSD",
        timeframe: "W1",
      });
      assert.equal(w1Boxes.length, 0);

      // Macro timeframe mn: 0 break boxes
      const mnBoxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles,
        symbol: "XAUUSD",
        timeframe: "mn",
      });
      assert.equal(mnBoxes.length, 0);

      // Daily timeframe D1: produces separator but without detailed gap chip text
      const d1Boxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles,
        symbol: "XAUUSD",
        timeframe: "d1",
      });
      const d1Box = d1Boxes.find((b) => b.sessionTag === "Weekend Break");
      assert.ok(d1Box != null);
      assert.equal(d1Box.isSeparator, true);
      assert.equal(d1Box.gapText, undefined);
      assert.equal(d1Box.label, "Tuần Mới");
    });

    it("formats live halt box with localized label and reopen prefix based on locale setting", () => {
      // Mock candles where last candle was Friday before market close
      const candles: TradingCandle[] = [
        { time: 1774000000, open: 2600, high: 2610, low: 2590, close: 2605 },
      ];

      const boxesVi = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles,
        symbol: "XAUUSD",
        timeframe: "m15",
        locale: "vi",
      });

      const liveVi = boxesVi.find((b) => b.isLiveHalt);
      if (liveVi) {
        assert.equal(liveVi.locale, "vi");
        assert.ok(liveVi.label?.includes("Thị Trường Đóng Cửa"));
        assert.ok(liveVi.reopenTimeStr?.startsWith("Mở lại:"));
      }

      const boxesEn = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles,
        symbol: "XAUUSD",
        timeframe: "m15",
        locale: "en",
      });

      const liveEn = boxesEn.find((b) => b.isLiveHalt);
      if (liveEn) {
        assert.equal(liveEn.locale, "en");
        assert.ok(liveEn.label?.includes("Market Closed"));
        assert.ok(liveEn.reopenTimeStr?.startsWith("Reopens:"));
      }
    });

    it("suppresses holiday live_halt box when fresh broker candles are printing, but shows it when feed is stale", () => {
      // Good Friday 2026-04-03 15:00 UTC (CME holiday_closed)
      const holidayNowMs = Date.parse("2026-04-03T15:00:00Z");
      const holidayNowSec = Math.floor(holidayNowMs / 1000);

      const freshBoxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles: [{ time: holidayNowSec - 60, open: 2600, high: 2610, low: 2595, close: 2608 }],
        symbol: "XAUUSD",
        timeframe: "m5",
        locale: "en",
        nowMs: holidayNowMs,
      });
      assert.equal(freshBoxes.some((b) => b.isLiveHalt), false);

      const staleBoxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles: [{ time: holidayNowSec - 36_000, open: 2600, high: 2610, low: 2595, close: 2608 }],
        symbol: "XAUUSD",
        timeframe: "m5",
        locale: "en",
        nowMs: holidayNowMs,
      });
      assert.equal(staleBoxes.some((b) => b.isLiveHalt), true);
    });

    it("suppresses all weekend and live_halt break overlays when dataSource is propr (24/7 perp)", () => {
      // Saturday 2026-12-05 05:10 UTC+7 = Friday 22:10 UTC (traditionally weekend_closed)
      const satNowMs = Date.parse("2026-12-04T22:10:00Z");
      const satNowSec = Math.floor(satNowMs / 1000);

      const gateBoxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles: [
          { time: satNowSec - 7200, open: 3790, high: 3795, low: 3788, close: 3792 },
          { time: satNowSec - 300, open: 3792, high: 3800, low: 3791, close: 3799 },
        ],
        symbol: "XAUUSD",
        dataSource: "gate",
        timeframe: "m5",
        locale: "en",
        nowMs: satNowMs,
      });
      assert.equal(gateBoxes.some((b) => b.isLiveHalt), true);

      const proprBoxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles: [
          { time: satNowSec - 7200, open: 3790, high: 3795, low: 3788, close: 3792 },
          { time: satNowSec - 300, open: 3792, high: 3800, low: 3791, close: 3799 },
        ],
        symbol: "XAUUSD",
        dataSource: "propr",
        timeframe: "m5",
        locale: "en",
        nowMs: satNowMs,
      });
      assert.equal(proprBoxes.some((b) => b.kind === "session" && (b.isLiveHalt || b.isSeparator)), false);
    });

    it("deduplicates barely-overlapping or near-touching same-side -OB supply zones", () => {
      const lastT = sampleCandles[sampleCandles.length - 1]!.time;
      const stackedObSuite: DeskIndicatorSuite = {
        ...mockSuiteData,
        smc: {
          bullObs: [],
          bullBbs: [],
          bearObs: [
            { top: 3758, bottom: 3738, mid: 3748, startTime: sampleCandles[0]!.time, endTime: lastT, isBull: false, isBreaker: false, mitigated: false },
            // 4pt overlap on 20pt span (20% < old 35% threshold) -> must now deduplicate
            { top: 3742, bottom: 3722, mid: 3732, startTime: sampleCandles[1]!.time, endTime: lastT, isBull: false, isBreaker: false, mitigated: false },
          ],
          bearBbs: [],
        },
      };

      const boxes = buildCleanBoxes({
        suite: stackedObSuite,
        indicators: PRESETS.smc_pro,
        candles: sampleCandles,
        currentPrice: 3654,
        atrValue: 18,
      });

      const bearObs = boxes.filter((b) => b.kind === "ob" && b.direction === "bear");
      assert.equal(bearObs.length, 1);
      // Keeps the closer-to-price / newer lower supply block (3722..3742)
      assert.equal(bearObs[0]!.bottom, 3722);
    });

    it("applies tighter co-existence cap (maxObs=2, maxBbs=1, hides far mitigated) in smc_pro focus mode", () => {
      const lastT = sampleCandles[sampleCandles.length - 1]!.time;
      const crowdedSuite: DeskIndicatorSuite = {
        ...mockSuiteData,
        smc: {
          bullObs: [
            { top: 3600, bottom: 3580, mid: 3590, startTime: sampleCandles[0]!.time, endTime: lastT, isBull: true, isBreaker: false, mitigated: false },
            { top: 3500, bottom: 3480, mid: 3490, startTime: sampleCandles[0]!.time, endTime: lastT, isBull: true, isBreaker: false, mitigated: false },
            { top: 3350, bottom: 3330, mid: 3340, startTime: sampleCandles[0]!.time, endTime: lastT, isBull: true, isBreaker: false, mitigated: false },
          ],
          bearObs: [
            { top: 4100, bottom: 4080, mid: 4090, startTime: sampleCandles[0]!.time, endTime: lastT, isBull: false, isBreaker: false, mitigated: true },
          ],
          bullBbs: [
            { top: 3545, bottom: 3530, mid: 3537.5, startTime: sampleCandles[0]!.time, endTime: lastT, isBull: true, isBreaker: true, mitigated: false },
            { top: 3430, bottom: 3415, mid: 3422.5, startTime: sampleCandles[0]!.time, endTime: lastT, isBull: true, isBreaker: true, mitigated: false },
          ],
          bearBbs: [],
        },
      };

      const focusBoxes = buildCleanBoxes({
        suite: crowdedSuite,
        indicators: PRESETS.smc_pro,
        candles: sampleCandles,
        currentPrice: 3654,
        atrValue: 15,
        clarityMode: "focus",
      });

      assert.equal(focusBoxes.filter((b) => b.kind === "ob" && b.direction === "bull").length, 2);
      assert.equal(focusBoxes.filter((b) => b.kind === "breaker" && b.direction === "bull").length, 1);
      // Far mitigated bear OB (4080..4100, proximity 0) pruned in focus mode
      assert.equal(focusBoxes.filter((b) => b.kind === "ob" && b.direction === "bear").length, 0);

      const fullBoxes = buildCleanBoxes({
        suite: crowdedSuite,
        indicators: PRESETS.smc_pro,
        candles: sampleCandles,
        currentPrice: 3654,
        atrValue: 15,
        clarityMode: "full",
      });
      assert.equal(fullBoxes.filter((b) => b.kind === "ob" && b.direction === "bull").length, 3);
      assert.equal(fullBoxes.filter((b) => b.kind === "breaker" && b.direction === "bull").length, 2);
      assert.equal(fullBoxes.filter((b) => b.kind === "ob" && b.direction === "bear").length, 1);
    });
  });

  describe("buildCleanSegments", () => {
    it("returns empty segments for clean preset", () => {
      const segments = buildCleanSegments({
        suite: mockSuiteData,
        indicators: PRESETS.clean,
        candles: sampleCandles,
      });
      assert.equal(segments.length, 0);
    });

    it("generates HTF Right Rays (not drawing across the whole chart) in key_levels preset", () => {
      const segments = buildCleanSegments({
        suite: mockSuiteData,
        indicators: KEY_LEVELS_VIS,
        candles: sampleCandles,
      });
      assert.ok(segments.length >= 6, `Expected at least 6 HTF ray segments, got ${segments.length}`);

      const pdh = segments.find((s) => s.id === "htf-pdh");
      assert.ok(pdh);
      assert.equal(pdh!.y1, 2175);
      assert.equal(pdh!.y2, 2175);
      assert.equal(pdh!.extend, "right");
      assert.equal(pdh!.kind, "ray");
      assert.equal(pdh!.lineStyle, "dashed");
      assert.equal(pdh!.color, "#D99B38");
      assert.ok(pdh!.label?.startsWith("PDH 2175"));
      assert.equal(pdh!.labelPosition, "right");
      assert.equal(pdh!.t1, sampleCandles[sampleCandles.length - 1]!.time);

      const pwh = segments.find((s) => s.id === "htf-pwh");
      assert.ok(pwh);
      assert.equal(pwh!.y1, 2200);
      assert.equal(pwh!.extend, "right");
      assert.equal(pwh!.color, "#60A5FA");
    });
    it("builds Fibonacci pivot segments when indicators.pp is true", () => {
      const mockPivotData = {
        history: [
          {
            periodKey: "2026-07-20",
            startTs: 1784400000,
            endTs: 1784486400,
            levels: {
              pivot: 2700,
              r1: 2710,
              r2: 2720,
              r3: 2730,
              r4: 2740,
              r5: 2750,
              s1: 2690,
              s2: 2680,
              s3: 2670,
              s4: 2660,
              s5: 2650,
            },
          },
          {
            periodKey: "2026-07-21",
            startTs: 1784486400,
            endTs: 1784572800,
            levels: {
              pivot: 2735.5,
              r1: 2748.2,
              r2: 2755.0,
              r3: 2765.0,
              r4: 2780.0,
              r5: 2800.0,
              s1: 2722.8,
              s2: 2715.0,
              s3: 2705.0,
              s4: 2690.0,
              s5: 2670.0,
            },
          },
        ],
      };

      const segments = buildCleanSegments({
        pivot: mockPivotData,
        indicators: PIVOTS_VIS,
        candles: sampleCandles,
        decimals: 2,
      });

      // 2 periods * 11 levels = 22 segments
      assert.equal(segments.length, 22);

      // Verify P line in active period
      const activeP = segments.find((s) => s.id === "pp-2026-07-21-P");
      assert.ok(activeP);
      assert.equal(activeP!.y1, 2735.5);
      assert.equal(activeP!.y2, 2735.5);
      assert.equal(activeP!.color, "#E5A44D");
      assert.equal(activeP!.label, "P 2735.50");
      assert.equal(activeP!.labelPosition, "right");
      assert.equal(activeP!.labelBgColor, "rgba(19, 23, 34, 0.88)");

      // Verify R1-R5 colors
      const activeR1 = segments.find((s) => s.id === "pp-2026-07-21-R1");
      assert.ok(activeR1);
      assert.equal(activeR1!.color, "#60A5FA");
      assert.equal(activeR1!.label, "R1 2748.20");

      const activeR5 = segments.find((s) => s.id === "pp-2026-07-21-R5");
      assert.ok(activeR5);
      assert.equal(activeR5!.color, "#60A5FA");
      assert.equal(activeR5!.label, "R5 2800.00");

      // Verify S1-S5 colors
      const activeS1 = segments.find((s) => s.id === "pp-2026-07-21-S1");
      assert.ok(activeS1);
      assert.equal(activeS1!.color, "#F87171");
      assert.equal(activeS1!.label, "S1 2722.80");

      const activeS5 = segments.find((s) => s.id === "pp-2026-07-21-S5");
      assert.ok(activeS5);
      assert.equal(activeS5!.color, "#F87171");
      assert.equal(activeS5!.label, "S5 2670.00");
      assert.equal(activeS5!.fadeStart, true);

      // Historical pivot period should be dotted, dimmed, and omit right-edge pill labels
      const histR1 = segments.find((s) => s.id === "pp-2026-07-20-R1");
      assert.ok(histR1);
      assert.equal(histR1!.lineStyle, "dotted");
      assert.equal(histR1!.label, undefined);
      assert.ok((histR1!.opacity ?? 1) < 0.35);
    });
  });

  describe("buildCleanMarkers", () => {
    it("returns empty markers when signals are removed", () => {
      const markers = buildCleanMarkers({
        suite: mockSuiteData,
        indicators: PRESETS.trend_mtf,
      });
      assert.equal(markers.length, 0);
    });
  });

  describe("buildCleanLines", () => {
    it("returns empty lines for clean preset", () => {
      const lines = buildCleanLines({
        suite: mockSuiteData,
        indicators: PRESETS.clean,
        candles: sampleCandles,
      });
      assert.equal(lines.length, 0);
    });

    it("renders only EMA 89 in trend_mtf preset", () => {
      const lines = buildCleanLines({
        suite: mockSuiteData,
        indicators: PRESETS.trend_mtf,
        candles: sampleCandles,
      });
      assert.equal(lines.length, 1);
      assert.equal(lines[0]!.key, "ema-89");
      assert.equal(lines[0]!.color, "rgba(203, 213, 225, 0.58)");
      assert.equal(lines[0]!.lineWidth, 1);
    });

    it("renders VWAP and StdDev bands in vwap preset", () => {
      const lines = buildCleanLines({
        suite: mockSuiteData,
        indicators: VWAP_VIS,
        candles: sampleCandles,
      });
      assert.equal(lines.length, 3);
      assert.ok(lines.some((l) => l.key === "vwap"));
      assert.ok(lines.some((l) => l.key === "vwap-upper"));
      assert.ok(lines.some((l) => l.key === "vwap-lower"));
    });
  });

  describe("Historical Pivot Confluence Zones", () => {
    const multiDayPivot = {
      history: [
        {
          periodKey: "2026-11-15",
          startTs: 1709600000,
          endTs: 1709686400,
          levels: {
            pivot: 3960,
            r1: 3982,
            r2: 4000.5,
            r3: 4025,
            s1: 3940,
            s2: 3920,
            s3: 3900,
          },
        },
        {
          periodKey: "2026-11-16",
          startTs: 1709686400,
          endTs: 1709772800,
          levels: {
            pivot: 3985,
            r1: 3999.2,
            r2: 4018,
            r3: 4040,
            s1: 3968,
            s2: 3950,
            s3: 3930,
          },
        },
        {
          periodKey: "2026-11-17",
          startTs: 1709772800,
          endTs: 1709859200,
          levels: {
            pivot: 4001.4,
            r1: 4022,
            r2: 4042,
            r3: 4065,
            s1: 3980,
            s2: 3962,
            s3: 3940,
          },
        },
        {
          // Current period
          periodKey: "2026-11-18",
          startTs: 1709859200,
          endTs: 1709945600,
          levels: {
            pivot: 4000.8,
            r1: 4020,
            r2: 4038,
            r3: 4060,
            s1: 3981,
            s2: 3960,
            s3: 3942,
          },
        },
      ],
    };

    const goldCandles: TradingCandle[] = [
      { time: 1709859200, open: 3995, high: 4005, low: 3990, close: 4002 },
      { time: 1709860100, open: 4002, high: 4008, low: 3998, close: 4001 },
    ];

    it("detects multi-day pivot clusters around ~4000 across historical periods", () => {
      const zones = detectHistoricalPivotZones(multiDayPivot, goldCandles);
      assert.ok(zones.length >= 1);

      const zone4000 = zones.find((z) => z.bottom <= 4000.5 && z.top >= 3999.2);
      assert.ok(zone4000, "Expected historical pivot confluence zone near 4000");
      assert.equal(zone4000!.periodCount, 3);
      assert.equal(zone4000!.hitCount, 3);
      assert.equal(zone4000!.alignsWithCurrent, true);
      assert.ok(zone4000!.glowIntensity > 0.6);
    });

    it("emits subtle glowing pivot_zone boxes in buildCleanBoxes without extra label clutter", () => {
      const boxesOn = buildCleanBoxes({
        pivot: multiDayPivot,
        indicators: PIVOTS_VIS,
        candles: goldCandles,
        locale: "vi",
        decimals: 2,
      });
      const pivotBoxes = boxesOn.filter((b) => b.kind === "pivot_zone");
      assert.ok(pivotBoxes.length >= 1);
      const zoneBox = pivotBoxes.find((b) => b.bottom <= 4000.5 && b.top >= 3999.2)!;
      assert.ok(zoneBox);
      assert.equal(zoneBox.midline, true);
      assert.equal(zoneBox.label, undefined);
      assert.ok((zoneBox.glowIntensity ?? 0) > 0.6);
      assert.ok((zoneBox.endTime ?? 0) > goldCandles[goldCandles.length - 1]!.time);

      const boxesOff = buildCleanBoxes({
        pivot: multiDayPivot,
        indicators: PRESETS.clean,
        candles: goldCandles,
      });
      assert.equal(boxesOff.some((b) => b.kind === "pivot_zone"), false);
    });

    it("highlights historical pivot segments falling inside a confluence zone", () => {
      const segments = buildCleanSegments({
        pivot: multiDayPivot,
        indicators: PIVOTS_VIS,
        candles: goldCandles,
        decimals: 2,
      });

      // 2026-11-16 R1 (3999.2) & 2026-11-17 P (4001.4) are inside the ~4000 confluence zone
      const hitSeg1 = segments.find((s) => s.id === "pp-2026-11-16-R1");
      const hitSeg2 = segments.find((s) => s.id === "pp-2026-11-17-P");
      assert.ok(hitSeg1);
      assert.ok(hitSeg2);
      assert.equal(hitSeg1!.glow, true);
      assert.equal(hitSeg1!.lineStyle, "dashed");
      assert.ok((hitSeg1!.opacity ?? 0) > 0.5);
      assert.equal(hitSeg2!.glow, true);

      // Historical level outside any confluence zone remains subtle dotted
      const coldSeg = segments.find((s) => s.id === "pp-2026-11-16-S3");
      assert.ok(coldSeg);
      assert.equal(coldSeg!.glow, false);
      assert.equal(coldSeg!.lineStyle, "dotted");
      assert.ok((coldSeg!.opacity ?? 1) < 0.35);

      // All 4 periods (4 * 7 = 28 segments, not truncated to 3) are rendered when panning back
      assert.equal(segments.length, 28);
      assert.ok(segments.some((s) => s.id === "pp-2026-11-15-P"));
    });

    it("distinguishes light-mode pivot tiers by color and attaches inlineTag + hoverLabel to historical pivots", () => {
      const segments = buildCleanSegments({
        pivot: multiDayPivot,
        indicators: PIVOTS_VIS,
        candles: goldCandles,
        decimals: 2,
        isDark: false,
      });

      const histP = segments.find((s) => s.id === "pp-2026-11-16-P");
      const histR1 = segments.find((s) => s.id === "pp-2026-11-16-R1");
      const histR2 = segments.find((s) => s.id === "pp-2026-11-16-R2");
      const histR3 = segments.find((s) => s.id === "pp-2026-11-16-R3");
      const histS1 = segments.find((s) => s.id === "pp-2026-11-16-S1");
      const histS2 = segments.find((s) => s.id === "pp-2026-11-16-S2");
      const histS3 = segments.find((s) => s.id === "pp-2026-11-16-S3");

      assert.ok(histP && histR1 && histR2 && histR3 && histS1 && histS2 && histS3);
      assert.notEqual(histR1!.color, histR2!.color);
      assert.notEqual(histR2!.color, histR3!.color);
      assert.notEqual(histS1!.color, histS2!.color);
      assert.notEqual(histS2!.color, histS3!.color);

      assert.equal(histR1!.label, undefined);
      assert.equal(histR1!.inlineTag, "R1");
      assert.ok(histR1!.hoverLabel?.includes("R1 · 2026-11-16"));
      assert.equal(histP!.inlineTag, "P");
      assert.ok(histP!.hoverLabel?.includes("P · 2026-11-16"));

      const lightBoxes = buildCleanBoxes({
        pivot: multiDayPivot,
        indicators: PIVOTS_VIS,
        candles: goldCandles,
        decimals: 2,
        isDark: false,
      });
      const zoneBox = lightBoxes.find((b) => b.kind === "pivot_zone");
      assert.ok(zoneBox);
      assert.equal(zoneBox!.label, undefined);
      assert.ok(zoneBox!.hoverLabel?.includes("Pivot Confluence"));
    });
  });

  describe("Proximity-Aware Indicator Highlighting & Dimming", () => {
    it("highlights OB/BB and HTF/Pivot levels near currentPrice while dimming distant ones", () => {
      const goldRangeCandles: TradingCandle[] = [
        { time: 1710000000, open: 3720, high: 3745, low: 3715, close: 3733 },
        { time: 1710000300, open: 3733, high: 3742, low: 3722, close: 3735 },
      ];
      const suiteWithFarAndNear: DeskIndicatorSuite = {
        ...mockSuiteData,
        smc: {
          bullObs: [
            { top: 3738, bottom: 3725, mid: 3731.5, startTime: 1710000000, endTime: 1710000300, isBull: true, isBreaker: false, mitigated: false },
          ],
          bearObs: [
            { top: 3920, bottom: 3900, mid: 3910, startTime: 1710000000, endTime: 1710000300, isBull: false, isBreaker: false, mitigated: false },
          ],
          bullBbs: [],
          bearBbs: [],
        },
        htf: {
          pdl: 3720,
          pdh: 3860,
          pwh: 4148,
        },
      };

      const boxes = buildCleanBoxes({
        suite: suiteWithFarAndNear,
        indicators: PRESETS.smc_pro,
        candles: goldRangeCandles,
        currentPrice: 3734,
        atrValue: 5,
      });

      const nearOb = boxes.find((b) => b.id === "smc-bull-ob-0");
      const farOb = boxes.find((b) => b.id === "smc-bear-ob-0");
      assert.ok(nearOb && farOb);
      assert.equal(nearOb!.proximity, 1);
      assert.equal(farOb!.proximity, 0);

      const segments = buildCleanSegments({
        suite: suiteWithFarAndNear,
        indicators: KEY_LEVELS_VIS,
        candles: goldRangeCandles,
        currentPrice: 3734,
        atrValue: 5,
        decimals: 2,
      });

      const nearPdl = segments.find((s) => s.id === "htf-pdl");
      const farPwh = segments.find((s) => s.id === "htf-pwh");
      assert.ok(nearPdl && farPwh);
      assert.equal(nearPdl!.proximity, 1);
      assert.equal(nearPdl!.glow, true);
      assert.ok((nearPdl!.opacity ?? 0) >= 0.85);
      assert.equal(farPwh!.proximity, 0);
      assert.equal(farPwh!.glow, false);
      assert.ok((farPwh!.opacity ?? 1) < 0.3);
    });
  });

  describe("Liquidity Pools & Stop-Hunt Sweep Overlays (indicators.liq)", () => {
    it("renders BSL/SSL liquidity segments and SWEEP markers when indicators.liq is enabled", () => {
      const mockLiquiditySweeps = {
        unsweptBsl: [
          {
            id: "liq-eqh-1",
            side: "buy_side" as const,
            source: "eqh" as const,
            level: 2182,
            originTime: 1710000000,
            originBarIndex: 0,
            status: "unswept" as const,
            members: 2,
          },
        ],
        unsweptSsl: [],
        liveSweeps: [
          {
            id: "liq-asia_low-2",
            side: "sell_side" as const,
            source: "asia_low" as const,
            level: 2146,
            originTime: 1710000000,
            originBarIndex: 0,
            status: "sweeping_live" as const,
            sweepTime: 1710000240,
            sweepBarIndex: 4,
            sweepExtreme: 2144,
            members: 1,
          },
        ],
        recentSweeps: [
          {
            id: "liq-swing_low-3",
            side: "sell_side" as const,
            source: "swing_low" as const,
            level: 2148,
            originTime: 1710000000,
            originBarIndex: 0,
            status: "swept" as const,
            sweepTime: 1710000180,
            sweepBarIndex: 3,
            sweepMode: "wick_1bar" as const,
            sweepExtreme: 2145,
            members: 1,
          },
        ],
        hasRecentLowSweep: true,
        hasRecentHighSweep: false,
        latestLowSweepExtreme: 2145,
        atr: 6,
      };

      const segments = buildCleanSegments({
        indicators: OB_LIQ_VIS,
        candles: sampleCandles,
        currentPrice: 2172,
        atrValue: 6,
        decimals: 2,
        liquiditySweeps: mockLiquiditySweeps,
        locale: "vi",
      });

      const liqSegments = segments.filter((s) => s.kind === "liquidity");
      assert.equal(liqSegments.length, 3);
      assert.ok(liqSegments.some((s) => s.label?.includes("BSL EQH")));
      assert.ok(liqSegments.some((s) => s.label?.includes("ĐANG QUÉT SSL")));
      const unsweptSeg = liqSegments.find((s) => s.id === "liq-eqh-1");
      assert.equal(unsweptSeg?.extend, "right");
      assert.equal(unsweptSeg?.labelLane, "analysis");

      const markers = buildCleanMarkers({
        indicators: OB_LIQ_VIS,
        candleData: sampleCandles,
        liquiditySweeps: mockLiquiditySweeps,
        locale: "vi",
      });
      assert.equal(markers.length, 2);
      assert.ok(markers.some((m) => m.text === "⚡ SSL"));
      assert.ok(markers.some((m) => m.text === "⚡ SSL..."));

      const disabledMarkers = buildCleanMarkers({
        indicators: PRESETS.clean,
        candleData: sampleCandles,
        liquiditySweeps: mockLiquiditySweeps,
      });
      assert.equal(disabledMarkers.length, 0);
    });

    it("prunes distant active pivot labels when currentPrice is supplied and softens killzone fill alpha", () => {
      const boxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: KEY_LEVELS_VIS,
        candles: sampleCandles,
      });
      const kz = boxes.find((b) => b.subKind === "killzone");
      assert.ok(kz);
      assert.ok(kz!.color.includes("0.035"));

      const mockPivot = {
        history: [
          {
            periodKey: "2026-07-21",
            startTs: 1710000000,
            endTs: 1710086400,
            levels: {
              pivot: 2170,
              r1: 2180,
              r2: 2195,
              r3: 2220,
              r4: 2260,
              r5: 2300,
              s1: 2155,
              s2: 2140,
              s3: 2115,
              s4: 2080,
              s5: 2040,
            },
          },
        ],
      };

      const segments = buildCleanSegments({
        pivot: mockPivot,
        indicators: PIVOTS_VIS,
        candles: sampleCandles,
        currentPrice: 2172,
        atrValue: 4,
        decimals: 2,
      });
      assert.equal(segments.length, 11);
      assert.ok(segments.every((s) => s.labelLane === "analysis" && s.extend === "right"));
      const r5 = segments.find((s) => s.id === "pp-2026-07-21-R5");
      const r1 = segments.find((s) => s.id === "pp-2026-07-21-R1");
      assert.equal(r1?.label, "R1 2180.00");
      assert.equal(r5?.label, undefined);
      assert.ok((r5?.opacity ?? 1) <= 0.16);
    });

    it("merges confluent SSL + 2D Low and budgets right-rail labels in smc_pro focus mode, while full mode restores all", () => {
      const denseHtfSuite: DeskIndicatorSuite = {
        ...mockSuiteData,
        htf: {
          pdh: 3695,
          pdl: 3580,
          d2High: 3740,
          d2Low: 3426.57,
          pwh: 3901.29,
          pwl: 3502.84,
        },
      };
      const densePivot = {
        history: [
          {
            periodKey: "2026-11-28",
            startTs: 1710000000,
            endTs: 1710086400,
            levels: {
              pivot: 3647.39,
              r1: 3799.6,
              r2: 3860,
              r3: 3940,
              s1: 3495.19,
              s2: 3440,
              s3: 3390,
            },
          },
        ],
      };
      const sweeps = {
        unsweptBsl: [
          { id: "liq-bsl-1", side: "buy_side" as const, source: "swing_high" as const, level: 3685.23, originTime: 1710000000, originBarIndex: 0, status: "unswept" as const, members: 1 },
          { id: "liq-bsl-2", side: "buy_side" as const, source: "swing_high" as const, level: 3758.66, originTime: 1710000000, originBarIndex: 0, status: "unswept" as const, members: 1 },
        ],
        unsweptSsl: [
          { id: "liq-ssl-1", side: "sell_side" as const, source: "swing_low" as const, level: 3557.74, originTime: 1710000000, originBarIndex: 0, status: "unswept" as const, members: 1 },
          { id: "liq-ssl-2", side: "sell_side" as const, source: "swing_low" as const, level: 3426.57, originTime: 1710000000, originBarIndex: 0, status: "unswept" as const, members: 1 },
        ],
        liveSweeps: [],
        recentSweeps: [],
        hasRecentLowSweep: false,
        hasRecentHighSweep: false,
        atr: 18,
      };

      const focusSegs = buildCleanSegments({
        suite: denseHtfSuite,
        pivot: densePivot,
        indicators: PRESETS.smc_pro,
        candles: sampleCandles,
        currentPrice: 3654.11,
        atrValue: 18,
        decimals: 2,
        liquiditySweeps: sweeps,
        clarityMode: "focus",
      });

      const confluent3426 = focusSegs.filter((s) => Math.abs(s.y1 - 3426.57) < 0.01);
      assert.equal(confluent3426.length, 1);
      assert.ok(confluent3426[0]!.label?.includes("SSL · 2D Low"));

      const staticAnalysisLabels = focusSegs.filter(
        (s) => s.labelLane === "analysis" && s.label && s.labelVisibility !== "hover",
      );
      assert.ok(staticAnalysisLabels.length <= 6);

      const fullSegs = buildCleanSegments({
        suite: denseHtfSuite,
        pivot: densePivot,
        indicators: PRESETS.smc_pro,
        candles: sampleCandles,
        currentPrice: 3654.11,
        atrValue: 18,
        decimals: 2,
        liquiditySweeps: sweeps,
        clarityMode: "full",
      });
      const full3426 = fullSegs.filter((s) => Math.abs(s.y1 - 3426.57) < 0.01);
      assert.equal(full3426.length, 2);
    });

    it("tags sweep markers with semantic kind/priority, caps recentSweeps to 3 in focus mode, and softens swept trails to 0.32 opacity", () => {
      const manySweeps = {
        unsweptBsl: [],
        unsweptSsl: [],
        liveSweeps: [
          {
            id: "liq-live-1",
            side: "sell_side" as const,
            source: "asia_low" as const,
            level: 2140,
            originTime: 1710000000,
            originBarIndex: 0,
            status: "sweeping_live" as const,
            sweepTime: 1710000240,
            sweepBarIndex: 4,
            sweepExtreme: 2138,
            members: 1,
          },
        ],
        recentSweeps: [1, 2, 3, 4, 5].map((i) => ({
          id: `liq-swept-${i}`,
          side: "buy_side" as const,
          source: "swing_high" as const,
          level: 2180 + i,
          originTime: 1710000000,
          originBarIndex: 0,
          status: "swept" as const,
          sweepTime: 1710000000 + i * 60,
          sweepBarIndex: i,
          sweepMode: "wick_1bar" as const,
          sweepExtreme: 2181 + i,
          members: 1,
        })),
        hasRecentLowSweep: false,
        hasRecentHighSweep: true,
        atr: 6,
      };

      const focusMarkers = buildCleanMarkers({
        indicators: OB_LIQ_VIS,
        candleData: sampleCandles,
        liquiditySweeps: manySweeps,
        clarityMode: "focus",
      });
      // 3 recentSweeps + 1 liveSweep
      assert.equal(focusMarkers.length, 4);
      const liveM = focusMarkers.find((m) => m.text?.includes("..."));
      const recentM = focusMarkers.find((m) => !m.text?.includes("..."));
      assert.equal(liveM?.kind, "sweep");
      assert.equal(liveM?.priority, 95);
      assert.equal(recentM?.kind, "sweep");
      assert.equal(recentM?.priority, 80);

      const fullMarkers = buildCleanMarkers({
        indicators: OB_LIQ_VIS,
        candleData: sampleCandles,
        liquiditySweeps: manySweeps,
        clarityMode: "full",
      });
      assert.equal(fullMarkers.length, 6);

      const focusSegs = buildCleanSegments({
        indicators: OB_LIQ_VIS,
        candles: sampleCandles,
        currentPrice: 2172,
        atrValue: 6,
        decimals: 2,
        liquiditySweeps: manySweeps,
        clarityMode: "focus",
      });
      const focusTrails = focusSegs.filter((s) => s.id.endsWith("-swept"));
      assert.equal(focusTrails.length, 3);
      assert.equal(focusTrails[0]?.opacity, 0.32);

      const fullSegs = buildCleanSegments({
        indicators: OB_LIQ_VIS,
        candles: sampleCandles,
        currentPrice: 2172,
        atrValue: 6,
        decimals: 2,
        liquiditySweeps: manySweeps,
        clarityMode: "full",
      });
      const fullTrails = fullSegs.filter((s) => s.id.endsWith("-swept"));
      assert.equal(fullTrails.length, 5);
      assert.equal(fullTrails[0]?.opacity, 0.32);
    });

    it("keeps Killzone in box mode + uses OB hover-only 50% MT + compactLabel in focus mode, while full restores OB always", () => {
      const focusBoxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: PRESETS.smc_pro,
        candles: sampleCandles,
        currentPrice: 2170,
        atrValue: 5,
        clarityMode: "focus",
      });
      const focusKz = focusBoxes.find((b) => b.subKind === "killzone");
      assert.equal(focusKz?.displayMode, "box");
      const focusBullOb = focusBoxes.find((b) => b.id.startsWith("smc-bull-ob-"));
      assert.equal(focusBullOb?.midlineVisibility, "hover");

      const inZoneBoxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: PRESETS.smc_pro,
        candles: sampleCandles,
        currentPrice: 2151,
        atrValue: 5,
        clarityMode: "focus",
      });
      const inZoneBullOb = inZoneBoxes.find((b) => b.id.startsWith("smc-bull-ob-"));
      assert.equal(inZoneBullOb?.midlineVisibility, "always");

      const fullBoxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: PRESETS.smc_pro,
        candles: sampleCandles,
        currentPrice: 2170,
        atrValue: 5,
        clarityMode: "full",
      });
      const fullKz = fullBoxes.find((b) => b.subKind === "killzone");
      assert.equal(fullKz?.displayMode, "box");
      const fullBullOb = fullBoxes.find((b) => b.id.startsWith("smc-bull-ob-"));
      assert.equal(fullBullOb?.midlineVisibility, "always");

      const focusSegs = buildCleanSegments({
        suite: mockSuiteData,
        indicators: KEY_LEVELS_VIS,
        candles: sampleCandles,
        currentPrice: 2165,
        atrValue: 8,
        decimals: 2,
        clarityMode: "focus",
      });
      const focusPdh = focusSegs.find((s) => s.id === "htf-pdh");
      assert.equal(focusPdh?.compactLabel, "PDH");
      assert.ok(focusPdh?.label?.includes("2175"));

      const fullSegs = buildCleanSegments({
        suite: mockSuiteData,
        indicators: KEY_LEVELS_VIS,
        candles: sampleCandles,
        currentPrice: 2165,
        atrValue: 8,
        decimals: 2,
        clarityMode: "full",
      });
      const fullPdh = fullSegs.find((s) => s.id === "htf-pdh");
      assert.equal(fullPdh?.compactLabel, undefined);
    });

    it("tightens rail budget to 2/side and dims non-SL/TP-adjacent rays when activePositionPrices are present", () => {
      const denseSuite: DeskIndicatorSuite = {
        ...mockSuiteData,
        htf: {
          pdh: 3695,
          pdl: 3580,
          d2High: 3740,
          d2Low: 3530,
          pwh: 3820,
          pwl: 3480,
        },
      };
      const segs = buildCleanSegments({
        suite: denseSuite,
        indicators: KEY_LEVELS_VIS,
        candles: sampleCandles,
        currentPrice: 3650,
        atrValue: 10,
        decimals: 2,
        clarityMode: "focus",
        activePositionPrices: [3655, 3696], // Entry 3655, SL near PDH 3695
      });

      const staticRays = segs.filter((s) => s.labelLane === "analysis" && s.labelVisibility !== "hover");
      const demotedRays = segs.filter((s) => s.labelLane === "analysis" && s.labelVisibility === "hover");
      assert.equal(staticRays.length, 4); // 2 above + 2 below
      assert.equal(demotedRays.length, 2);
      assert.ok(demotedRays.every((s) => s.priceScaleTick === true));

      const pdh = staticRays.find((s) => s.id === "htf-pdh");
      const pdl = staticRays.find((s) => s.id === "htf-pdl");
      assert.ok(pdh && pdl);
      // PDH is near SL 3696 -> stays bright; PDL is far from activePositionPrices -> dimmed
      assert.ok((pdh!.opacity ?? 0) > (pdl!.opacity ?? 1));
    });

    it("renders qualified unmitigated FVGs (CE 50%) in smc_pro focus mode, skipping micro/overlapping FVGs", () => {
      const fvgBoxes = buildCleanBoxes({
        suite: mockSuiteData,
        smcData: {
          mtf: { htfBias: "bullish", ltfBias: "bullish", confluence: "aligned_bull" },
          fvg: [
            // Overlaps bull OB [2148, 2154] -> should be skipped
            { direction: "bull", top: 2153, bottom: 2149, ce: 2151, mitigated: false, qualified: true, timestamp: 1710000100000 },
            // Qualified bull FVG below OB -> should be kept (1/side in focus)
            { direction: "bull", top: 2142, bottom: 2137, ce: 2139.5, mitigated: false, qualified: true, timestamp: 1710000200000 },
            // Second qualified bull FVG further away -> capped by focus mode (max 1/side)
            { direction: "bull", top: 2128, bottom: 2123, ce: 2125.5, mitigated: false, qualified: true, timestamp: 1710000050000 },
            // Unqualified micro FVG -> skipped
            { direction: "bear", top: 2195, bottom: 2194, ce: 2194.5, mitigated: false, qualified: false, timestamp: 1710000300000 },
            // Qualified bear FVG -> kept
            { direction: "bear", top: 2212, bottom: 2206, ce: 2209, mitigated: false, qualified: true, timestamp: 1710000350000 },
          ],
        },
        indicators: PRESETS.smc_pro,
        candles: sampleCandles,
        currentPrice: 2170,
        atrValue: 5,
        clarityMode: "focus",
      });

      const fvgs = fvgBoxes.filter((b) => b.kind === "fvg");
      assert.equal(fvgs.length, 2);
      const bullFvg = fvgs.find((b) => b.direction === "bull");
      const bearFvg = fvgs.find((b) => b.direction === "bear");
      assert.ok(bullFvg && bearFvg);
      assert.equal(bullFvg!.bottom, 2137);
      assert.equal(bullFvg!.top, 2142);
      assert.equal(bullFvg!.midlineLabel, "CE 50%");
      assert.equal(bullFvg!.compactLabel, "+FVG");
      assert.equal(bearFvg!.bottom, 2206);
      assert.equal(bearFvg!.compactLabel, "-FVG");
    });
  });
});

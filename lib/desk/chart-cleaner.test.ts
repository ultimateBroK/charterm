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
import { DEFAULT_INDICATOR_PARAMS } from "./indicator-params";
import { PRESETS, type IndicatorVisibility } from "./indicator-profiles";
import type { Candle } from "@/lib/charts/types";
import type { DeskIndicatorSuite } from "./types";

const OB_LIQ_VIS: IndicatorVisibility = { ...PRESETS.clean, ob: true, liq: true, breaks: true };
const KEY_LEVELS_VIS: IndicatorVisibility = { ...PRESETS.clean, liq: true, htf: true, kz: true, breaks: true };
const VWAP_VIS: IndicatorVisibility = { ...PRESETS.clean, vwap: true, breaks: true };
const PIVOTS_VIS: IndicatorVisibility = { ...PRESETS.clean, pp: true, breaks: true };
const EMA_ONLY_VIS: IndicatorVisibility = { ...PRESETS.clean, ema: true, mtf_dash: true, breaks: true };
const LEGACY_SMC_ALL_VIS: IndicatorVisibility = {
  ...PRESETS.clean,
  mtf_dash: true,
  ema: true,
  ob: true,
  liq: true,
  htf: true,
  kz: true,
  pp: true,
  breaks: true,
};

const sampleCandles: Candle[] = [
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
        displacement: true,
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
              displacement: true,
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

    it("renders all reachable active OB/BB zones without quantity caps, prunes dead mitigated OBs, and pads live box right edge", () => {
      const candles = sampleCandles;
      const lastT = candles[candles.length - 1]!.time;
      const step = candles[candles.length - 1]!.time - candles[candles.length - 2]!.time;
      const denseSuite: DeskIndicatorSuite = {
        ...mockSuiteData,
        smc: {
          bullObs: [
            { top: 2150, bottom: 2145, mid: 2147.5, startTime: candles[0]!.time, endTime: lastT, isBull: true, isBreaker: false, mitigated: false, displacement: true, hasFvg: true },
            { top: 2138, bottom: 2133, mid: 2135.5, startTime: candles[1]!.time, endTime: lastT, isBull: true, isBreaker: false, mitigated: true },
            { top: 2124, bottom: 2119, mid: 2121.5, startTime: candles[0]!.time, endTime: lastT, isBull: true, isBreaker: false, mitigated: false, displacement: true },
            { top: 2110, bottom: 2106, mid: 2108, startTime: candles[0]!.time, endTime: lastT, isBull: true, isBreaker: false, mitigated: false, displacement: false, hasFvg: false },
            { top: 2100, bottom: 2095, mid: 2097.5, startTime: candles[0]!.time, endTime: lastT, isBull: true, isBreaker: false, mitigated: false, displacement: true },
          ],
          bearObs: [],
          bullBbs: [],
          bearBbs: [
            { top: 2180, bottom: 2175, mid: 2177.5, startTime: candles[0]!.time, endTime: lastT, isBull: false, isBreaker: true, mitigated: false },
            { top: 2200, bottom: 2195, mid: 2197.5, startTime: candles[0]!.time, endTime: lastT, isBull: false, isBreaker: true, mitigated: false },
            { top: 2220, bottom: 2215, mid: 2217.5, startTime: candles[0]!.time, endTime: lastT, isBull: false, isBreaker: true, mitigated: false },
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
      // All 3 reachable Tier A/B OBs + 3 BBs are preserved (no hard cap!), while weak Tier C un-displaced OB (2110) and dead mitigated OB (2138) are filtered out
      assert.equal(obs.length, 3);
      assert.equal(bbs.length, 3);
      assert.ok(obs.every((b) => b.endTime === lastT + step * 12));
      // Top displaced+FVG OB gets high-reaction ★ priority badge + score/reasons hoverLabel
      assert.ok(obs.some((b) => b.compactLabel?.startsWith("+OB ★")));
      assert.ok(obs[0]!.hoverLabel?.includes("/100"));
      assert.ok(bbs.every((b) => b.compactLabel?.startsWith("-BB")));
      // Weak Tier C OB (2110) and dead mitigated OB (2138) are pruned
      assert.equal(obs.some((b) => b.top === 2110), false);
      assert.equal(obs.some((b) => b.top === 2138), false);
    });

    it("keeps OB bright when current price is inside the OB zone and prunes out-of-zone mitigated OBs", () => {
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
      assert.ok(inZoneOb);
      assert.equal(outOfZoneOb, undefined);
      assert.equal(inZoneOb.color, "rgba(16, 185, 129, 0.045)");
      assert.equal(inZoneOb.borderColor, "rgba(52, 211, 153, 0.46)");
      assert.equal(inZoneOb.borderStyle, undefined);
      assert.equal(inZoneOb.borderWidth, 1.1);
      assert.equal(inZoneOb.proximity, 1);
      assert.equal(inZoneOb.midlineVisibility, "always");
    });

    it("renders ICT Killzone as price-bounded box with 50% midline", () => {
      const boxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: KEY_LEVELS_VIS,
        candles: sampleCandles,
      });
      const kz = boxes.find((b) => b.kind === "session");
      assert.ok(kz);
      assert.equal(kz.subKind, "killzone");
      assert.equal(kz.displayMode, "box");
      assert.equal(kz.midline, true);
      assert.equal(kz.top, 2175);
      assert.equal(kz.bottom, 2150);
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

    it("renders NY PM killzone box in purple distinct from Asia blue in light and dark themes", () => {
      const pairSuite: DeskIndicatorSuite = {
        ...mockSuiteData,
        killzones: [
          {
            name: "Asia",
            startTime: 1710000000,
            endTime: 1710000180,
            high: 2650,
            low: 2640,
            range: 10,
          },
          {
            name: "NY PM",
            startTime: 1710010000,
            endTime: 1710010180,
            high: 2660,
            low: 2648,
            range: 12,
          },
        ],
      };
      const lightBoxes = buildCleanBoxes({
        suite: pairSuite,
        indicators: KEY_LEVELS_VIS,
        candles: sampleCandles,
        symbol: "XAUUSD",
        decimals: 2,
        isDark: false,
      });
      const lightAsia = lightBoxes.find((b) => b.sessionTag === "Asia")!;
      const lightNyPm = lightBoxes.find((b) => b.sessionTag === "NY PM")!;
      assert.equal(lightNyPm.labelColor, "#7E22CE");
      assert.equal(lightNyPm.borderColor, "rgba(126, 34, 206, 0.55)");
      assert.equal(lightNyPm.color, "rgba(147, 51, 234, 0.11)");
      assert.notEqual(lightNyPm.labelColor, lightAsia.labelColor);

      const darkBoxes = buildCleanBoxes({
        suite: pairSuite,
        indicators: KEY_LEVELS_VIS,
        candles: sampleCandles,
        symbol: "XAUUSD",
        decimals: 2,
        isDark: true,
      });
      const darkAsia = darkBoxes.find((b) => b.sessionTag === "Asia")!;
      const darkNyPm = darkBoxes.find((b) => b.sessionTag === "NY PM")!;
      assert.equal(darkNyPm.labelColor, "#D8B4FE");
      assert.equal(darkNyPm.borderColor, "rgba(192, 132, 252, 0.44)");
      assert.equal(darkNyPm.color, "rgba(168, 85, 247, 0.04)");
      assert.notEqual(darkNyPm.labelColor, darkAsia.labelColor);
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
      const weekendCandles: Candle[] = [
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
      const goldCandles: Candle[] = [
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
      const eurusdCandles: Candle[] = [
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
      const consecutiveCandles: Candle[] = [];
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
      const candles: Candle[] = [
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
      const candles: Candle[] = [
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

    it("emits daily_break vertical separators at session close and new-day boundaries for TradFi, FX, and 24/7 venues", () => {
      // 1. XAUUSD Gate across CME 17:00-18:00 NY daily maintenance break (2026-12-03 EST: 16:45 NY = 21:45 UTC, 18:00 NY = 23:00 UTC)
      const beforeDailyBreak = Math.floor(Date.parse("2026-12-03T21:45:00Z") / 1000);
      const afterDailyBreak = Math.floor(Date.parse("2026-12-03T23:00:00Z") / 1000);
      const xauDailyCandles: Candle[] = [
        { time: beforeDailyBreak - 900, open: 2640, high: 2645, low: 2638, close: 2642 },
        { time: beforeDailyBreak, open: 2642, high: 2646, low: 2640, close: 2644 },
        { time: afterDailyBreak, open: 2645, high: 2650, low: 2643, close: 2648 },
      ];
      const xauDailyVi = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles: xauDailyCandles,
        symbol: "XAUUSD",
        dataSource: "gate",
        timeframe: "m15",
        locale: "vi",
      });
      const xauSep = xauDailyVi.find((b) => b.subKind === "daily_break");
      assert.ok(xauSep != null);
      assert.equal(xauSep.isSeparator, true);
      assert.equal(xauSep.startBarIndex, 1);
      assert.equal(xauSep.endBarIndex, 2);
      assert.ok(xauSep.label?.startsWith("Hết phiên · "));

      // Minimal mode (showLabels: false) keeps vertical line with empty label
      const xauMinimal = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles: xauDailyCandles,
        symbol: "XAUUSD",
        dataSource: "gate",
        timeframe: "m15",
        indicatorParams: {
          ...DEFAULT_INDICATOR_PARAMS,
          breaks: { ...DEFAULT_INDICATOR_PARAMS.breaks, showLabels: false },
        },
      });
      const xauMinSep = xauMinimal.find((b) => b.subKind === "daily_break");
      assert.ok(xauMinSep != null);
      assert.equal(xauMinSep.label, "");

      // Disabled via showSessionBreaks: false
      const xauNoSession = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles: xauDailyCandles,
        symbol: "XAUUSD",
        dataSource: "gate",
        timeframe: "m15",
        indicatorParams: {
          ...DEFAULT_INDICATOR_PARAMS,
          breaks: { ...DEFAULT_INDICATOR_PARAMS.breaks, showSessionBreaks: false },
        },
      });
      assert.equal(xauNoSession.some((b) => b.subKind === "daily_break"), false);

      // 2. Continuous 24/5 FX (EURUSD across 17:00 NY rollover)
      const eurRollover = Math.floor(Date.parse("2026-12-03T22:00:00Z") / 1000);
      const eurBoxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles: [
          { time: eurRollover - 900, open: 1.05, high: 1.052, low: 1.049, close: 1.051 },
          { time: eurRollover, open: 1.051, high: 1.053, low: 1.05, close: 1.052 },
        ],
        symbol: "EURUSD",
        dataSource: "gate",
        timeframe: "m15",
        locale: "en",
      });
      const eurSep = eurBoxes.find((b) => b.subKind === "daily_break");
      assert.ok(eurSep != null);
      assert.equal(eurSep.isSeparator, true);
      assert.ok(eurSep.label?.startsWith("New Day · "));

      // 3. 24/7 Propr / Crypto across 00:00 UTC midnight
      const utcMidnight = Math.floor(Date.parse("2026-12-04T00:00:00Z") / 1000);
      const proprDayBoxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles: [
          { time: utcMidnight - 900, open: 2650, high: 2655, low: 2648, close: 2652 },
          { time: utcMidnight, open: 2652, high: 2658, low: 2651, close: 2656 },
        ],
        symbol: "XAUUSD",
        dataSource: "propr",
        timeframe: "m15",
        locale: "vi",
      });
      const proprSep = proprDayBoxes.find((b) => b.subKind === "daily_break");
      assert.ok(proprSep != null);
      assert.equal(proprSep.isSeparator, true);
      assert.ok(proprSep.label?.startsWith("Ngày mới · "));

      // D1 timeframe must NOT emit daily_break separators on every candle
      const d1NoDailyBreaks = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles: [
          { time: utcMidnight - 86400, open: 2640, high: 2655, low: 2635, close: 2652 },
          { time: utcMidnight, open: 2652, high: 2665, low: 2650, close: 2660 },
        ],
        symbol: "XAUUSD",
        dataSource: "propr",
        timeframe: "d1",
      });
      assert.equal(d1NoDailyBreaks.some((b) => b.subKind === "daily_break"), false);
    });

    it("deduplicates barely-overlapping or near-touching same-side -OB supply zones", () => {
      const lastT = sampleCandles[sampleCandles.length - 1]!.time;
      const stackedObSuite: DeskIndicatorSuite = {
        ...mockSuiteData,
        smc: {
          bullObs: [],
          bullBbs: [],
          bearObs: [
            { top: 3758, bottom: 3738, mid: 3748, startTime: sampleCandles[0]!.time, endTime: lastT, isBull: false, isBreaker: false, mitigated: false, displacement: true },
            // 4pt overlap on 20pt span (20% < old 35% threshold) -> must now deduplicate
            { top: 3742, bottom: 3722, mid: 3732, startTime: sampleCandles[1]!.time, endTime: lastT, isBull: false, isBreaker: false, mitigated: false, displacement: true },
          ],
          bearBbs: [],
        },
      };

      const boxes = buildCleanBoxes({
        suite: stackedObSuite,
        indicators: LEGACY_SMC_ALL_VIS,
        candles: sampleCandles,
        currentPrice: 3654,
        atrValue: 18,
      });

      const bearObs = boxes.filter((b) => b.kind === "ob" && b.direction === "bear");
      assert.equal(bearObs.length, 1);
      // Keeps the closer-to-price / newer lower supply block (3722..3742)
      assert.equal(bearObs[0]!.bottom, 3722);
    });

    it("preserves all reachable unmitigated OB/BB zones and prunes unreachable or dead mitigated OBs", () => {
      const lastT = sampleCandles[sampleCandles.length - 1]!.time;
      const crowdedSuite: DeskIndicatorSuite = {
        ...mockSuiteData,
        smc: {
          bullObs: [
            { top: 3600, bottom: 3580, mid: 3590, startTime: sampleCandles[0]!.time, endTime: lastT, isBull: true, isBreaker: false, mitigated: false, displacement: true },
            { top: 3550, bottom: 3530, mid: 3540, startTime: sampleCandles[0]!.time, endTime: lastT, isBull: true, isBreaker: false, mitigated: false, displacement: true },
            { top: 3490, bottom: 3470, mid: 3480, startTime: sampleCandles[0]!.time, endTime: lastT, isBull: true, isBreaker: false, mitigated: false, displacement: true },
            // 30 ATR away -> unreachable
            { top: 3100, bottom: 3080, mid: 3090, startTime: sampleCandles[0]!.time, endTime: lastT, isBull: true, isBreaker: false, mitigated: false, displacement: true },
          ],
          bearObs: [
            { top: 4100, bottom: 4080, mid: 4090, startTime: sampleCandles[0]!.time, endTime: lastT, isBull: false, isBreaker: false, mitigated: true },
          ],
          bullBbs: [
            { top: 3520, bottom: 3505, mid: 3512.5, startTime: sampleCandles[0]!.time, endTime: lastT, isBull: true, isBreaker: true, mitigated: false },
            { top: 3460, bottom: 3445, mid: 3452.5, startTime: sampleCandles[0]!.time, endTime: lastT, isBull: true, isBreaker: true, mitigated: false },
          ],
          bearBbs: [],
        },
      };

      const boxes = buildCleanBoxes({
        suite: crowdedSuite,
        indicators: LEGACY_SMC_ALL_VIS,
        candles: sampleCandles,
        currentPrice: 3654,
        atrValue: 15,
      });

      assert.equal(boxes.filter((b) => b.kind === "ob" && b.direction === "bull").length, 3);
      assert.equal(boxes.filter((b) => b.kind === "breaker" && b.direction === "bull").length, 2);
      assert.equal(boxes.filter((b) => b.kind === "ob" && b.direction === "bear").length, 0);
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

      // 2 periods * (7 core levels P, R1-R3, S1-S3 + 1 vertical period separator) = 16 segments
      assert.equal(segments.length, 16);

      // Verify P line in active period
      const activeP = segments.find((s) => s.id === "pp-2026-07-21-P");
      assert.ok(activeP);
      assert.equal(activeP!.y1, 2735.5);
      assert.equal(activeP!.y2, 2735.5);
      assert.equal(activeP!.color, "#E5A44D");
      assert.equal(activeP!.lineStyle, "solid");
      assert.equal(activeP!.lineWidth, 1);
      assert.equal(activeP!.fadeStart, false);
      assert.equal(activeP!.label, "P 2735.50");
      assert.equal(activeP!.labelPosition, "right");
      assert.equal(activeP!.labelBgColor, "rgba(19, 23, 34, 0.88)");

      // Verify R1-R3 colors & omission of R4/R5
      const activeR1 = segments.find((s) => s.id === "pp-2026-07-21-R1");
      assert.ok(activeR1);
      assert.equal(activeR1!.color, "#60A5FA");
      assert.equal(activeR1!.label, "R1 2748.20");
      assert.equal(segments.find((s) => s.id === "pp-2026-07-21-R4"), undefined);
      assert.equal(segments.find((s) => s.id === "pp-2026-07-21-R5"), undefined);

      // Verify S1-S3 colors & omission of S4/S5
      const activeS1 = segments.find((s) => s.id === "pp-2026-07-21-S1");
      assert.ok(activeS1);
      assert.equal(activeS1!.color, "#F87171");
      assert.equal(activeS1!.label, "S1 2722.80");
      assert.equal(activeS1!.fadeStart, false);

      const activeS3 = segments.find((s) => s.id === "pp-2026-07-21-S3");
      assert.ok(activeS3);
      assert.equal(activeS3!.color, "#F87171");
      assert.equal(activeS3!.label, "S3 2705.00");
      assert.equal(activeS3!.fadeStart, false);
      assert.equal(segments.find((s) => s.id === "pp-2026-07-21-S4"), undefined);
      assert.equal(segments.find((s) => s.id === "pp-2026-07-21-S5"), undefined);

      // Historical pivot period uses uniform thin solid lines, spans to next period start, and includes vertical divider
      const histR1 = segments.find((s) => s.id === "pp-2026-07-20-R1");
      assert.ok(histR1);
      assert.equal(histR1!.lineStyle, "solid");
      assert.equal(histR1!.lineWidth, 1);
      assert.equal(histR1!.fadeStart, false);
      assert.equal(histR1!.t2, 1784486400);
      assert.equal(histR1!.label, undefined);
      assert.equal(histR1!.inlineTag, "R1");
      assert.ok((histR1!.opacity ?? 1) < 0.5);

      const histSep = segments.find((s) => s.id === "pp-2026-07-20-sep");
      assert.ok(histSep);
      assert.equal(histSep!.kind, "vertical");
      assert.equal(histSep!.t1, 1784400000);
      assert.equal(histSep!.y1, 2670);
      assert.equal(histSep!.y2, 2730);
    });
  });

  describe("buildCleanMarkers", () => {
    it("returns empty markers when signals are removed", () => {
      const markers = buildCleanMarkers({
        suite: mockSuiteData,
        indicators: EMA_ONLY_VIS,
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

    it("renders only EMA 89 when only ema is enabled", () => {
      const lines = buildCleanLines({
        suite: mockSuiteData,
        indicators: EMA_ONLY_VIS,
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

    const goldCandles: Candle[] = [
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

    it("omits pivot_zone stripe boxes in buildCleanBoxes for uncluttered TradingView-style rendering", () => {
      const boxesOn = buildCleanBoxes({
        pivot: multiDayPivot,
        indicators: PIVOTS_VIS,
        candles: goldCandles,
        locale: "vi",
        decimals: 2,
      });
      assert.equal(boxesOn.some((b) => b.kind === "pivot_zone"), false);

      const boxesOff = buildCleanBoxes({
        pivot: multiDayPivot,
        indicators: PRESETS.clean,
        candles: goldCandles,
      });
      assert.equal(boxesOff.some((b) => b.kind === "pivot_zone"), false);
    });

    it("renders uniform thin solid lines and vertical session dividers across all historical periods", () => {
      const segments = buildCleanSegments({
        pivot: multiDayPivot,
        indicators: PIVOTS_VIS,
        candles: goldCandles,
        decimals: 2,
      });

      const seg1 = segments.find((s) => s.id === "pp-2026-11-16-R1");
      const seg2 = segments.find((s) => s.id === "pp-2026-11-17-P");
      const coldSeg = segments.find((s) => s.id === "pp-2026-11-16-S3");
      const sep1 = segments.find((s) => s.id === "pp-2026-11-16-sep");
      assert.ok(seg1 && seg2 && coldSeg && sep1);

      assert.equal(seg1!.glow, false);
      assert.equal(seg1!.lineStyle, "solid");
      assert.equal(seg1!.fadeStart, false);
      assert.equal(seg2!.glow, false);
      assert.equal(seg2!.lineStyle, "solid");
      assert.equal(coldSeg!.glow, false);
      assert.equal(coldSeg!.lineStyle, "solid");
      assert.equal(sep1!.kind, "vertical");
      assert.equal(sep1!.lineStyle, "dashed");

      // All 4 periods * (7 core levels + 1 vertical period separator) = 32 segments
      assert.equal(segments.length, 32);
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
      assert.equal(histR3!.inlineTag, "R3");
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
      assert.equal(lightBoxes.some((b) => b.kind === "pivot_zone"), false);
    });
  });

  describe("Proximity-Aware Indicator Highlighting & Dimming", () => {
    it("highlights OB/BB and HTF/Pivot levels near currentPrice while dimming distant ones", () => {
      const goldRangeCandles: Candle[] = [
        { time: 1710000000, open: 3720, high: 3745, low: 3715, close: 3733 },
        { time: 1710000300, open: 3733, high: 3742, low: 3722, close: 3735 },
      ];
      const suiteWithFarAndNear: DeskIndicatorSuite = {
        ...mockSuiteData,
        smc: {
          bullObs: [
            { top: 3738, bottom: 3725, mid: 3731.5, startTime: 1710000000, endTime: 1710000300, isBull: true, isBreaker: false, mitigated: false, displacement: true, hasFvg: true },
          ],
          bearObs: [
            { top: 3802, bottom: 3790, mid: 3796, startTime: 1710000000, endTime: 1710000300, isBull: false, isBreaker: false, mitigated: false, displacement: true },
            { top: 3920, bottom: 3900, mid: 3910, startTime: 1710000000, endTime: 1710000300, isBull: false, isBreaker: false, mitigated: false, displacement: true },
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
        indicators: LEGACY_SMC_ALL_VIS,
        candles: goldRangeCandles,
        currentPrice: 3734,
        atrValue: 5,
      });

      const nearOb = boxes.find((b) => b.id === "smc-bull-ob-0");
      const outerReachableOb = boxes.find((b) => b.top === 3802);
      const unreachableOb = boxes.find((b) => b.top === 3920);
      assert.ok(nearOb && outerReachableOb);
      assert.equal(unreachableOb, undefined);
      assert.equal(nearOb!.proximity, 1);
      assert.ok((outerReachableOb!.proximity ?? 1) < (nearOb!.proximity ?? 0));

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

    it("ends current pivot at candle close time, keeps P/R1-R3/S1-S3 visible, and reveals R4-R5/S4-S5 when price approaches them", () => {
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
            endTs: 1710000240,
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
      // 7 core levels + 1 vertical period separator
      assert.equal(segments.length, 8);
      const horizontalLevels = segments.filter((s) => s.kind !== "vertical");
      assert.equal(horizontalLevels.length, 7);
      assert.ok(
        horizontalLevels.every(
          (s) =>
            s.labelLane === "inline" &&
            s.extend === undefined &&
            s.t2 === 1710000300 &&
            s.fadeStart === false &&
            Boolean(s.label),
        ),
      );
      const r1 = segments.find((s) => s.id === "pp-2026-07-21-R1");
      const s2 = segments.find((s) => s.id === "pp-2026-07-21-S2");
      const sep = segments.find((s) => s.id === "pp-2026-07-21-sep");
      assert.equal(r1?.label, "R1 2180.00");
      assert.equal(s2?.label, "S2 2140.00");
      assert.equal(segments.find((s) => s.id === "pp-2026-07-21-R4"), undefined);
      assert.equal(segments.find((s) => s.id === "pp-2026-07-21-R5"), undefined);
      assert.equal(sep?.kind, "vertical");

      // When price advances past R3 toward R4, R4 appears (R5 stays hidden until R4 is reached)
      const nearR4 = buildCleanSegments({
        pivot: mockPivot,
        indicators: PIVOTS_VIS,
        candles: sampleCandles,
        currentPrice: 2235,
        decimals: 2,
      });
      assert.equal(nearR4.find((s) => s.id === "pp-2026-07-21-R4")?.label, "R4 2260.00");
      assert.equal(nearR4.find((s) => s.id === "pp-2026-07-21-R5"), undefined);

      // When price reaches/exceeds R4 toward R5, both R4 and R5 appear
      const nearR5 = buildCleanSegments({
        pivot: mockPivot,
        indicators: PIVOTS_VIS,
        candles: sampleCandles,
        currentPrice: 2270,
        decimals: 2,
      });
      assert.equal(nearR5.find((s) => s.id === "pp-2026-07-21-R4")?.label, "R4 2260.00");
      assert.equal(nearR5.find((s) => s.id === "pp-2026-07-21-R5")?.label, "R5 2300.00");

      // Symmetrically for S4 and S5 when price drops to S3/S4
      const nearS4 = buildCleanSegments({
        pivot: mockPivot,
        indicators: PIVOTS_VIS,
        candles: sampleCandles,
        currentPrice: 2100,
        decimals: 2,
      });
      assert.equal(nearS4.find((s) => s.id === "pp-2026-07-21-S4")?.label, "S4 2080.00");
      assert.equal(nearS4.find((s) => s.id === "pp-2026-07-21-S5"), undefined);
    });

    it("merges confluent SSL + 2D Low and budgets right-rail labels without any toggle", () => {
      const denseHtfSuite: DeskIndicatorSuite = {
        ...mockSuiteData,
        htf: {
          pdh: 3695,
          pdl: 3580,
          d2High: 3740,
          d2Low: 3612.57,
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
          { id: "liq-ssl-2", side: "sell_side" as const, source: "swing_low" as const, level: 3612.57, originTime: 1710000000, originBarIndex: 0, status: "unswept" as const, members: 1 },
        ],
        liveSweeps: [],
        recentSweeps: [],
        hasRecentLowSweep: false,
        hasRecentHighSweep: false,
        atr: 18,
      };

      const segs = buildCleanSegments({
        suite: denseHtfSuite,
        pivot: densePivot,
        indicators: LEGACY_SMC_ALL_VIS,
        candles: sampleCandles,
        currentPrice: 3654.11,
        atrValue: 18,
        decimals: 2,
        liquiditySweeps: sweeps,
      });

      const confluent3612 = segs.filter((s) => Math.abs(s.y1 - 3612.57) < 0.01);
      assert.equal(confluent3612.length, 1);
      assert.ok(confluent3612[0]!.label?.includes("SSL · 2D Low"));

      const analysisRays = segs.filter((s) => s.labelLane === "analysis" && s.label);
      assert.ok(analysisRays.length >= 6);
    });

    it("tags sweep markers with semantic kind/priority, caps recentSweeps to 3, and softens swept trails to 0.28 opacity (max 2)", () => {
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

      const markers = buildCleanMarkers({
        indicators: OB_LIQ_VIS,
        candleData: sampleCandles,
        liquiditySweeps: manySweeps,
      });
      // 3 recentSweeps + 1 liveSweep
      assert.equal(markers.length, 4);
      const liveM = markers.find((m) => m.text?.includes("..."));
      const recentM = markers.find((m) => !m.text?.includes("..."));
      assert.equal(liveM?.kind, "sweep");
      assert.equal(liveM?.priority, 95);
      assert.equal(recentM?.kind, "sweep");
      assert.equal(recentM?.priority, 80);

      const segs = buildCleanSegments({
        indicators: OB_LIQ_VIS,
        candles: sampleCandles,
        currentPrice: 2172,
        atrValue: 6,
        decimals: 2,
        liquiditySweeps: manySweeps,
      });
      const trails = segs.filter((s) => s.id.endsWith("-swept"));
      assert.equal(trails.length, 2);
      assert.equal(trails[0]?.opacity, 0.28);
    });

    it("keeps Killzone as box + always-visible OB 50% MT + compactLabel without any toggle", () => {
      const boxes = buildCleanBoxes({
        suite: mockSuiteData,
        indicators: PRESETS.smc_core,
        candles: sampleCandles,
        currentPrice: 2170,
        atrValue: 5,
      });
      const kz = boxes.find((b) => b.subKind === "killzone");
      assert.equal(kz?.displayMode, "box");
      assert.equal(kz?.midline, true);
      const bullOb = boxes.find((b) => b.id.startsWith("smc-bull-ob-"));
      assert.equal(bullOb?.midlineVisibility, "always");

      const segs = buildCleanSegments({
        suite: mockSuiteData,
        indicators: KEY_LEVELS_VIS,
        candles: sampleCandles,
        currentPrice: 2165,
        atrValue: 8,
        decimals: 2,
      });
      const pdh = segs.find((s) => s.id === "htf-pdh");
      assert.equal(pdh?.compactLabel, "PDH");
      assert.ok(pdh?.label?.includes("2175"));
    });

    it("keeps all merged analysis rays visible and dims non-SL/TP-adjacent rays when activePositionPrices are present", () => {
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
        activePositionPrices: [3655, 3696], // Entry 3655, SL near PDH 3695
      });

      const analysisRays = segs.filter((s) => s.labelLane === "analysis");
      assert.equal(analysisRays.length, 6); // All 6 HTF levels preserved

      const pdh = analysisRays.find((s) => s.id === "htf-pdh");
      const pdl = analysisRays.find((s) => s.id === "htf-pdl");
      assert.ok(pdh && pdl);
      // PDH is near SL 3696 -> stays bright; PDL is far from activePositionPrices -> dimmed
      assert.ok((pdh!.opacity ?? 0) > (pdl!.opacity ?? 1));
    });

    it("renders all reachable qualified unmitigated FVGs (CE 50%) in smc_core without hard count cap", () => {
      const fvgBoxes = buildCleanBoxes({
        suite: mockSuiteData,
        smcData: {
          mtf: { htfBias: "bullish", ltfBias: "bullish", confluence: "aligned_bull" },
          fvg: [
            // Overlaps bull OB [2148, 2154] -> should be skipped
            { direction: "bull", top: 2153, bottom: 2149, ce: 2151, mitigated: false, qualified: true, timestamp: 1710000100000 },
            // Qualified bull FVG below OB -> kept
            { direction: "bull", top: 2142, bottom: 2137, ce: 2139.5, mitigated: false, qualified: true, timestamp: 1710000200000 },
            // Second reachable qualified bull FVG -> ALSO kept (no 1/side cap!)
            { direction: "bull", top: 2128, bottom: 2123, ce: 2125.5, mitigated: false, qualified: true, timestamp: 1710000050000 },
            // Unqualified micro FVG -> skipped
            { direction: "bear", top: 2195, bottom: 2194, ce: 2194.5, mitigated: false, qualified: false, timestamp: 1710000300000 },
            // Qualified bear FVG -> kept
            { direction: "bear", top: 2212, bottom: 2206, ce: 2209, mitigated: false, qualified: true, timestamp: 1710000350000 },
          ],
        },
        indicators: PRESETS.smc_core,
        candles: sampleCandles,
        currentPrice: 2170,
        atrValue: 5,
      });

      const fvgs = fvgBoxes.filter((b) => b.kind === "fvg");
      assert.equal(fvgs.length, 3);
      const bullFvgs = fvgs.filter((b) => b.direction === "bull");
      const bearFvgs = fvgs.filter((b) => b.direction === "bear");
      assert.equal(bullFvgs.length, 2);
      assert.equal(bearFvgs.length, 1);
      assert.ok(bullFvgs.some((b) => b.bottom === 2137 && b.top === 2142));
      assert.ok(bullFvgs.some((b) => b.bottom === 2123 && b.top === 2128));
      assert.equal(bullFvgs[0]!.midlineLabel, "CE 50%");
      assert.ok(bullFvgs[0]!.compactLabel?.startsWith("+FVG"));
      assert.equal(bearFvgs[0]!.bottom, 2206);
      assert.ok(bearFvgs[0]!.compactLabel?.startsWith("-FVG"));
    });

    it("renders all reachable ATR-buffered Support/Resistance zones ranked by reaction probability (★)", () => {
      const srBoxes = buildCleanBoxes({
        indicators: PRESETS.pa_sr,
        suite: mockSuiteData, // provides HTF confluence at 2175 / 2155 etc.
        srData: {
          supports: [2155, 2140, 2110],
          resistances: [2185, 2205, 2240],
          method: "aio_pattern",
          swingLength: 5,
          levels: [
            { price: 2155, kind: "support", touches: 3, zoneLow: 2152, zoneHigh: 2156, index: 0, pattern: "s1" },
            { price: 2140, kind: "support", touches: 1, index: 1 }, // 1px level at PDL -> expands with ATR buffer & keeps Tier B via HTF confluence
            { price: 2090, kind: "support", touches: 1, zoneLow: 2088, zoneHigh: 2092, index: 0 }, // weak 1-touch mid-air -> pruned as Tier C
            { price: 2110, kind: "support", touches: 3, zoneLow: 2108, zoneHigh: 2112, index: 0 },
            { price: 2185, kind: "resistance", touches: 3, zoneLow: 2184, zoneHigh: 2188, index: 2, pattern: "r1" },
            { price: 2214, kind: "resistance", touches: 1, zoneLow: 2212, zoneHigh: 2216, index: 3 }, // weak 1-touch mid-air -> pruned as Tier C
            { price: 2226, kind: "resistance", touches: 2, zoneLow: 2224, zoneHigh: 2228, index: 0, pattern: "r2" },
            { price: 2262, kind: "resistance", touches: 3, zoneLow: 2260, zoneHigh: 2264, index: 0 },
          ],
        },
        candles: sampleCandles,
        currentPrice: 2170,
        atrValue: 10,
      });

      const sups = srBoxes.filter((b) => b.id.startsWith("sr-sup-"));
      const ress = srBoxes.filter((b) => b.id.startsWith("sr-res-"));
      // All 3 credible Tier A+/A/B supports and resistances render (no 2/side cap), while weak 1-touch Tier C swings (2090, 2214) are filtered out
      assert.equal(sups.length, 3);
      assert.equal(ress.length, 3);
      assert.equal(sups.some((b) => b.bottom <= 2090 && b.top >= 2090), false);
      assert.equal(ress.some((b) => b.bottom <= 2214 && b.top >= 2214), false);
      const expandedSup = sups.find((b) => b.bottom < 2140 && b.top > 2140);
      assert.ok(expandedSup);
      // Color-coded S/R zones omit Support/Resistance names and show tier + probability %
      assert.equal(sups[0]!.label?.includes("Support"), false);
      assert.equal(sups[0]!.label?.includes("Hỗ Trợ"), false);
      assert.equal(ress[0]!.label?.includes("Resistance"), false);
      assert.equal(ress[0]!.label?.includes("Kháng Cự"), false);
      assert.ok(sups[0]!.compactLabel?.startsWith("★ "));
      assert.ok(sups[0]!.compactLabel?.endsWith("%"));
      assert.ok(sups[0]!.hoverLabel?.includes("P(React)"));
      assert.ok(ress[0]!.compactLabel?.startsWith("★ "));
      assert.ok(ress[0]!.compactLabel?.endsWith("%"));
      assert.ok(ress[0]!.hoverLabel?.includes("P(React)"));
    });

    it("fits walk-forward ML probability on multi-bar OHLC series without saturating at 100%", () => {
      const longCandles: Candle[] = [];
      const baseTime = 1710000000;
      for (let i = 0; i < 160; i++) {
        // Oscillating range between 3750 and 3780 with clear rejections and occasional chop
        const phase = i % 24;
        const mid =
          phase < 6
            ? 3752 + phase * 4.5
            : phase < 12
              ? 3779 - (phase - 6) * 4.2
              : phase < 18
                ? 3754 + (phase - 12) * 3.8
                : 3776 - (phase - 18) * 4.0;
        longCandles.push({
          time: baseTime + i * 300,
          open: mid - 0.8,
          high: mid + 2.2,
          low: mid - 2.1,
          close: mid + 0.5,
        });
      }
      const lastPrice = longCandles[longCandles.length - 1]!.close;
      const srBoxes = buildCleanBoxes({
        indicators: PRESETS.pa_sr,
        candles: longCandles,
        currentPrice: lastPrice,
        atrValue: 3.0,
        timeframe: "m5",
        locale: "en",
      });
      const zones = srBoxes.filter((b) => b.id.startsWith("sr-"));
      assert.ok(zones.length >= 1, "expected at least 1 focal ML-scored S/R zone");
      for (const z of zones) {
        assert.equal(z.label?.includes("Support"), false);
        assert.equal(z.label?.includes("Resistance"), false);
        assert.ok(z.label?.includes("%"), `expected % probability in label: ${z.label}`);
        assert.equal(z.label?.includes("100%"), false, `probability must be calibrated < 100%: ${z.label}`);
        assert.ok(z.hoverLabel?.includes("P(React)"), `expected P(React) in hoverLabel: ${z.hoverLabel}`);
      }
    });

    it("suppresses overlapping/crowded weak Tier B S/R boxes near focal A+ zones and caps per side", () => {
      const srBoxes = buildCleanBoxes({
        indicators: PRESETS.pa_sr,
        suite: mockSuiteData,
        srData: {
          supports: [2154, 2151, 2140, 2125, 2110, 2095],
          resistances: [2185, 2189, 2205, 2225, 2245, 2265],
          method: "aio_pattern",
          swingLength: 5,
          levels: [
            // Clustered resistances: A+ at 2185 + weak B crowding right above at 2189 (0.4 ATR gap -> suppressed)
            { price: 2185, kind: "resistance", touches: 3, zoneLow: 2183, zoneHigh: 2186, index: 2, pattern: "r1" },
            { price: 2189, kind: "resistance", touches: 2, zoneLow: 2188, zoneHigh: 2191, index: 3 },
            { price: 2205, kind: "resistance", touches: 3, zoneLow: 2203, zoneHigh: 2206, index: 1, pattern: "r2" },
            { price: 2225, kind: "resistance", touches: 3, zoneLow: 2223, zoneHigh: 2226, index: 0, pattern: "r1" },
            { price: 2245, kind: "resistance", touches: 3, zoneLow: 2243, zoneHigh: 2246, index: 0 },
            { price: 2265, kind: "resistance", touches: 3, zoneLow: 2263, zoneHigh: 2266, index: 0 },
            // Supports: A+ at 2154 + weak overlapping B at 2151 (suppressed)
            { price: 2154, kind: "support", touches: 3, zoneLow: 2152, zoneHigh: 2156, index: 0, pattern: "s1" },
            { price: 2151, kind: "support", touches: 2, zoneLow: 2149, zoneHigh: 2152, index: 1 },
            { price: 2140, kind: "support", touches: 3, zoneLow: 2138, zoneHigh: 2142, index: 1, pattern: "s2" },
            { price: 2120, kind: "support", touches: 2, zoneLow: 2118, zoneHigh: 2122, index: 0 },
          ],
        },
        candles: sampleCandles,
        currentPrice: 2170,
        atrValue: 10,
      });

      const sups = srBoxes.filter((b) => b.id.startsWith("sr-sup-"));
      const ress = srBoxes.filter((b) => b.id.startsWith("sr-res-"));
      assert.ok(ress.length <= 4, `expected max 4 resistances, got ${ress.length}`);
      assert.ok(sups.length <= 4, `expected max 4 supports, got ${sups.length}`);
      // Crowding weak zone at 2189 (next to A+ 2185) and 2151 (next to A+ 2154) must be suppressed
      assert.equal(ress.some((b) => b.bottom === 2188 && b.top === 2191), false);
      assert.equal(sups.some((b) => b.bottom === 2149 && b.top === 2152), false);
      // Every pair of kept same-side zones maintains clean >= 0.65 ATR edge separation
      const sortedRes = [...ress].sort((a, b) => a.bottom - b.bottom);
      for (let i = 1; i < sortedRes.length; i++) {
        assert.ok(sortedRes[i]!.bottom - sortedRes[i - 1]!.top >= 6.5);
      }
    });

    it("renders BOS/CHoCH/MSS structure breaks and EQ 50% ray in smc_core focus mode", () => {
      const segs = buildCleanSegments({
        indicators: PRESETS.smc_core,
        candles: sampleCandles,
        currentPrice: 2170,
        atrValue: 5,
        decimals: 2,
        structureEvents: [
          { type: "bos", direction: "bull", level: 2164, swingIndex: 1, brokenIndex: 2 },
          { type: "choch", direction: "bear", level: 2152, swingIndex: 0, brokenIndex: 3 },
          { type: "mss", direction: "bull", level: 2171, swingIndex: 3, brokenIndex: 4, displacement: true, hasFvg: true },
        ],
        premiumDiscount: {
          zone: "premium",
          position: 0.72,
          equilibrium: 2162.5,
          dealingRangeHigh: 2180,
          dealingRangeLow: 2145,
          impulse: "up",
          levels: { ote618: 2158.37, ote705: 2155.33, fib50: 2162.5 },
        },
      });

      const mssSeg = segs.find((s) => s.kind === "mss");
      const chochSeg = segs.find((s) => s.kind === "choch");
      const bosSeg = segs.find((s) => s.kind === "bos");
      const eqSeg = segs.find((s) => s.id === "pd-eq-50");
      assert.ok(mssSeg && chochSeg && bosSeg && eqSeg);
      assert.equal(mssSeg!.label, "MSS ⚡");
      assert.equal(chochSeg!.label, "CHoCH");
      assert.equal(bosSeg!.label, "BOS");
      assert.equal(eqSeg!.compactLabel, "EQ 50%");
      assert.equal(eqSeg!.y1, 2162.5);
    });

    it("renders Asia Q25-/Q75+ labels on Gold and auto-hides FX Killzones on 24/7 BTCUSD", () => {
      const asiaSuite: DeskIndicatorSuite = {
        ...mockSuiteData,
        killzones: [
          {
            name: "Asia",
            startTime: 1710000000,
            endTime: 1710000180,
            high: 2912,
            low: 2900,
            range: 12,
            asiaQuantile: "expanded",
            asiaPercentile: 90,
          },
          {
            name: "Asia",
            startTime: 1710086400,
            endTime: 1710086580,
            high: 2904,
            low: 2900,
            range: 4,
            asiaQuantile: "compressed",
            asiaPercentile: 10,
          },
        ],
      };

      const goldBoxes = buildCleanBoxes({
        suite: asiaSuite,
        indicators: PRESETS.xau_session_edge,
        candles: sampleCandles,
        symbol: "XAUUSD",
        timeframe: "m15",
        decimals: 2,
      });
      const kzBoxes = goldBoxes.filter((b) => b.subKind === "killzone");
      assert.equal(kzBoxes.length, 2);
      assert.ok(kzBoxes[0]!.label?.includes("Q75+"));
      assert.ok(kzBoxes[1]!.label?.includes("Q25-"));

      const btcBoxes = buildCleanBoxes({
        suite: asiaSuite,
        indicators: PRESETS.smc_core,
        candles: sampleCandles,
        symbol: "BTCUSD",
        timeframe: "m15",
        decimals: 2,
      });
      assert.equal(btcBoxes.some((b) => b.subKind === "killzone"), false);
    });

    it("deduplicates PDH/PDL rays when htf and liq are both enabled in xau_session_edge", () => {
      const segs = buildCleanSegments({
        suite: mockSuiteData,
        indicators: PRESETS.xau_session_edge,
        candles: sampleCandles,
        currentPrice: 2170,
        atrValue: 10,
        decimals: 2,
        liquiditySweeps: {
          unsweptBsl: [
            {
              id: "liq-pdh",
              side: "buy_side",
              source: "pdh",
              level: 2175,
              originTime: 1710000000,
              originBarIndex: 0,
              status: "unswept",
              members: 1,
            },
          ],
          unsweptSsl: [
            {
              id: "liq-pdl",
              side: "sell_side",
              source: "pdl",
              level: 2145,
              originTime: 1710000000,
              originBarIndex: 0,
              status: "unswept",
              members: 1,
            },
          ],
          liveSweeps: [],
          recentSweeps: [],
          hasRecentLowSweep: false,
          hasRecentHighSweep: false,
          atr: 10,
        },
      });

      assert.equal(segs.some((s) => s.id === "htf-pdh"), false);
      assert.equal(segs.some((s) => s.id === "htf-pdl"), false);
      assert.ok(segs.some((s) => s.id === "liq-pdh"));
      assert.ok(segs.some((s) => s.id === "liq-pdl"));
    });
  });
});

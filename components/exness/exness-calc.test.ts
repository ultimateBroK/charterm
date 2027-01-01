import { describe, expect, it } from "bun:test";
import type { ExnessInstrumentConditions } from "@/lib/exness/types";
import {
  exnessHasEnabledSession,
  exnessIsValidVolume,
  exnessLotFromRisk,
  exnessLotFromUsd,
  exnessLotPresets,
  exnessMargin,
  exnessNotional,
  exnessPnl,
  exnessSpreadCost,
  exnessStopOutBuffer,
  exnessStopOutPrice,
  exnessSwapPerNight,
  exnessTripleSwapDay,
  formatExnessCountdown,
  formatExnessDuration,
  getNextExnessOpenMs,
  groupExnessSessionsByDay,
  parseExnessHmrPeriods,
} from "./exness-calc";

const xau: ExnessInstrumentConditions = {
  instrument: "XAUUSD",
  description: "Gold vs US Dollar",
  internationalName: "XAU/USD",
  category: "Metals",
  baseCurrency: "XAU",
  quoteCurrency: "USD",
  marginCurrency: "XAU",
  pointDigits: 3,
  calcMode: "forex",
  execMode: "instant",
  marginPercent: "1",
  contractSize: "100",
  volumeMin: "0.01",
  volumeMax: "200",
  volumeStep: "0.01",
  swapLong: "0",
  swapShort: "0",
  swapMultipliers: [
    { day: "MON", multiplier: 1 },
    { day: "WED", multiplier: 3 },
  ],
  tradeMode: "enabled",
  tradeSessions: [],
};

const btc: ExnessInstrumentConditions = {
  ...xau,
  instrument: "BTCUSD",
  baseCurrency: "BTC",
  pointDigits: 2,
  contractSize: "1",
  swapLong: "-1136.4",
  swapMultipliers: [{ day: "FRI", multiplier: 3 }],
};

describe("exness-calc", () => {
  it("computes notional, margin, spread cost, and P&L for XAUUSD", () => {
    expect(exnessNotional(xau, 3577.1, 0.01)).toBeCloseTo(3577.1, 2);
    expect(exnessMargin(xau, 3577.1, 0.01, 500)).toBeCloseTo(7.1542, 3);
    expect(exnessSpreadCost(xau, 0.14, 0.1, 3577.1)).toBeCloseTo(1.4, 2);
    expect(exnessPnl(xau, 3570, 3580, 0.1, "buy")).toBeCloseTo(100, 2);
    expect(exnessPnl(xau, 3570, 3580, 0.1, "sell")).toBeCloseTo(-100, 2);
  });

  it("computes swap per night and triple-swap day for BTCUSD", () => {
    expect(exnessSwapPerNight(btc, 1, "buy", 49500)).toBeCloseTo(-11.364, 3);
    expect(exnessTripleSwapDay(btc)).toBe("FRI");
  });

  it("sizes lots from risk percent and USD cost", () => {
    const riskLot = exnessLotFromRisk(xau, 3570, 3560, 100000, 0.5, 500, 100000);
    // $500 risk / ($10 move * 100 oz) = 0.50 lot
    expect(riskLot).toBeCloseTo(0.5, 4);
    const costLot = exnessLotFromUsd(xau, 3577, 500, 71.54, "cost");
    expect(costLot).toBeCloseTo(0.1, 4);
  });

  it("validates volume steps and generates presets", () => {
    expect(exnessIsValidVolume(0.01, xau)).toBe(true);
    expect(exnessIsValidVolume(0.005, xau)).toBe(false);
    expect(exnessIsValidVolume(0.015, xau)).toBe(false);
    expect(exnessLotPresets(xau)).toEqual([0.01, 0.05, 0.1, 0.5]);
  });

  it("computes stop-out buffer using Exness stopout level", () => {
    expect(exnessStopOutBuffer(100000, 0, 0)).toBeNull();
    expect(exnessStopOutBuffer(1000, 200, 0)).toBe(1000);
    expect(exnessStopOutBuffer(1000, 200, 30)).toBe(940);
  });

  it("converts cross pairs like EURJPY using USDJPY mid tick", () => {
    const eurjpy: ExnessInstrumentConditions = {
      ...xau,
      instrument: "EURJPY",
      baseCurrency: "EUR",
      quoteCurrency: "JPY",
      pointDigits: 3,
      contractSize: "100000",
    };
    const crossTicks = { USDJPY: { bid: 150.0, ask: 150.02 } };
    expect(exnessNotional(eurjpy, 171.75, 0.01, "USD", crossTicks)).toBeCloseTo(
      (171750 / 150.01),
      2,
    );
    expect(exnessMargin(eurjpy, 171.75, 0.01, 500, "USD", crossTicks)).toBeCloseTo(
      171750 / 150.01 / 500,
      3,
    );
    expect(exnessSpreadCost(eurjpy, 0.079, 0.01, 171.75, "USD", crossTicks)).toBeCloseTo(
      79 / 150.01,
      3,
    );
    // Without cross tick it safely returns null
    expect(exnessNotional(eurjpy, 171.75, 0.01, "USD")).toBeNull();
  });

  it("estimates stop-out price for buy and sell Exness positions", () => {
    // BTCUSD BUY 10 lots, contractSize=1 => $10 per $1 move
    // equity 95241.80, SO 0% => buffer 95241.80 => drop 9524.18 => 39377.66
    expect(exnessStopOutPrice(btc, 48901.84, 10, "buy", 95241.8, 987.57, 0)).toBeCloseTo(
      39377.66,
      2,
    );
    // With 30% SO => floor 296.271 => buffer 94945.529 => drop 9494.5529
    expect(exnessStopOutPrice(btc, 48901.84, 10, "buy", 95241.8, 987.57, 30)).toBeCloseTo(
      39407.287,
      2,
    );
    // SELL side moves up
    expect(exnessStopOutPrice(btc, 48901.84, 10, "sell", 95241.8, 987.57, 0)).toBeCloseTo(
      58426.02,
      2,
    );
    // Theoretical price <= 0 returns null
    expect(exnessStopOutPrice(btc, 1000, 10, "buy", 95241.8, 987.57, 0)).toBeNull();
  });

  it("computes next Exness enabled session open timestamp and countdown", () => {
    const xauSessions: ExnessInstrumentConditions = {
      ...xau,
      tradeMode: "trading_disabled",
      tradeSessions: [
        { tradeMode: "trading_disabled", weekStartTime: "Sun, 00:00:00", weekEndTime: "Sun, 23:01:29" },
        { tradeMode: "enabled", weekStartTime: "Sun, 23:01:30", weekEndTime: "Sun, 23:04:59" },
        { tradeMode: "enabled", weekStartTime: "Mon, 00:00:00", weekEndTime: "Mon, 21:57:59" },
      ],
    };
    // Fri 2027-01-01 21:12:00 UTC -> Sun 2027-01-03 23:01:30 UTC (49h 49m 30s)
    const nowMs = Date.parse("2027-01-01T21:12:00Z");
    const nextOpen = getNextExnessOpenMs(xauSessions, nowMs);
    expect(nextOpen).toBe(Date.parse("2027-01-03T23:01:30Z"));
    expect(formatExnessCountdown(nextOpen! - nowMs, false)).toBe("2d 1h");
    expect(formatExnessCountdown(nextOpen! - nowMs, true)).toBe("2n 1g");
    expect(exnessHasEnabledSession(xauSessions)).toBe(true);

    // Always-disabled instrument returns null
    const disabledAll: ExnessInstrumentConditions = {
      ...xau,
      tradeMode: "trading_disabled",
      tradeSessions: [
        { tradeMode: "trading_disabled", weekStartTime: "Sun, 00:00:00", weekEndTime: "Sun, 23:59:59" },
      ],
    };
    expect(exnessHasEnabledSession(disabledAll)).toBe(false);
    expect(getNextExnessOpenMs(disabledAll, nowMs)).toBeNull();
    expect(formatExnessCountdown(3 * 3_600_000 + 20 * 60_000, false)).toBe("3h 20m");
    expect(formatExnessCountdown(12 * 60_000, true)).toBe("12p");
  });

  it("classifies HMR periods by event_type and leverage impact against account cap", () => {
    const nowMs = Date.parse("2027-01-08T12:45:00Z");
    const parsed = parseExnessHmrPeriods(
      [
        {
          instrument: "XAUUSD",
          start: "Tue, 05:25:00",
          end: "Tue, 05:31:30",
          leverage: "500",
          raw: { event_type: "periodic", period_id: "p1" },
        },
        {
          instrument: "XAUUSD",
          start: "2027-01-07 09:25:00",
          end: "2027-01-07 09:31:30",
          leverage: "2000",
          raw: { event_type: "regular", period_id: "r1" },
        },
        {
          instrument: "XAUUSD",
          start: "2027-01-08 12:30:00",
          end: "2027-01-08 13:31:30",
          leverage: "100",
          raw: { event_type: "regular", period_id: "r2" },
        },
        {
          instrument: "XAUUSD",
          start: "2027-01-08 12:30:00",
          end: "2027-01-08 13:31:30",
          leverage: "100",
          raw: { event_type: "regular", period_id: "r2-dup" },
        },
      ],
      500,
      nowMs,
    );
    expect(parsed).toHaveLength(3);
    // Active dated event sorted first
    expect(parsed[0].id).toBe("r2");
    expect(parsed[0].isActive).toBe(true);
    expect(parsed[0].impactsAccount).toBe(true);
    expect(parsed[0].marginMultiplier).toBeCloseTo(5, 4);
    expect(formatExnessDuration(parsed[0].durationMin, false)).toBe("1h 2m");

    // 1:2000 does not reduce a 1:500 account
    const r1 = parsed.find((p) => p.id === "r1")!;
    expect(r1.kind).toBe("regular");
    expect(r1.impactsAccount).toBe(false);
    expect(r1.marginMultiplier).toBeNull();

    // Periodic 1:500 sorted last, does not tighten 1:500
    const p1 = parsed.find((p) => p.id === "p1")!;
    expect(p1.kind).toBe("periodic");
    expect(p1.impactsAccount).toBe(false);
  });

  it("merges contiguous weekly trading sessions per day in UTC", () => {
    const grouped = groupExnessSessionsByDay(
      [
        { tradeMode: "trading_disabled", weekStartTime: "Sun, 00:00:00", weekEndTime: "Sun, 23:01:29" },
        { tradeMode: "enabled", weekStartTime: "Sun, 23:01:30", weekEndTime: "Sun, 23:04:59" },
        { tradeMode: "enabled", weekStartTime: "Sun, 23:05:00", weekEndTime: "Sun, 23:59:59" },
      ],
      "utc",
      false,
      0,
    );
    expect(grouped).toHaveLength(1);
    expect(grouped[0].dayLabel).toBe("Sun");
    expect(grouped[0].ranges).toHaveLength(2);
    expect(grouped[0].ranges[0].tradeMode).toBe("trading_disabled");
    expect(grouped[0].ranges[1].tradeMode).toBe("enabled");
    expect(grouped[0].ranges[1].label).toBe("23:01–24:00");
  });
});

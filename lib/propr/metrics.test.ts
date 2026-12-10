import { describe, expect, test } from "bun:test";
import {
  computeBreachPrice,
  deriveProprLiveMetrics,
  filterOpenProprPositions,
  resolveProprPositionValue,
} from "./metrics";
import type { ProprAccountSummary, ProprDailyMetrics, ProprPosition } from "./types";

const BASE_ACCOUNT: ProprAccountSummary = {
  accountId: "urn:prp-account:test",
  kind: "challenge",
  status: "active",
  label: "Free Trial",
  exchange: "hyperliquid",
  currency: "USDC",
  initialBalance: 5000,
  phaseStartingBalance: 5000,
  balance: 4000,
  highWaterMark: 5025,
  crossPositionMargin: 0,
  crossOrderMargin: 0,
  isolatedPositionMargin: 1000,
  isolatedOrderMargin: 0,
  drawdownType: "static",
  maxDrawdownPercent: 6,
  maxDailyLossPercent: 3,
  profitTargetPercent: 10,
  profitSplitPercent: null,
  kycRequired: false,
};

const DAILY_METRICS: ProprDailyMetrics = {
  date: "2026-12-04",
  snapshotAt: "2026-12-04T11:00:00.000Z",
  startingEquity: "5000",
  startingBalance: "4500",
  startingIsolatedPositionMargin: "500",
};

const OPEN_SHORT_GOLD: ProprPosition = {
  positionId: "urn:prp-position:open1",
  accountId: "urn:prp-account:test",
  exchange: "hyperliquid",
  productType: "perp",
  status: "open",
  asset: "xyz:GOLD",
  base: "GOLD",
  quote: "USDC",
  positionSide: "short",
  leverage: "8",
  marginMode: "isolated",
  quantity: "2",
  entryPrice: "3650",
  breakEvenPrice: "3649.5",
  markPrice: "3640",
  unrealizedPnl: "20",
  realizedPnl: "0",
  marginUsed: "1000",
  notionalValue: "7280",
};

describe("Propr live metrics & prop risk formulas", () => {
  test("filterOpenProprPositions drops zero-quantity ghost open positions", () => {
    const ghost: ProprPosition = { ...OPEN_SHORT_GOLD, positionId: "ghost", quantity: "0" };
    const closed: ProprPosition = { ...OPEN_SHORT_GOLD, positionId: "closed", status: "closed" };
    const open = filterOpenProprPositions([OPEN_SHORT_GOLD, ghost, closed]);
    expect(open.map((p) => p.positionId)).toEqual(["urn:prp-position:open1"]);
  });

  test("deriveProprLiveMetrics computes uPnL, equity, isolated liq, daily loss & static DD", () => {
    const result = deriveProprLiveMetrics({
      account: BASE_ACCOUNT,
      positions: [OPEN_SHORT_GOLD],
      dailyMetrics: DAILY_METRICS,
      marks: { "xyz:GOLD": 3630 },
    });

    expect(result.positions).toHaveLength(1);
    const pos = result.positions[0]!;
    // Short 2 GOLD from 3650 -> mark 3630 = +40 USDC uPnL
    expect(pos.unrealizedPnl).toBeCloseTo(40, 6);
    expect(pos.notionalValue).toBeCloseTo(7260, 6);
    expect(pos.roe).toBeCloseTo(0.04, 6);
    // Isolated short liq = entry * (1 + 1/8 - 0.005) = 3650 * 1.12 = 4088
    expect(pos.liquidationPrice).toBeCloseTo(4088, 6);

    // Equity = balance(4000) + totalUpnl(40) + isolatedPositionMargin(1000) = 5040
    expect(result.risk.equity).toBeCloseTo(5040, 6);
    // Daily base = 4500 + 500 = 5000; 3% daily loss -> dailyLimit = 4850; buffer = 190
    expect(result.risk.dailyLossBase).toBeCloseTo(5000, 6);
    expect(result.risk.dailyLimit).toBeCloseTo(4850, 6);
    expect(result.risk.dailyBufferUsd).toBeCloseTo(190, 6);
    // Static DD 6% of 5000 = 300 -> ddLimit = 4700; buffer = 340
    expect(result.risk.ddLimit).toBeCloseTo(4700, 6);
    expect(result.risk.ddBufferUsd).toBeCloseTo(340, 6);
    expect(result.risk.bindingLimit).toBe("daily");
    // Breach price for short qty 2 with $190 daily buffer at mark 3630 -> 3630 + 95 = 3725
    expect(pos.dailyBreachPrice).toBeCloseTo(3725, 6);
    // Profit target +10% on 5000 -> equity 5040 = +0.8%, remaining = 460
    expect(result.risk.profitTargetPct).toBeCloseTo(0.8, 6);
    expect(result.risk.profitRemainingUsd).toBeCloseTo(460, 6);
  });

  test("trailing drawdown clamps ddLimit at initialBalance", () => {
    const trailingAcc: ProprAccountSummary = {
      ...BASE_ACCOUNT,
      balance: 5400,
      isolatedPositionMargin: 0,
      highWaterMark: 5500,
      drawdownType: "trailing",
      maxDrawdownPercent: 6,
    };
    const { risk } = deriveProprLiveMetrics({
      account: trailingAcc,
      positions: [],
      dailyMetrics: null,
    });
    // HWM 5500 - 300 = 5200, clamped to initialBalance 5000
    expect(risk.ddLimit).toBeCloseTo(5000, 6);
    expect(risk.ddBufferUsd).toBeCloseTo(400, 6);
  });

  test("computeBreachPrice returns null when buffer is already exhausted", () => {
    expect(computeBreachPrice(4850, 4800, 3600, 1, "long")).toBeNull();
  });

  test("resolveProprPositionValue prefers live mark, falls back to entry and stored notional", () => {
    expect(
      resolveProprPositionValue({
        quantity: 2,
        markPrice: 3630,
        entryPrice: 3650,
        fallbackNotional: "7280",
      }),
    ).toBeCloseTo(7260, 6);

    expect(
      resolveProprPositionValue({
        quantity: 1.5,
        markPrice: 0,
        entryPrice: 3600,
        fallbackNotional: "5000",
      }),
    ).toBeCloseTo(5400, 6);

    expect(
      resolveProprPositionValue({
        quantity: 0,
        markPrice: 3600,
        entryPrice: 3600,
        fallbackNotional: "3762.05",
      }),
    ).toBeCloseTo(3762.05, 6);
  });
});

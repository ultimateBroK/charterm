import { describe, expect, test } from "bun:test";
import {
  computeOrderEstimatedBreachPrice,
  computeOrderSizing,
  computePositionPassAndBreachPrices,
  computeRiskRewardTriggers,
  computeTpSlEstimatedPnl,
  offsetToTrigger,
  sanitizeDecimalInput,
  sanitizeIntegerInput,
  syncTriggerOffsetPair,
  triggerToOffset,
} from "./propr-order-math";
import type { ProprDerivedAccountRisk } from "@/lib/propr/types";

const BASE_RISK: ProprDerivedAccountRisk = {
  balance: 5000,
  equity: 5000,
  crossWallet: 5000,
  availableBalance: 5000,
  totalUnrealizedPnl: 0,
  crossUnrealizedPnl: 0,
  totalMaintMargin: 0,
  marginRatio: 0,
  highWaterMark: 5000,
  initialBalance: 5000,
  phaseStartingBalance: 5000,
  dailyLossBase: 5000,
  dailyLimit: 4850,
  dailyBufferUsd: 150,
  dailyLossUsedPct: 0,
  ddAmount: 300,
  ddLimit: 4700,
  ddBufferUsd: 300,
  drawdownUsedPct: 0,
  drawdownType: "static",
  maxDrawdownPercent: 6,
  maxDailyLossPercent: 3,
  profitTargetPercent: 10,
  profitTargetPct: 0,
  profitTargetEquity: 5500,
  profitRemainingUsd: 500,
  bindingLimit: "daily",
  bindingBufferUsd: 150,
  statusTone: "safe",
};

describe("Propr Order Math", () => {
  test("computeOrderSizing calculates buying power, base quantity, and margin required", () => {
    const res = computeOrderSizing({
      rawAmount: 4000,
      denomination: "quote",
      refPrice: 2000,
      availableBalance: 5000,
      leverage: 8,
      qtyStep: 0.001,
    });
    expect(res.buyingPowerUsd).toBe(40000);
    expect(res.quantityBase).toBe(2);
    expect(res.orderValueUsd).toBe(4000);
    expect(res.marginRequiredUsd).toBe(500);
    expect(res.utilizationPct).toBeCloseTo(10, 4);
  });

  test("computeOrderEstimatedBreachPrice uses tighter daily limit vs drawdown limit", () => {
    // Daily buffer is $150; 2 GOLD long at $3000 breaches at $3000 - $75 = $2925
    const breachLong = computeOrderEstimatedBreachPrice({
      derivedRisk: BASE_RISK,
      refPrice: 3000,
      quantityBase: 2,
      side: "buy",
    });
    expect(breachLong).toBeCloseTo(2925, 4);

    const breachShort = computeOrderEstimatedBreachPrice({
      derivedRisk: BASE_RISK,
      refPrice: 3000,
      quantityBase: 2,
      side: "sell",
    });
    expect(breachShort).toBeCloseTo(3075, 4);
  });

  test("triggerToOffset and offsetToTrigger invert cleanly in percent and usd modes", () => {
    const tpPct = triggerToOffset({
      kind: "tp",
      side: "buy",
      entryPrice: 3000,
      triggerPrice: 3150,
      quantityBase: 2,
      unit: "percent",
    });
    expect(tpPct).toBeCloseTo(5, 4);

    const backTrigger = offsetToTrigger({
      kind: "tp",
      side: "buy",
      entryPrice: 3000,
      offsetValue: 5,
      quantityBase: 2,
      unit: "percent",
    });
    expect(backTrigger).toBeCloseTo(3150, 4);

    const slUsd = offsetToTrigger({
      kind: "sl",
      side: "buy",
      entryPrice: 3000,
      offsetValue: 100,
      quantityBase: 2,
      unit: "usd",
    });
    expect(slUsd).toBeCloseTo(2950, 4);
  });

  test("computeRiskRewardTriggers computes SL and TP trigger prices in USD and R:R modes", () => {
    const rr = computeRiskRewardTriggers({
      side: "buy",
      entryPrice: 3000,
      quantityBase: 2,
      riskUsd: 100,
      rewardInput: 2.5,
      rewardUnit: "rr",
    });
    expect(rr.slLossUsd).toBe(100);
    expect(rr.tpGainUsd).toBe(250);
    expect(rr.slTrigger).toBeCloseTo(2950, 4);
    expect(rr.tpTrigger).toBeCloseTo(3125, 4);
  });

  test("sanitizeDecimalInput and sanitizeIntegerInput reject letters and enforce valid numeric syntax", () => {
    expect(sanitizeDecimalInput("abc12e3.4.5xyz")).toBe("123.45");
    expect(sanitizeDecimalInput("-50,25", 2)).toBe("50.25");
    expect(sanitizeDecimalInput(".5")).toBe("0.5");
    expect(sanitizeDecimalInput("123.4567", 2)).toBe("123.45");
    expect(sanitizeDecimalInput("abc")).toBe("");
    expect(sanitizeIntegerInput("8x")).toBe("8");
    expect(sanitizeIntegerInput("150abc", 100)).toBe("100");
    expect(sanitizeIntegerInput("abc")).toBe("");
  });

  test("computePositionPassAndBreachPrices computes exact Pass and Breach prices for open positions", () => {
    const res = computePositionPassAndBreachPrices({
      side: "buy",
      entryPrice: 3758.3,
      quantityBase: 1,
      equity: 5003.46,
      positionUnrealizedPnl: 0.6,
      dailyLimit: 4853.11,
      ddLimit: 4700,
      profitTargetEquity: 5500,
    });
    expect(res.estimatedPassPrice).toBeCloseTo(4255.44, 2);
    expect(res.estimatedBreachPrice).toBeCloseTo(3608.55, 2);

    const funded = computePositionPassAndBreachPrices({
      side: "sell",
      entryPrice: 3758.3,
      quantityBase: 1,
      equity: 5000,
      positionUnrealizedPnl: 0,
      dailyLimit: 4850,
      ddLimit: 4700,
      profitTargetEquity: null,
    });
    expect(funded.estimatedPassPrice).toBeNull();
    expect(funded.estimatedBreachPrice).toBeCloseTo(3908.3, 2);
  });

  test("syncTriggerOffsetPair updates TP and SL percent offsets when limit price is entered or changed", () => {
    const tpUpdated = syncTriggerOffsetPair({
      kind: "tp",
      side: "buy",
      entryPrice: 3762.35,
      quantityBase: 1.2,
      priceDecimals: 2,
      triggerInput: "3780.01",
      offsetInput: "0.53",
      offsetUnit: "percent",
      refOrSideChanged: true,
      qtyChanged: false,
    });
    expect(tpUpdated).toEqual({ triggerInput: "3780.01", offsetInput: "0.47" });

    const slUpdated = syncTriggerOffsetPair({
      kind: "sl",
      side: "buy",
      entryPrice: 3762.35,
      quantityBase: 1.2,
      priceDecimals: 2,
      triggerInput: "3756.46",
      offsetInput: "",
      offsetUnit: "percent",
      refOrSideChanged: true,
      qtyChanged: false,
    });
    expect(slUpdated).toEqual({ triggerInput: "3756.46", offsetInput: "0.16" });

    // Clears invalid offset when limit price moves past trigger for Buy/Long
    const tpInvalid = syncTriggerOffsetPair({
      kind: "tp",
      side: "buy",
      entryPrice: 3790,
      quantityBase: 1.2,
      priceDecimals: 2,
      triggerInput: "3780.01",
      offsetInput: "0.47",
      offsetUnit: "percent",
      refOrSideChanged: true,
      qtyChanged: false,
    });
    expect(tpInvalid).toEqual({ triggerInput: "3780.01", offsetInput: "" });
  });

  test("syncTriggerOffsetPair handles usd offset updates, empty-trigger rescue, and focus guard", () => {
    // Updates USD offset when limit price or quantity changes
    const usdUpdated = syncTriggerOffsetPair({
      kind: "tp",
      side: "buy",
      entryPrice: 3762.35,
      quantityBase: 2,
      priceDecimals: 2,
      triggerInput: "3780.01",
      offsetInput: "21.19",
      offsetUnit: "usd",
      refOrSideChanged: false,
      qtyChanged: true,
    });
    expect(usdUpdated).toEqual({ triggerInput: "3780.01", offsetInput: "35.32" });

    // Rescues orphaned offset when refPrice transitions from 0 to a limit price
    const rescued = syncTriggerOffsetPair({
      kind: "tp",
      side: "buy",
      entryPrice: 3762.35,
      quantityBase: 1.2,
      priceDecimals: 2,
      triggerInput: "",
      offsetInput: "0.47",
      offsetUnit: "percent",
      refOrSideChanged: true,
      qtyChanged: false,
    });
    expect(rescued).toEqual({ triggerInput: "3780.03", offsetInput: "0.47" });

    // Does not overwrite offset while user is actively typing in the offset input
    const focused = syncTriggerOffsetPair({
      kind: "tp",
      side: "buy",
      entryPrice: 3762.35,
      quantityBase: 1.2,
      priceDecimals: 2,
      triggerInput: "3780.01",
      offsetInput: "1.",
      offsetUnit: "percent",
      offsetFocused: true,
      refOrSideChanged: true,
      qtyChanged: false,
    });
    expect(focused).toEqual({ triggerInput: "3780.01", offsetInput: "1." });
  });

  test("computeTpSlEstimatedPnl computes signed USD profit/loss and % distance for long and short", () => {
    const tpLong = computeTpSlEstimatedPnl({
      side: "buy",
      entryPrice: 3788.6,
      triggerPrice: 3804.51,
      quantityBase: 1.5,
    });
    expect(tpLong).not.toBeNull();
    expect(tpLong!.estPnl).toBeCloseTo(23.865, 2);
    expect(tpLong!.distancePct).toBeCloseTo(0.4199, 2);

    const slLong = computeTpSlEstimatedPnl({
      side: "buy",
      entryPrice: 3788.6,
      triggerPrice: 3770,
      quantityBase: 1.5,
    });
    expect(slLong!.estPnl).toBeCloseTo(-27.9, 2);
    expect(slLong!.distancePct).toBeCloseTo(-0.4909, 2);

    const tpShort = computeTpSlEstimatedPnl({
      side: "sell",
      entryPrice: 3788.6,
      triggerPrice: 3770,
      quantityBase: 1.5,
    });
    expect(tpShort!.estPnl).toBeCloseTo(27.9, 2);
    expect(tpShort!.distancePct).toBeCloseTo(0.4909, 2);

    expect(
      computeTpSlEstimatedPnl({
        side: "buy",
        entryPrice: 3788.6,
        triggerPrice: 3804.51,
        quantityBase: 0,
      }),
    ).toBeNull();
    expect(
      computeTpSlEstimatedPnl({
        side: "buy",
        entryPrice: 3788.6,
        triggerPrice: 0,
        quantityBase: 1.5,
      }),
    ).toBeNull();
  });
});

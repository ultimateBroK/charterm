import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  evaluateMarketCounterfactual,
  estimatePnlAtPrice,
} from "./market-counterfactual";
import type { Mt5HistoryTrade } from "@/lib/mt5/types";
import type { OhlcBar } from "@/lib/forex/analyze";

describe("market-counterfactual evaluator", () => {
  it("accurately estimates PnL based on trade contract size and volume", () => {
    // 0.04 Lot XAUUSD: $1 move = $4.00 PnL
    const trade: Mt5HistoryTrade = {
      ticket: 44610738,
      symbol: "XAUUSD.x",
      type: "BUY",
      volume: 0.04,
      openPrice: 4179.51,
      closePrice: 4182.42,
      profit: 11.64, // (4182.42 - 4179.51) * 4 = 11.64
    };

    // If price dropped to SL at 4169.51: delta = -10.0 -> PnL = -40.00
    const pnlAtSl = estimatePnlAtPrice(trade, 4169.51);
    assert.equal(pnlAtSl, -40.00);

    // If price rose to TP at 4209.51: delta = +30.0 -> PnL = +120.00
    const pnlAtTp = estimatePnlAtPrice(trade, 4209.51);
    assert.equal(pnlAtTp, 120.00);
  });

  it("detects Protective Exit when price reverses and hits SL after trade close (Ticket #44610738)", () => {
    const trade: Mt5HistoryTrade = {
      ticket: 44610738,
      symbol: "XAUUSD.x",
      type: "BUY",
      volume: 0.04,
      openPrice: 4179.51,
      closePrice: 4182.42,
      sl: 4169.51,
      tp: 4209.51,
      profit: 11.64,
      openTime: "2026-10-16T10:01:03",
      closeTime: "2026-10-16T12:31:30",
    };

    // Candlesticks after exit: price wanders around 4185 then plunges to 4163.14 (breaking SL 4169.51)
    const bars: OhlcBar[] = [
      { timestamp: 1792150200000, open: 4182.0, high: 4185.22, low: 4180.1, close: 4183.0 },
      { timestamp: 1792152000000, open: 4183.0, high: 4184.0, low: 4175.5, close: 4176.14 },
      // Plunge candle hitting SL
      { timestamp: 1792153800000, open: 4176.14, high: 4181.53, low: 4163.14, close: 4166.68 },
      { timestamp: 1792155600000, open: 4166.68, high: 4168.0, low: 4153.0, close: 4155.0 },
    ];

    const result = evaluateMarketCounterfactual(trade, bars);
    assert.equal(result.outcome, "HIT_SL_FIRST");
    assert.equal(result.shadowExitPrice, 4169.51);
    assert.equal(result.shadowPnl, -40.00);
    assert.equal(result.verdict, "ProtectiveExit");
    // Trader made +11.64 while Shadow would have lost -40.00 -> Saved +51.64
    assert.equal(result.deltaPnl, 51.64);
    assert.ok(result.explanationVi.includes("bảo toàn vốn"));
  });

  it("detects genuine Early Exit when price continues to hit TP after trade close", () => {
    const trade: Mt5HistoryTrade = {
      ticket: 999901,
      symbol: "XAUUSD.x",
      type: "BUY",
      volume: 0.04,
      openPrice: 4179.51,
      closePrice: 4182.42,
      sl: 4169.51,
      tp: 4209.51,
      profit: 11.64,
      closeTime: "2026-10-16T12:31:30",
    };

    // Candlesticks continuing upward and hitting TP 4209.51
    const bars: OhlcBar[] = [
      { timestamp: 1792150200000, open: 4182.0, high: 4195.0, low: 4181.0, close: 4192.0 },
      { timestamp: 1792152000000, open: 4192.0, high: 4212.0, low: 4188.0, close: 4210.0 }, // Hits TP
    ];

    const result = evaluateMarketCounterfactual(trade, bars);
    assert.equal(result.outcome, "HIT_TP_FIRST");
    assert.equal(result.shadowExitPrice, 4209.51);
    assert.equal(result.shadowPnl, 120.00);
    assert.equal(result.verdict, "EarlyExit");
    // Trader made +11.64, missed 120.00 - 11.64 = -108.36
    assert.equal(result.deltaPnl, -108.36);
  });

  it("handles SELL orders correctly when SL is above and TP is below", () => {
    const trade: Mt5HistoryTrade = {
      ticket: 999902,
      symbol: "EURUSD",
      type: "SELL",
      volume: 1.0,
      openPrice: 1.1000,
      closePrice: 1.0980, // +20 pips ($200)
      sl: 1.1050,         // -50 pips (-$500)
      tp: 1.0900,         // +100 pips (+$1000)
      profit: 200,
      closeTime: "2026-10-16T12:31:30",
    };

    // Market reverses and shoots up to 1.1060 (hitting SL 1.1050)
    const bars: OhlcBar[] = [
      { timestamp: 1792150200000, open: 1.0980, high: 1.1020, low: 1.0970, close: 1.1010 },
      { timestamp: 1792152000000, open: 1.1010, high: 1.1060, low: 1.1000, close: 1.1055 },
    ];

    const result = evaluateMarketCounterfactual(trade, bars);
    assert.equal(result.outcome, "HIT_SL_FIRST");
    assert.equal(result.shadowExitPrice, 1.1050);
    assert.equal(result.shadowPnl, -500);
    assert.equal(result.verdict, "ProtectiveExit");
    assert.equal(result.deltaPnl, 700); // 200 - (-500) = +$700 saved
  });

  it("classifies broker SL fill with commission as Disciplined with 0 delta (no fake ProtectiveExit)", () => {
    const trade: Mt5HistoryTrade = {
      ticket: 54416030,
      symbol: "XAUUSD.x",
      type: "SELL",
      volume: 0.04,
      openPrice: 3630.63,
      closePrice: 3640.63,
      sl: 3640.63,
      tp: 3610.63,
      profit: -40.0,
      swap: 0,
      commission: -0.4,
      openTime: "2026-11-28T00:47:00.000Z",
      closeTime: "2026-11-28T00:55:00.000Z",
    };

    const bars: OhlcBar[] = [
      { timestamp: Date.parse("2026-11-28T00:30:00.000Z"), open: 3631, high: 3642, low: 3629, close: 3641 },
      { timestamp: Date.parse("2026-11-28T01:00:00.000Z"), open: 3641, high: 3645, low: 3638, close: 3643 },
    ];

    const result = evaluateMarketCounterfactual(
      trade,
      bars,
      Date.parse("2026-11-28T00:55:00.000Z"),
      Date.parse("2026-11-28T00:47:00.000Z")
    );
    assert.equal(result.outcome, "NEITHER_HIT");
    assert.equal(result.verdict, "Disciplined");
    assert.equal(result.shadowPnl, -40.4);
    assert.equal(result.deltaPnl, 0);
  });

  it("classifies broker TP fill with commission as Disciplined with 0 delta (no fake EarlyExit)", () => {
    const trade: Mt5HistoryTrade = {
      ticket: 54313163,
      symbol: "XAUUSD.x",
      type: "SELL",
      volume: 0.04,
      openPrice: 3679.03,
      closePrice: 3649.03,
      sl: 3689.03,
      tp: 3649.03,
      profit: 120.0,
      swap: 0,
      commission: -0.2,
      openTime: "2026-11-27T16:31:00.000Z",
      closeTime: "2026-11-27T20:20:00.000Z",
    };

    const bars: OhlcBar[] = [
      { timestamp: Date.parse("2026-11-27T20:00:00.000Z"), open: 3655, high: 3656, low: 3648, close: 3649 },
      { timestamp: Date.parse("2026-11-27T20:30:00.000Z"), open: 3649, high: 3652, low: 3644, close: 3646 },
    ];

    const result = evaluateMarketCounterfactual(
      trade,
      bars,
      Date.parse("2026-11-27T20:20:00.000Z"),
      Date.parse("2026-11-27T16:31:00.000Z")
    );
    assert.equal(result.outcome, "NEITHER_HIT");
    assert.equal(result.verdict, "Disciplined");
    assert.equal(result.shadowPnl, 119.8);
    assert.equal(result.deltaPnl, 0);
  });

  it("excludes pre-entry bars before openTsUtcMs to avoid false ProtectiveExit or EarlyExit", () => {
    const openMs = Date.parse("2026-11-27T10:15:00.000Z");
    const closeMs = Date.parse("2026-11-27T10:25:00.000Z");
    const trade: Mt5HistoryTrade = {
      ticket: 555001,
      symbol: "XAUUSD.x",
      type: "BUY",
      volume: 0.1,
      openPrice: 3650.0,
      closePrice: 3655.0,
      sl: 3640.0,
      tp: 3670.0,
      profit: 50.0,
      swap: 0,
      commission: 0,
      openTime: new Date(openMs).toISOString(),
      closeTime: new Date(closeMs).toISOString(),
    };

    // Bar at 10:00 includes a pre-entry wick to 3635 (below SL 3640) before trade opened at 10:15;
    // post-exit bar at 10:30 stays inside [3651, 3660].
    const bars: OhlcBar[] = [
      { timestamp: Date.parse("2026-11-27T10:00:00.000Z"), open: 3645, high: 3656, low: 3635, close: 3654 },
      { timestamp: Date.parse("2026-11-27T10:30:00.000Z"), open: 3654, high: 3660, low: 3651, close: 3658 },
    ];

    const result = evaluateMarketCounterfactual(trade, bars, closeMs, openMs);
    assert.equal(result.outcome, "NEITHER_HIT");
    assert.equal(result.verdict, "Disciplined");
    assert.equal(result.deltaPnl, 0);
  });

  it("maintains net PnL parity with swap and commission on real EarlyExit and ProtectiveExit", () => {
    const trade: Mt5HistoryTrade = {
      ticket: 555002,
      symbol: "XAUUSD.x",
      type: "BUY",
      volume: 0.04,
      openPrice: 4179.51,
      closePrice: 4182.42,
      sl: 4169.51,
      tp: 4209.51,
      profit: 11.64,
      swap: -0.5,
      commission: -0.4,
      openTime: "2026-10-16T10:01:03.000Z",
      closeTime: "2026-10-16T12:31:30.000Z",
    };

    const bars: OhlcBar[] = [
      { timestamp: 1792153800000, open: 4176.14, high: 4181.53, low: 4163.14, close: 4166.68 },
    ];

    const result = evaluateMarketCounterfactual(trade, bars);
    assert.equal(result.verdict, "ProtectiveExit");
    // shadowPnl = -40.00 + (-0.90) = -40.90; actualPnl = 11.64 - 0.90 = 10.74; delta = 51.64
    assert.equal(result.shadowPnl, -40.9);
    assert.equal(result.deltaPnl, 51.64);
  });
});

import { describe, expect, test } from "bun:test";
import { resolveProprLocalizedText } from "./metrics";
import {
  adaptProprOpenOrders,
  adaptProprSnapshotToMt5,
  buildProprRiskGuardConfig,
  hashProprIdToNumber,
  toChartermDisplaySymbol,
} from "./mt5-adapter";
import type { ProprPortfolioSnapshot } from "./types";

const SAMPLE_SNAPSHOT: ProprPortfolioSnapshot = {
  configured: true,
  fetchedAt: 1_764_856_000_000,
  stale: false,
  env: "live",
  health: { gateway: "OK", core: "OK" },
  user: { userId: "urn:prp-user:1", profile: { username: "ultimateBroK" } },
  accounts: [
    {
      accountId: "urn:prp-account:EVHany1w7hCy",
      kind: "challenge",
      status: "active",
      label: "Free Trial",
      phaseName: "Phase 1",
      exchange: "hyperliquid",
      currency: "USDC",
      initialBalance: 5000,
      phaseStartingBalance: 5000,
      balance: 5021.14,
      highWaterMark: 5025.7,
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
    },
  ],
  selectedAccountId: "urn:prp-account:EVHany1w7hCy",
  selectedAccount: {
    accountId: "urn:prp-account:EVHany1w7hCy",
    kind: "challenge",
    status: "active",
    label: "Free Trial",
    phaseName: "Phase 1",
    exchange: "hyperliquid",
    currency: "USDC",
    initialBalance: 5000,
    phaseStartingBalance: 5000,
    balance: 5021.14,
    highWaterMark: 5025.7,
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
  },
  dailyMetrics: {
    date: "2026-12-04",
    snapshotAt: "2026-12-04T11:00:00.000Z",
    startingEquity: "5000",
    startingBalance: "5000",
    startingIsolatedPositionMargin: "0",
  },
  leverageLimits: { defaults: { commodity: 5 }, overrides: { "xyz:GOLD": 8 } },
  openPositions: [
    {
      positionId: "urn:prp-position:openGold",
      accountId: "urn:prp-account:EVHany1w7hCy",
      exchange: "hyperliquid",
      productType: "perp",
      status: "open",
      asset: "xyz:GOLD",
      base: "GOLD",
      quote: "USDC",
      positionSide: "long",
      leverage: "8",
      marginMode: "isolated",
      quantity: "1.5",
      entryPrice: "3700",
      markPrice: "3710",
      unrealizedPnl: "15",
      realizedPnl: "0",
      marginUsed: "1000",
      notionalValue: "5565",
      cumulativeFunding: "0.2",
      cumulativeTradingFees: "0.8",
      createdAt: "2026-12-04T14:00:00.000Z",
    },
  ],
  closedPositions: [
    {
      positionId: "urn:prp-position:closedGold",
      accountId: "urn:prp-account:EVHany1w7hCy",
      exchange: "hyperliquid",
      productType: "perp",
      status: "closed",
      asset: "xyz:GOLD",
      base: "GOLD",
      quote: "USDC",
      positionSide: "short",
      leverage: "8",
      marginMode: "isolated",
      quantity: "0",
      entryPrice: "3643.7",
      markPrice: "3633.3",
      unrealizedPnl: "0",
      realizedPnl: "22.58",
      marginUsed: "998.46",
      notionalValue: "0",
      cumulativeTradingFees: "1.44",
      createdAt: "2026-12-04T13:01:29.865Z",
      closedAt: "2026-12-04T13:16:13.153Z",
      closeReason: "user_requested",
    },
  ],
  openOrders: [
    {
      orderId: "urn:prp-order:sl1",
      intentId: "01TEST",
      accountId: "urn:prp-account:EVHany1w7hCy",
      positionId: "urn:prp-position:openGold",
      exchange: "hyperliquid",
      productType: "perp",
      asset: "xyz:GOLD",
      base: "GOLD",
      quote: "USDC",
      type: "stop_market",
      side: "sell",
      positionSide: "long",
      timeInForce: "GTC",
      status: "open",
      quantity: "1.5",
      triggerPrice: "3685",
      reduceOnly: true,
      closePosition: false,
      cumulativeQuantity: "0",
      cumulativeQuote: "0",
      createdAt: "2026-12-04T14:00:01.000Z",
      updatedAt: "2026-12-04T14:00:01.000Z",
    },
    {
      orderId: "urn:prp-order:tp1",
      intentId: "01TEST2",
      accountId: "urn:prp-account:EVHany1w7hCy",
      positionId: "urn:prp-position:openGold",
      exchange: "hyperliquid",
      productType: "perp",
      asset: "xyz:GOLD",
      base: "GOLD",
      quote: "USDC",
      type: "take_profit_market",
      side: "sell",
      positionSide: "long",
      timeInForce: "GTC",
      status: "open",
      quantity: "1.5",
      triggerPrice: "3740",
      reduceOnly: true,
      closePosition: false,
      cumulativeQuantity: "0",
      cumulativeQuote: "0",
      createdAt: "2026-12-04T14:00:01.000Z",
      updatedAt: "2026-12-04T14:00:01.000Z",
    },
  ],
  recentOrders: [],
  trades: [
    {
      tradeId: "urn:prp-trade:close1",
      accountId: "urn:prp-account:EVHany1w7hCy",
      orderId: "urn:prp-order:c1",
      positionId: "urn:prp-position:closedGold",
      exchange: "hyperliquid",
      productType: "perp",
      type: "close",
      liquidityType: "taker",
      asset: "xyz:GOLD",
      base: "GOLD",
      quote: "USDC",
      side: "buy",
      positionSide: "short",
      quantity: "2.1922",
      price: "3633.4",
      quoteQuantity: "7965.14",
      fee: "0.72",
      feeAsset: "USDC",
      feeRate: "0.00009",
      leverage: "8",
      marginMode: "isolated",
      realizedPnl: "22.58",
      positionSizeBefore: "2.1922",
      slippage: "0",
      markPriceAtOrder: "3633.4",
      isLiquidation: false,
      executedAt: "2026-12-04T13:16:13.184Z",
      createdAt: "2026-12-04T13:16:13.136Z",
    },
  ],
  derivedPositions: [],
  derivedRisk: null,
  marks: { "xyz:GOLD": 3710 },
};

describe("Propr -> MT5 unified read-only adapter", () => {
  test("hashProprIdToNumber is deterministic and within 8-digit range", () => {
    const a = hashProprIdToNumber("urn:prp-account:EVHany1w7hCy");
    const b = hashProprIdToNumber("urn:prp-account:EVHany1w7hCy");
    expect(a).toBe(b);
    expect(a).toBeGreaterThanOrEqual(10_000_000);
    expect(a).toBeLessThan(100_000_000);
  });

  test("toChartermDisplaySymbol maps Hyperliquid HIP-3 & crypto assets to Charterm symbols", () => {
    expect(toChartermDisplaySymbol("xyz:GOLD")).toBe("XAUUSD");
    expect(toChartermDisplaySymbol("BTC")).toBe("BTCUSD");
    expect(toChartermDisplaySymbol("xyz:XYZ100")).toBe("NAS100");
    expect(toChartermDisplaySymbol("xyz:NVDA")).toBe("NVDA");
  });

  test("adaptProprSnapshotToMt5 maps account, live WS mark, SL/TP orders, history, and exact risk rules", () => {
    const bundle = adaptProprSnapshotToMt5(SAMPLE_SNAPSHOT, { "xyz:GOLD": 3720 });
    expect(bundle).not.toBeNull();
    if (!bundle) return;

    // Live mark 3720 vs entry 3700 on 1.5 LONG => +30 floating profit
    expect(bundle.account.broker).toBe("Propr (Hyperliquid)");
    expect(bundle.account.floatingProfit).toBeCloseTo(30, 6);
    // Equity = balance(5021.14) + floating(30) + isolatedPositionMargin(1000) = 6051.14
    expect(bundle.account.equity).toBeCloseTo(6051.14, 2);
    expect(bundle.account.dailyStartingEquity).toBe(5000);
    expect(bundle.account.isLive).toBe(true);

    // Open position mapped with SL/TP from open orders
    expect(bundle.positions).toHaveLength(1);
    const pos = bundle.positions[0]!;
    expect(pos.symbol).toBe("XAUUSD");
    expect(pos.type).toBe("BUY");
    expect(pos.currentPrice).toBe(3720);
    expect(pos.profit).toBeCloseTo(30, 6);
    expect(pos.sl).toBe(3685);
    expect(pos.tp).toBe(3740);

    // Closed position reconstructed with exact volume & close price from trades
    expect(bundle.history).toHaveLength(1);
    const hist = bundle.history[0]!;
    expect(hist.symbol).toBe("XAUUSD");
    expect(hist.type).toBe("SELL");
    expect(hist.volume).toBeCloseTo(2.1922, 4);
    expect(hist.openPrice).toBeCloseTo(3643.7, 2);
    expect(hist.closePrice).toBeCloseTo(3633.4, 2);
    expect(hist.profit).toBeCloseTo(22.58, 2);
    expect(hist.commission).toBeCloseTo(-1.44, 2);

    // Exact RiskGuardConfig from Propr rules
    expect(bundle.riskConfig.firm).toBe("propr");
    expect(bundle.riskConfig.preset).toBe("propr_p1");
    expect(bundle.riskConfig.modelId).toBe("propr_classic_1step");
    expect(bundle.riskConfig.initialBalance).toBe(5000);
    expect(bundle.riskConfig.maxDailyLossPercent).toBe(3);
    expect(bundle.riskConfig.maxTotalLossPercent).toBe(6);
    expect(bundle.riskConfig.profitTargetPercent).toBe(10);
    expect(bundle.riskConfig.drawdownType).toBe("static");
  });

  test("buildProprRiskGuardConfig maps trailing funded accounts correctly", () => {
    const cfg = buildProprRiskGuardConfig({
      ...SAMPLE_SNAPSHOT.selectedAccount!,
      kind: "funded_a_book",
      drawdownType: "trailing",
      profitTargetPercent: null,
    });
    expect(cfg.firm).toBe("propr");
    expect(cfg.preset).toBe("propr_funded");
    expect(cfg.modelId).toBe("propr_classic_2step");
    expect(cfg.phase).toBe("funded");
    expect(cfg.profitTargetPercent).toBe(0);
    expect(cfg.drawdownType).toBe("trailing_equity");
  });

  test("resolveProprLocalizedText normalizes Node undici 8-locale objects to plain strings", () => {
    const localizedName = {
      de: "Free Trial",
      en: "Free Trial",
      es: "Free Trial",
      fr: "Essai gratuit",
      it: "Free Trial",
      ja: "Free Trial",
      pt: "Free Trial",
      zh: "Free Trial",
    };
    const localizedPhase = { en: "Phase 1", fr: "Phase 1" };

    expect(resolveProprLocalizedText(localizedName, "Fallback")).toBe("Free Trial");
    expect(resolveProprLocalizedText(localizedPhase)).toBe("Phase 1");
    expect(resolveProprLocalizedText({ de: "Nur Deutsch" }, "Fallback")).toBe("Nur Deutsch");
    expect(resolveProprLocalizedText(null, "Fallback")).toBe("Fallback");

    // Adapter also stays safe if an un-normalized localized object slips into selectedAccount
    const dirtySnap = {
      ...SAMPLE_SNAPSHOT,
      selectedAccount: {
        ...SAMPLE_SNAPSHOT.selectedAccount!,
        label: localizedName as unknown as string,
        phaseName: localizedPhase as unknown as string,
      },
    };
    const adapted = adaptProprSnapshotToMt5(dirtySnap);
    expect(adapted?.account.name).toBe("Free Trial · Phase 1");
    expect(adapted?.riskConfig.presetName).toBe("Propr Free Trial · Phase 1");
  });

  test("adaptProprOpenOrders maps entry limit orders with grouped SL/TP and omits open-position SL/TP", () => {
    const snapWithLimit: ProprPortfolioSnapshot = {
      ...SAMPLE_SNAPSHOT,
      openOrders: [
        ...SAMPLE_SNAPSHOT.openOrders,
        {
          orderId: "urn:prp-order:lim-buy",
          intentId: "01LIM1",
          orderGroupId: "01GRP1",
          accountId: "urn:prp-account:EVHany1w7hCy",
          positionId: null,
          exchange: "hyperliquid",
          productType: "perp",
          asset: "xyz:GOLD",
          base: "GOLD",
          quote: "USDC",
          type: "limit",
          side: "buy",
          positionSide: "long",
          timeInForce: "GTX",
          status: "open",
          quantity: "1.0",
          price: "3660",
          reduceOnly: false,
          closePosition: false,
          cumulativeQuantity: "0.25",
          cumulativeQuote: "915",
          createdAt: "2026-12-04T14:05:00.000Z",
          updatedAt: "2026-12-04T14:05:00.000Z",
        },
        {
          orderId: "urn:prp-order:lim-sl",
          intentId: "01LIMSL",
          orderGroupId: "01GRP1",
          accountId: "urn:prp-account:EVHany1w7hCy",
          positionId: null,
          exchange: "hyperliquid",
          productType: "perp",
          asset: "xyz:GOLD",
          base: "GOLD",
          quote: "USDC",
          type: "stop_market",
          side: "sell",
          positionSide: "long",
          timeInForce: "GTC",
          status: "pending",
          quantity: "1.0",
          triggerPrice: "3640",
          reduceOnly: true,
          closePosition: false,
          cumulativeQuantity: "0",
          cumulativeQuote: "0",
          createdAt: "2026-12-04T14:05:00.000Z",
          updatedAt: "2026-12-04T14:05:00.000Z",
        },
        {
          orderId: "urn:prp-order:lim-tp",
          intentId: "01LIMTP",
          orderGroupId: "01GRP1",
          accountId: "urn:prp-account:EVHany1w7hCy",
          positionId: null,
          exchange: "hyperliquid",
          productType: "perp",
          asset: "xyz:GOLD",
          base: "GOLD",
          quote: "USDC",
          type: "take_profit_market",
          side: "sell",
          positionSide: "long",
          timeInForce: "GTC",
          status: "pending",
          quantity: "1.0",
          triggerPrice: "3720",
          reduceOnly: true,
          closePosition: false,
          cumulativeQuantity: "0",
          cumulativeQuote: "0",
          createdAt: "2026-12-04T14:05:00.000Z",
          updatedAt: "2026-12-04T14:05:00.000Z",
        },
      ],
    };

    const adapted = adaptProprSnapshotToMt5(snapWithLimit);
    expect(adapted).not.toBeNull();
    expect(adapted!.pendingOrders).toHaveLength(1);
    const lim = adapted!.pendingOrders[0]!;
    expect(lim.id).toBe("urn:prp-order:lim-buy");
    expect(lim.symbol).toBe("XAUUSD");
    expect(lim.side).toBe("BUY");
    expect(lim.orderType).toBe("limit");
    expect(lim.price).toBe(3660);
    expect(lim.volume).toBe(1);
    expect(lim.filledVolume).toBe(0.25);
    expect(lim.sl).toBe(3640);
    expect(lim.tp).toBe(3720);
    expect(lim.timeInForce).toBe("GTX");

    // Existing open position SL/TP orders are not duplicated in pendingOrders
    expect(adaptProprOpenOrders(SAMPLE_SNAPSHOT.openOrders, SAMPLE_SNAPSHOT.openPositions)).toEqual([]);
  });

  test("preserves Propr cumulativeFunding sign (positive = credit, negative = fee) for positions and history", () => {
    const snapWithFunding: ProprSnapshot = {
      ...SAMPLE_SNAPSHOT,
      trades: [],
      closedPositions: [
        {
          ...SAMPLE_SNAPSHOT.closedPositions[0]!,
          positionId: "urn:prp-position:shortCredit",
          realizedPnl: "10.00",
          cumulativeTradingFees: "1.00",
          cumulativeFunding: "0.35",
        },
        {
          ...SAMPLE_SNAPSHOT.closedPositions[0]!,
          positionId: "urn:prp-position:longDebit",
          positionSide: "long",
          realizedPnl: "5.00",
          cumulativeTradingFees: "1.00",
          cumulativeFunding: "-0.20",
        },
      ],
    };

    const adapted = adaptProprSnapshotToMt5(snapWithFunding);
    expect(adapted).not.toBeNull();
    // Open position has cumulativeFunding = "+0.2" credit
    expect(adapted!.positions[0]!.swap).toBeCloseTo(0.2, 6);
    expect(adapted!.positions[0]!.commission).toBeCloseTo(-0.8, 6);

    const byComment = (needle: string) =>
      adapted!.history.find((h) => h.ticket !== 0 && h.comment?.includes(needle) === false && h.profit === (needle === "short" ? 10 : 5));
    const shortTrade = byComment("short")!;
    const longTrade = byComment("long")!;
    expect(shortTrade.swap).toBeCloseTo(0.35, 6);
    expect(shortTrade.commission).toBeCloseTo(-1.0, 6);
    expect(longTrade.swap).toBeCloseTo(-0.2, 6);
    expect(longTrade.commission).toBeCloseTo(-1.0, 6);

    // Net realized matches gross - fees + funding = (10 + 5) - 2 + (0.35 - 0.20) = 13.15
    const net = adapted!.history.reduce((s, h) => s + h.profit + h.swap + h.commission, 0);
    expect(net).toBeCloseTo(13.15, 6);
  });
});

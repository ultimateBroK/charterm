import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { I18nProvider } from "@/lib/i18n";
import { GateKpiStrip } from "./gate-kpi-strip";
import type { GateAccountSnapshot, GateFxRates } from "@/lib/gate/types";

const SAMPLE_FX: GateFxRates = {
  btcUsdt: 60000,
  usdVnd: 25800,
  spotPricesUsdt: { BTC: 60000, SOL: 72, USDT: 1 },
  updatedAt: 1795804851394,
  fxFallback: false,
};

function makeSnapshot(unrealizedPnl = -7.83): GateAccountSnapshot {
  return {
    accountUid: 17776706,
    fetchedAt: 1795804851394,
    stale: false,
    unifiedMode: "classic",
    totalBalanceUsdt: null,
    totalBalanceBtc: null,
    feeInfo: {
      userId: 17776706,
      takerFee: 0.001,
      makerFee: 0.001,
      futuresTakerFee: 0.0005,
      futuresMakerFee: 0.0002,
      deliveryTakerFee: 0.00016,
      deliveryMakerFee: -0.00015,
      gtDiscount: false,
      gtTakerFee: 0,
      gtMakerFee: 0,
      loanFee: 0.18,
    },
    stockAssets: {
      equity: 144.88,
      balance: 0.46,
      available: 0.46,
      outable: 0.46,
      loanAmount: 0,
      buyPower: 0,
      leverage: 0,
      positionMarketValue: 144.42,
      positionPnl: unrealizedPnl,
      todayPnl: 2.5,
      userExists: true,
      marginEnabled: false,
    },
    stockPositions: [],
    stockOpenOrders: [],
    stockOrderHistory: [],
    stockTransactions: [],
    earnLends: [],
    earnInterestRecords: [],
    earnLendRecords: [],
    spotBalances: [],
    spotOpenOrdersCount: 0,
    smallBalances: [],
    deposits: [],
    withdrawals: [],
    futures: null,
    unified: null,
    tradfiAssets: null,
    metrics: {
      totalNavUsdt: 146.12,
      totalNavBtc: 0.002435,
      unrealizedPnlUsdt: unrealizedPnl,
      todayPnlUsdt: 2.5,
      stocksEquityUsdt: 144.88,
      stocksCashUsdt: 0.46,
      stocksMarketValueUsdt: 144.42,
      stocksCostBasisUsdt: 152.27,
      stocksRoiPct: -5.15,
      totalDividendsUsdt: 0.0874,
      totalStockFeesUsdt: 0.15,
      totalStockDepositedUsdt: 150,
      earnTotalUsdt: 0.93,
      spotTotalUsdt: 0.31,
      futuresTotalUsdt: 0,
      walletAllocations: [],
      holdingAllocations: [],
      dividendCurve: [],
    },
    modules: {},
  };
}

describe("GateKpiStrip", () => {
  it("renders 4 KPI cards in USDT, BTC, and VND without NaN", () => {
    const htmlUsdt = renderToString(
      <I18nProvider locale="vi">
        <GateKpiStrip snapshot={makeSnapshot(-7.83)} fx={SAMPLE_FX} currency="USDT" />
      </I18nProvider>,
    );
    expect(htmlUsdt).toContain("146.12");
    expect(htmlUsdt).toContain("144.88");
    expect(htmlUsdt).toContain("text-destructive");
    expect(htmlUsdt).not.toContain("NaN");

    const htmlBtc = renderToString(
      <I18nProvider locale="en">
        <GateKpiStrip snapshot={makeSnapshot(12.5)} fx={SAMPLE_FX} currency="BTC" />
      </I18nProvider>,
    );
    expect(htmlBtc).toContain("BTC");
    expect(htmlBtc).toContain("text-[var(--success)]");
    expect(htmlBtc).not.toContain("NaN");

    const htmlVnd = renderToString(
      <I18nProvider locale="vi">
        <GateKpiStrip snapshot={makeSnapshot(0)} fx={SAMPLE_FX} currency="VND" />
      </I18nProvider>,
    );
    expect(htmlVnd).toContain("₫");
    expect(htmlVnd).not.toContain("NaN");
  });

  it("renders safe empty state when snapshot is null", () => {
    const html = renderToString(
      <I18nProvider locale="vi">
        <GateKpiStrip snapshot={null} fx={null} currency="USDT" />
      </I18nProvider>,
    );
    expect(html).toContain("0.00");
    expect(html).not.toContain("NaN");
  });
});

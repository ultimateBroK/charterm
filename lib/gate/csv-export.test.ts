import { describe, expect, it } from "bun:test";
import {
  buildGateEarnInterestCsv,
  buildGateOrdersCsv,
  buildGatePositionsCsv,
  buildGateTransactionsCsv,
  sanitizeCsvCell,
} from "./csv-export";
import type { GateAccountSnapshot } from "./types";

function makeCsvSnapshot(): GateAccountSnapshot {
  return {
    accountUid: 17776706,
    fetchedAt: 1795804851394,
    stale: false,
    unifiedMode: "classic",
    totalBalanceUsdt: null,
    totalBalanceBtc: null,
    feeInfo: null,
    stockAssets: null,
    stockPositions: [
      {
        symbol: "VOO",
        symbolDesc: 'Vanguard "S&P 500", ETF',
        iconLink: "",
        exchange: "us",
        quoteCurrency: "USD",
        tradeStatus: "post_market",
        volume: 0.2,
        available: 0.2,
        avgCostPrice: 704.4,
        lastPrice: 670.04,
        marketValue: 134.008,
        costBasis: 140.88,
        positionPnl: -6.87,
        todayPnl: 2.28,
        pnlRatePct: -4.87,
        commissionRate: 0.0005,
        weightPct: 92.8,
      },
    ],
    stockOpenOrders: [],
    stockOrderHistory: [
      {
        orderId: "72057594050316998",
        symbol: "SCHD",
        symbolDesc: "Schwab US Dividend ETF",
        exchange: "us",
        side: "buy",
        priceType: "market",
        status: 3,
        statusDesc: "Filled",
        volume: 0.02,
        fillVolume: 0.02,
        price: 34.57,
        avgFillPrice: 34.43,
        commission: 0.01,
        timeSetup: 1792491019,
        timeDone: 1792491019,
      },
    ],
    stockTransactions: [
      {
        refId: "1323729821",
        asset: "USDT",
        symbol: "JEPQ",
        symbolDisplay: "=CMD|calc",
        type: "dividend",
        typeDesc: "Dividend",
        change: 0.08735364,
        balance: 0.46798654,
        time: 1794206707,
        taxRate: 0.1,
      },
    ],
    earnLends: [],
    earnInterestRecords: [
      {
        currency: "SOL",
        interest: 0.00000004,
        actualRate: 0.00000373,
        status: 1,
        createTime: 1795802520428,
        valueUsdt: 0.00000287,
      },
    ],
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
      totalNavBtc: 0.00244,
      unrealizedPnlUsdt: -7.83,
      todayPnlUsdt: 2.5,
      stocksEquityUsdt: 144.88,
      stocksCashUsdt: 0.46,
      stocksMarketValueUsdt: 144.42,
      stocksCostBasisUsdt: 152.27,
      stocksRoiPct: -5.15,
      totalDividendsUsdt: 0.08735364,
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

describe("Gate CSV exporter", () => {
  it("neutralizes formula injection prefixes and escapes commas/quotes", () => {
    expect(sanitizeCsvCell("=SUM(A1:A2)")).toBe(`"'=SUM(A1:A2)"`);
    expect(sanitizeCsvCell("+cmd|' /C calc'!A0")).toBe(`"'+cmd|' /C calc'!A0"`);
    expect(sanitizeCsvCell("-1+1")).toBe(`"'-1+1"`);
    expect(sanitizeCsvCell("@mention")).toBe(`"'@mention"`);
    expect(sanitizeCsvCell('Vanguard "S&P 500", ETF')).toBe('"Vanguard ""S&P 500"", ETF"');
    expect(sanitizeCsvCell(-6.87)).toBe("-6.87");
  });

  it("includes UTF-8 BOM and builds all 4 Gate CSV reports safely", () => {
    const snap = makeCsvSnapshot();
    const posCsv = buildGatePositionsCsv(snap);
    const ordCsv = buildGateOrdersCsv(snap);
    const txCsv = buildGateTransactionsCsv(snap);
    const earnCsv = buildGateEarnInterestCsv(snap);

    expect(posCsv.startsWith("\uFEFF")).toBe(true);
    expect(posCsv).toContain("VOO");
    expect(posCsv).toContain('"Vanguard ""S&P 500"", ETF"');
    expect(ordCsv).toContain("72057594050316998");
    expect(txCsv).toContain(`"'=CMD|calc"`);
    expect(earnCsv).toContain("SOL");
  });
});

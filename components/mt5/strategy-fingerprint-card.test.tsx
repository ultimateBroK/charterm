import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import type { StrategyFingerprintReport } from "@/lib/desk/strategy-fingerprint";
import type { Mt5AccountSummary, Mt5HistoryTrade } from "@/lib/mt5/types";
import { StrategyFingerprintCard } from "./strategy-fingerprint-card";

const PROPR_ACCOUNT: Mt5AccountSummary = {
  login: 12345678,
  name: "Fighting · Phase 1",
  broker: "Propr (Hyperliquid)",
  server: "Propr-Challenge-Live",
  currency: "USDC",
  balance: 5109.35,
  equity: 5109.35,
  margin: 0,
  freeMargin: 5109.35,
  marginLevel: 0,
  floatingProfit: 0,
  leverage: 10,
  isLive: true,
  lastUpdated: "2026-12-28T21:00:00.000Z",
};

const PROPR_TRADES: Mt5HistoryTrade[] = [
  {
    ticket: 11111,
    symbol: "XAUUSD",
    type: "BUY",
    volume: 0.004,
    openPrice: 2650,
    closePrice: 2660,
    profit: 40,
    swap: 0,
    commission: -0.5,
    openTime: "2026-12-28T14:00:00.000Z",
    closeTime: "2026-12-28T15:00:00.000Z",
  },
];

const MOCK_REPORT: StrategyFingerprintReport = {
  symbol: "XAUUSD",
  brokerOffsetHours: 0,
  totalTrades: 34,
  candlesMatchedCount: 34,
  netPnl: 109.35,
  winRate: 44.1,
  profitFactor: 1.38,
  dominantStrategy: {
    archetype: "smc_breaker_retest",
    styleCode: "SMC/OB_DYNAMIC_NO_SLTP",
    titleVi: "Retest Breaker / OB / FVG + Pullback (Intraday Execution)",
    titleEn: "SMC Breaker / OB / FVG Retest + Pullback (Intraday Execution)",
    subtitleVi: "Chuyên XAUUSD (100%), thiên hướng Short.",
    subtitleEn: "XAUUSD specialist (100%), short-biased.",
    confidence: 92,
  },
  sizingDna: {
    dominantSymbol: "XAUUSD",
    singleSymbolPct: 100,
    dominantLot: 1.5,
    fixedLotPct: 58.8,
    medianSlDistance: 0,
    medianTpDistance: 0,
    medianPlannedRR: 0,
    fixedSlPct: 0,
    trailingOrBeCount: 1,
    reEntryAfterLossCount: 5,
    reEntryNetPnl: 130.01,
    freshEntryNetPnl: -20.66,
    stackedCount: 0,
    losersReachedOneRCount: 0,
  },
  clusters: [
    {
      archetype: "smc_breaker_retest",
      shortTag: "SMC/OB",
      labelVi: "Retest Breaker / OB / FVG",
      labelEn: "SMC Breaker / OB / FVG Retest",
      count: 16,
      sharePct: 47.1,
      wins: 8,
      losses: 8,
      winRate: 50,
      netPnl: 79.37,
      profitFactor: 1.57,
      avgPlannedRR: 0,
      avgRealizedRR: 0,
      avgDurationMin: 210,
      avgMae: 9.33,
      avgMfe: 19.05,
    },
  ],
  dimensions: {
    byKillzone: [
      { key: "outside_kz", labelVi: "Ngoài Killzone", labelEn: "Outside Killzones", trades: 9, wins: 7, winRate: 77.8, netPnl: 193.73, profitFactor: 3.1 },
      { key: "london_close", labelVi: "Đóng Cửa London", labelEn: "London Close KZ", trades: 6, wins: 1, winRate: 16.7, netPnl: -49.42, profitFactor: 0.2 },
    ],
    byH1Alignment: [
      { key: "aligned", labelVi: "Thuận cấu trúc H1", labelEn: "Aligned with H1", trades: 18, wins: 6, winRate: 33.3, netPnl: -22.5, profitFactor: 0.8 },
      { key: "counter", labelVi: "Ngược cấu trúc H1", labelEn: "Counter H1", trades: 16, wins: 9, winRate: 56.3, netPnl: 131.85, profitFactor: 2.0 },
    ],
    byDirection: [
      { key: "SELL", labelVi: "SELL (Short)", labelEn: "SELL (Short)", trades: 26, wins: 13, winRate: 50, netPnl: 158.54, profitFactor: 1.7 },
      { key: "BUY", labelVi: "BUY (Long)", labelEn: "BUY (Long)", trades: 8, wins: 2, winRate: 25, netPnl: -49.19, profitFactor: 0.4 },
    ],
    byExitReason: [
      { key: "MANUAL_PROFIT", labelVi: "Chốt tay có lãi", labelEn: "Manual Profit", trades: 15, wins: 15, winRate: 100, netPnl: 398.39, profitFactor: 99.99 },
      { key: "MANUAL_LOSS", labelVi: "Cắt tay lỗ", labelEn: "Manual Loss", trades: 18, wins: 0, winRate: 0, netPnl: -288.26, profitFactor: 0 },
    ],
    byEntryType: [
      { key: "fresh", labelVi: "Lệnh mới", labelEn: "Fresh Setup", trades: 29, wins: 11, winRate: 37.9, netPnl: -20.66, profitFactor: 0.9 },
      { key: "reentry", labelVi: "Vào lại sau SL", labelEn: "Re-entry Post-SL (<2h)", trades: 5, wins: 4, winRate: 80, netPnl: 130.01, profitFactor: 4.5 },
    ],
  },
  strengthsVi: ["Nhóm lệnh mới +$-20.66"],
  strengthsEn: ["Effective Second-Chance Re-entries: netted +$130.01 (fresh setups at +$-20.66)."],
  leaksVi: ["Net $-49.42"],
  leaksEn: ["Weakest timing window is London Close KZ: Net $-49.42 (16.7% WR)."],
  openPositions: [],
  trades: [
    {
      ticket: 76511529,
      symbol: "XAUUSD",
      type: "SELL",
      volume: 1.5,
      openPrice: 3607.12,
      closePrice: 3591.5,
      sl: 0,
      tp: 0,
      openTimeUtcMs: 1798460700000,
      closeTimeUtcMs: 1798470000000,
      netPnl: 30.71,
      durationMin: 155,
      slDistance: 0,
      tpDistance: 0,
      plannedRR: 0,
      realizedRR: 0,
      mae: 1.1,
      mfe: 15.6,
      exitReason: "MANUAL_PROFIT",
      sessionId: "london",
      killzoneId: "outside_kz",
      h4Bias: "bull",
      h1Bias: "bull",
      m15Bias: "bear",
      alignedH1: false,
      alignedH4: false,
      pdZone: "premium",
      pdPosition: 0.72,
      nearPdhl: false,
      matchedZones: ["H1_OB(bull/breaker)", "M15_FVG(bull)", "M5_FVG(bear)"],
      candlestickTriggers: [],
      archetype: "smc_breaker_retest",
      archetypeShortTag: "SMC/OB",
      archetypeLabelVi: "Retest Breaker / OB / FVG",
      archetypeLabelEn: "SMC Breaker / OB / FVG Retest",
      confidence: 88,
      isReEntryAfterLoss: false,
      isStackedWithPrev: false,
      candleMatched: true,
    },
  ],
};

describe("StrategyFingerprintCard", () => {
  it("renders provider-scoped loading state for Propr without MT5-only copy", () => {
    const html = renderToString(
      <StrategyFingerprintCard
        provider="propr"
        account={PROPR_ACCOUNT}
        history={PROPR_TRADES}
        positions={[]}
        historyCount={PROPR_TRADES.length}
      />,
    );

    expect(html).toContain("PROPR");
    expect(html).toContain("Propr");
    expect(html).toContain("Gate");
    expect(html).not.toContain("from MT5 history");
    expect(html).not.toContain("No MT5 trade history");
  });

  it("renders Gate Demo scope cleanly without MT5-only loading copy", () => {
    const html = renderToString(
      <StrategyFingerprintCard
        provider="demo"
        account={{ ...PROPR_ACCOUNT, broker: "Gate Demo" }}
        history={PROPR_TRADES}
        positions={[]}
      />,
    );

    expect(html).toContain("GATE DEMO");
    expect(html).not.toContain("from MT5 history");
  });

  it("renders redesigned strategy dossier with sanitized signed copy and split matrices", () => {
    const html = renderToString(
      <StrategyFingerprintCard
        provider="propr"
        account={PROPR_ACCOUNT}
        history={PROPR_TRADES}
        positions={[]}
        initialReport={MOCK_REPORT}
      />,
    );

    expect(html).toContain("+$109.35");
    expect(html).toContain("92%");
    expect(html).toContain("Mẫu hình nào tạo ra lợi thế?");
    expect(html).toContain("Khung giờ nào sinh lãi?");
    expect(html).toContain("-$20.66");
    expect(html).toContain("-$49.42");
    expect(html).not.toContain("+$-");
    expect(html).not.toContain("$-49.42");
    expect(html).toContain("H1_OB(bull/breaker)");
    expect(html).toContain("M15_FVG(bull)");
  });
});

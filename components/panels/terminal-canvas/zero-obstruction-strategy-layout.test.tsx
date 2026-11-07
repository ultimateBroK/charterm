import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "bun:test";
import { StrategyHeaderPopover } from "./strategy-header-popover";
import { PriceActionStrategyDock } from "@/components/desk/price-action-strategy-dock";
import type { UsePriceActionStrategyReturn } from "./use-price-action-strategy";
import type { PriceActionSignal } from "@/lib/signals/price-action-engine";

const mockAplusSignal: PriceActionSignal = {
  symbol: "XAUUSD",
  timeframe: "m15",
  htfTimeframe: "h4",
  stance: "buy",
  setup: "liquidity_sweep_reversal",
  setupNameVi: "Mục 6.3: Liquidity Sweep Reversal",
  setupNameEn: "6.3 Liquidity Sweep Reversal",
  executionModel: "confirmation",
  executionStatus: "pending",
  entryPrice: 2650.0,
  entryMin: 2649.0,
  entryMax: 2651.0,
  stopLoss: 2645.0,
  takeProfit1: 2662.0,
  takeProfit2: 2675.0,
  rrRatio: 2.4,
  lotSize: 0.25,
  riskUsd: 50,
  riskPercent: 0.5,
  accountBalance: 10000,
  invalidation: "Candle close below 2645.0",
  invalidationVi: "Giá đóng nến M15 dưới 2645.0 hủy setup",
  scorecard: {
    totalScore: 8,
    maxPossibleScore: 9,
    grade: "A",
    direction: "buy",
    setupName: "6.3 Liquidity Sweep Reversal",
    entryPrice: 2650.0,
    stopLoss: 2645.0,
    takeProfit: 2662.0,
    riskRewardRatio: 2.4,
    htfTimeframe: "H4",
    htfBias: "bullish",
    executable: true,
    suggestedRiskPct: 0.5,
    actionVi: "Vào lệnh MUA 0.25 Lot",
    actionEn: "Enter BUY 0.25 Lot",
    items: [
      {
        id: "htf_bias",
        name: "HTF Trend Alignment",
        nameVi: "Cấu trúc HTF (D1/H4) thuận chiều",
        maxScore: 2,
        score: 2,
        reason: "Bullish structure aligned",
        reasonVi: "Cấu trúc tăng đồng thuận H4/D1",
      },
      {
        id: "fresh_poi",
        name: "Fresh POI Zone",
        nameVi: "Vùng POI nguyên bản (Fresh)",
        maxScore: 2,
        score: 2,
        reason: "Untested demand zone",
        reasonVi: "Vùng cầu nguyên bản chưa qua kiểm tra",
      },
      {
        id: "rejection_candle",
        name: "Rejection/Displacement Candle",
        nameVi: "Nến từ chối / Xác nhận xung lực",
        maxScore: 1,
        score: 1,
        reason: "Strong rejection pin bar",
        reasonVi: "Nến pin bar từ chối đáy mạnh",
      },
      {
        id: "liquidity_sweep",
        name: "Liquidity Sweep",
        nameVi: "Quét thanh khoản (Liquidity Sweep)",
        maxScore: 1,
        score: 1,
        reason: "Sell-side liquidity swept",
        reasonVi: "Đã quét sạch SSL dưới đáy phiên Á",
      },
      {
        id: "killzone",
        name: "Killzone Alignment",
        nameVi: "Khung giờ vàng (ICT Killzone)",
        maxScore: 1,
        score: 1,
        reason: "London Killzone active",
        reasonVi: "Trong phiên London Killzone",
      },
      {
        id: "news_filter",
        name: "High Impact News Blackout",
        nameVi: "Bộ lọc tin tức đỏ",
        maxScore: 1,
        score: 1,
        reason: "No high impact news within 30m",
        reasonVi: "Không có tin đỏ trong vòng 30 phút",
      },
      {
        id: "risk_reward",
        name: "Risk:Reward >= 2.0",
        nameVi: "Tỷ lệ R:R >= 2.0",
        maxScore: 1,
        score: 1,
        reason: "R:R is 2.4",
        reasonVi: "Tỷ lệ R:R đạt 2.4R (>= 2.0R)",
      },
    ],
  },
  executable: true,
  notesVi: ["Tín hiệu A+ đủ chuẩn vào lệnh theo Section 9.2"],
  notesEn: ["A+ setup confirmed per Section 9.2"],
  timestamp: 1710000000,
};

const mockStrategyEnabled: UsePriceActionStrategyReturn = {
  isEnabled: true,
  setIsEnabled: () => {},
  toggleIsEnabled: () => {},
  executionModel: "confirmation",
  setExecutionModel: () => {},
  showHistoricalSignals: false,
  setShowHistoricalSignals: () => {},
  toggleHistoricalSignals: () => {},
  selectedSetupFilter: "all",
  setSelectedSetupFilter: () => {},
  signal: mockAplusSignal,
  levels: [],
  boxes: [],
  markers: [],
  historicalTrades: [],
  candles: [],
  htfTimeframe: "h4",
  isCalculating: false,
  evaluateTrade: () => null,
  evaluatedTrade: null,
};

const mockStrategyDisabled: UsePriceActionStrategyReturn = {
  ...mockStrategyEnabled,
  isEnabled: false,
  signal: null,
};

describe("Zero-Obstruction Institutional Strategy Layout", () => {
  describe("StrategyHeaderPopover", () => {
    it("renders compact trigger when strategy is disabled", () => {
      const html = renderToString(
        <StrategyHeaderPopover
          strategy={mockStrategyDisabled}
          decimals={2}
        />
      );
      expect(html).toContain("PA 2026");
      expect(html).toContain("Price Action 2026 Strategy Menu");
    });

    it("renders active stance badge and score when strategy is enabled", () => {
      const html = renderToString(
        <StrategyHeaderPopover
          strategy={mockStrategyEnabled}
          decimals={2}
        />
      );
      expect(html).toContain("BUY");
      expect(html).toContain("(8/9 A)");
    });
  });

  describe("PriceActionStrategyDock", () => {
    it("renders activation card when strategy is disabled", () => {
      const html = renderToString(
        <PriceActionStrategyDock
          strategy={mockStrategyDisabled}
          symbol="XAUUSD"
          timeframe="m15"
          decimals={2}
        />
      );
      expect(html).toContain("Chiến Lược Price Action 2026 Chưa Kích Hoạt");
      expect(html).toContain("Kích hoạt Chiến Lược PA 2026");
    });

    it("renders institutional 3-column Bento layout when enabled with A+ signal", () => {
      const html = renderToString(
        <PriceActionStrategyDock
          strategy={mockStrategyEnabled}
          symbol="XAUUSD"
          timeframe="m15"
          decimals={2}
        />
      );

      // Column 1: Stance & Execution
      expect(html).toContain("TÍN HIỆU &amp; THỰC THI");
      expect(html).toContain("MUA (BUY)");
      expect(html).toContain("Mục 6.3: Liquidity Sweep Reversal");
      expect(html).toContain("Vào lệnh MT5: BUY 0.25 Lot");
      expect(html).toContain("Quy tắc hủy setup");

      // Column 2: Levels & Sizing
      expect(html).toContain("MỨC GIÁ &amp; QUẢN LÝ VỐN");
      expect(html).toContain("GIÁ VÀO (ENTRY)");
      expect(html).toContain("2650.00");
      expect(html).toContain("STOP LOSS (-1.0R)");
      expect(html).toContain("2645.00");
      expect(html).toContain("TAKE PROFIT 1 (+2.4R)");
      expect(html).toContain("2662.00");
      expect(html).toContain("1:2.4");
      expect(html).toContain("0.25 Lot");
      expect(html).toContain("$10,000");

      // Column 3: 9-Point Scorecard
      expect(html).toContain("9 TIÊU CHÍ GATEKEEPER");
      expect(html).toContain("8/9 điểm (A)");
      expect(html).toContain("ĐẠT CHUẨN A+ (CHO PHÉP VÀO LỆNH)");
      expect(html).toContain("Cấu trúc HTF (D1/H4) thuận chiều");
      expect(html).toContain("Vùng POI nguyên bản (Fresh)");
      expect(html).toContain("Quét thanh khoản (Liquidity Sweep)");
      expect(html).toContain("Khung giờ vàng (ICT Killzone)");
    });

    it("shows HTF advisory when timeframe is D1 or W1", () => {
      const html = renderToString(
        <PriceActionStrategyDock
          strategy={mockStrategyEnabled}
          symbol="XAUUSD"
          timeframe="d1"
          decimals={2}
        />
      );
      expect(html).toContain("Khung D1 là HTF");
    });
  });
});

import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { calculatePositionSizeTool } from "./calculate-position-size";
import { getRiskExposureTool } from "./get-risk-exposure";
import { getTradeAnalyticsTool } from "./get-trade-analytics";
import { exportTradeJournalTool } from "./export-trade-journal";
import { tradeMemoryTool } from "./trade-memory";
import { evaluatePlanTool } from "./evaluate-plan";

describe("toModelOutput across MT5 and Risk Tools", () => {
  it("calculatePositionSizeTool toModelOutput returns concise summaryVi and handles errors", () => {
    assert.ok(calculatePositionSizeTool.toModelOutput, "must define toModelOutput");

    // Success case
    const successRes = calculatePositionSizeTool.toModelOutput({
      output: {
        symbol: "XAUUSD",
        direction: "BUY",
        recommendedLot: 0.15,
        summaryVi: "Khối lượng đề xuất: 0.15 Lot. Rủi ro: $150.",
      },
    });
    assert.equal(successRes.type, "text");
    assert.equal(successRes.value, "Khối lượng đề xuất: 0.15 Lot. Rủi ro: $150.");

    // Error case
    const errRes = calculatePositionSizeTool.toModelOutput({
      output: { error: "Mức giá không hợp lệ" },
    });
    assert.ok(errRes.value.includes("Lỗi tính khối lượng: Mức giá không hợp lệ"));
  });

  it("getRiskExposureTool toModelOutput returns riskLevel and warnings without token flooding", () => {
    assert.ok(getRiskExposureTool.toModelOutput, "must define toModelOutput");

    const rawPayload = {
      accountSummary: { balance: 10000, equity: 9800, margin: 500, marginLevel: 1960 },
      riskLevel: "HEALTHY",
      totalOpenLots: 0.5,
      positions: Array.from({ length: 20 }, (_, i) => ({ ticket: i, symbol: "EURUSD", volume: 0.1 })),
      summaryVi: "ĐÁNH GIÁ RỦI RO: HEALTHY. Margin Level 1960%.",
    };

    const modelRes = getRiskExposureTool.toModelOutput({ output: rawPayload });
    assert.equal(modelRes.type, "text");
    assert.equal(modelRes.value, "ĐÁNH GIÁ RỦI RO: HEALTHY. Margin Level 1960%.");

    // Verify token footprint reduction
    const rawLen = JSON.stringify(rawPayload).length;
    const modelLen = modelRes.value.length;
    assert.ok(modelLen < rawLen * 0.2, "toModelOutput must achieve >80% size reduction over raw payload");
  });

  it("getTradeAnalyticsTool toModelOutput formats concise performance metrics", () => {
    assert.ok(getTradeAnalyticsTool.toModelOutput, "must define toModelOutput");

    const rawPayload = {
      totalTrades: 50,
      winRate: 64.5,
      netProfit: 1250,
      profitFactor: 2.1,
      summaryVi: "THỐNG KÊ: Win Rate 64.5% | Net Profit $1,250 | Profit Factor 2.1",
    };

    const res = getTradeAnalyticsTool.toModelOutput({ output: rawPayload });
    assert.equal(res.type, "text");
    assert.equal(res.value, rawPayload.summaryVi);
  });

  it("exportTradeJournalTool toModelOutput returns compact summary instead of thousands of table characters", () => {
    assert.ok(exportTradeJournalTool.toModelOutput, "must define toModelOutput");

    const hugeJournal = "# JOURNAL\n" + "| a | b | c |\n".repeat(200);
    const rawPayload = {
      totalTrades: 200,
      winRate: 58.0,
      totalPnl: 3400.5,
      journalMarkdown: hugeJournal,
    };

    const res = exportTradeJournalTool.toModelOutput({ output: rawPayload });
    assert.equal(res.type, "text");
    assert.ok(res.value.includes("200 lệnh, Winrate 58%, Net PnL $3400.5"));
    assert.ok(res.value.length < 200, "Must be under 200 chars to protect LLM context");
  });

  it("tradeMemoryTool toModelOutput formats all memory actions compactly", () => {
    assert.ok(tradeMemoryTool.toModelOutput, "must define toModelOutput");

    // Saved
    const savedRes = tradeMemoryTool.toModelOutput({
      output: { kind: "trade_memory_saved", symbol: "XAUUSD", message: "Đã lưu bài học thành công." },
    });
    assert.equal(savedRes.value, "Đã lưu bài học thành công.");

    // Pattern probabilities
    const patternRes = tradeMemoryTool.toModelOutput({
      output: {
        kind: "pattern_probabilities",
        symbol: "XAUUSD",
        patterns: [{ pattern: "BOS_PULLBACK", winRate: 75, total: 20 }],
      },
    });
    assert.ok(patternRes.value.includes("BOS_PULLBACK: 75%"));

    // Overview
    const overviewRes = tradeMemoryTool.toModelOutput({
      output: {
        kind: "trade_memory_overview",
        symbol: "EURUSD",
        totalMemories: 12,
        winRate: 66.7,
      },
    });
    assert.ok(overviewRes.value.includes("12 bài học (Winrate 66.7%)"));
  });

  it("evaluatePlanTool toModelOutput outputs summaryVi and handles errors", () => {
    assert.ok(evaluatePlanTool.toModelOutput, "must define toModelOutput");

    const successRes = evaluatePlanTool.toModelOutput({
      output: {
        summaryVi: "Lệnh BUY XAUUSD: Đã dính TP tại 2660. Lợi nhuận +60 pips.",
      },
    });
    assert.equal(successRes.value, "Lệnh BUY XAUUSD: Đã dính TP tại 2660. Lợi nhuận +60 pips.");

    const errRes = evaluatePlanTool.toModelOutput({
      output: { error: "Không lấy được dữ liệu nến" },
    });
    assert.ok(errRes.value.includes("Lỗi đánh giá kế hoạch: Không lấy được dữ liệu nến"));
  });
});

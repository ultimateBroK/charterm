import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { accountJournalTool } from "./account-journal";
import { accountRiskTool } from "./account-risk";
import { accountSizeTool } from "./account-size";
import { marketAnalyzeTool } from "./market-analyze";
import { marketPlaybookTool } from "./market-playbook";
import { proprAccountTool } from "./propr-account";
import { tradeMemoryTool } from "./trade-memory";

describe("toModelOutput across Unified Account, Propr & Market Tools", () => {
  it("accountSizeTool toModelOutput returns concise summaryVi and handles errors", () => {
    assert.ok(accountSizeTool.toModelOutput, "must define toModelOutput");

    const successRes = accountSizeTool.toModelOutput({
      output: {
        symbol: "XAUUSD",
        direction: "BUY",
        recommendedLot: 0.15,
        summaryVi: "Khối lượng đề xuất: 0.15 Lot. Rủi ro: $150.",
      },
    } as never);
    assert.equal(successRes.type, "text");
    assert.equal(successRes.value, "Khối lượng đề xuất: 0.15 Lot. Rủi ro: $150.");

    const errRes = accountSizeTool.toModelOutput({
      output: { error: "Mức giá không hợp lệ" },
    } as never);
    assert.ok(errRes.value.includes("Lỗi tính khối lượng: Mức giá không hợp lệ"));
  });

  it("accountRiskTool toModelOutput returns summary without token flooding", () => {
    assert.ok(accountRiskTool.toModelOutput, "must define toModelOutput");

    const rawPayload = {
      accountSummary: { balance: 10000, equity: 9800, margin: 500, marginLevel: 1960 },
      riskLevel: "HEALTHY",
      totalOpenLots: 0.5,
      positions: Array.from({ length: 20 }, (_, i) => ({ ticket: i, symbol: "EURUSD", volume: 0.1 })),
      summaryVi: "ĐÁNH GIÁ RỦI RO: HEALTHY. Margin Level 1960%.",
    };

    const modelRes = accountRiskTool.toModelOutput({ output: rawPayload } as never);
    assert.equal(modelRes.type, "text");
    assert.equal(modelRes.value, "ĐÁNH GIÁ RỦI RO: HEALTHY. Margin Level 1960%.");
    assert.ok(modelRes.value.length < JSON.stringify(rawPayload).length * 0.2);
  });

  it("accountJournalTool toModelOutput formats analytics and compact journal summary", () => {
    assert.ok(accountJournalTool.toModelOutput, "must define toModelOutput");

    const analyticsRes = accountJournalTool.toModelOutput({
      output: {
        includeJournal: false,
        totalTrades: 50,
        winRate: 64.5,
        netProfit: 1250,
        profitFactor: 2.1,
        summaryVi: "THỐNG KÊ: Win Rate 64.5% | Net Profit $1,250 | Profit Factor 2.1",
      },
    } as never);
    assert.equal(analyticsRes.value, "THỐNG KÊ: Win Rate 64.5% | Net Profit $1,250 | Profit Factor 2.1");

    const hugeJournal = "# JOURNAL\n" + "| a | b | c |\n".repeat(200);
    const journalRes = accountJournalTool.toModelOutput({
      output: {
        includeJournal: true,
        totalTrades: 200,
        winRate: 58.0,
        totalPnl: 3400.5,
        journalMarkdown: hugeJournal,
      },
    } as never);
    assert.ok(journalRes.value.includes("200 lệnh, Winrate 58%, Net PnL $3400.5"));
    assert.ok(journalRes.value.length < 200);
  });

  it("proprAccountTool toModelOutput surfaces Propr summary and errors cleanly", () => {
    assert.ok(proprAccountTool.toModelOutput, "must define toModelOutput");

    const okRes = proprAccountTool.toModelOutput({
      output: { summaryVi: "PROPR [LIVE] B-Book | Equity=$10,200 | Buffer=$450" },
    } as never);
    assert.equal(okRes.value, "PROPR [LIVE] B-Book | Equity=$10,200 | Buffer=$450");

    const errRes = proprAccountTool.toModelOutput({
      output: { error: "Chưa cấu hình Propr API key" },
    } as never);
    assert.ok(errRes.value.includes("Lỗi Propr: Chưa cấu hình Propr API key"));
  });

  it("tradeMemoryTool toModelOutput formats all memory actions compactly", () => {
    assert.ok(tradeMemoryTool.toModelOutput, "must define toModelOutput");

    const savedRes = tradeMemoryTool.toModelOutput({
      output: { kind: "trade_memory_saved", symbol: "XAUUSD", message: "Đã lưu bài học thành công." },
    } as never);
    assert.equal(savedRes.value, "Đã lưu bài học thành công.");

    const patternRes = tradeMemoryTool.toModelOutput({
      output: {
        kind: "pattern_probabilities",
        symbol: "XAUUSD",
        patterns: [{ pattern: "BOS_PULLBACK", winRate: 75, total: 20 }],
      },
    } as never);
    assert.ok(patternRes.value.includes("BOS_PULLBACK: 75%"));

    const overviewRes = tradeMemoryTool.toModelOutput({
      output: {
        kind: "trade_memory_overview",
        symbol: "EURUSD",
        totalMemories: 12,
        winRate: 66.7,
      },
    } as never);
    assert.ok(overviewRes.value.includes("12 bài học (Winrate 66.7%)"));
  });

  it("marketAnalyzeTool toModelOutput handles position_eval and errors", () => {
    assert.ok(marketAnalyzeTool.toModelOutput, "must define toModelOutput");

    const successRes = marketAnalyzeTool.toModelOutput({
      output: {
        intent: "position_eval",
        modelBrief: "XAUUSD M15 | POS_EVAL=Lệnh BUY XAUUSD: Đã dính TP tại 2660.",
      },
    } as never);
    assert.ok(successRes.value.includes("POS_EVAL=Lệnh BUY XAUUSD"));

    const errRes = marketAnalyzeTool.toModelOutput({
      output: { error: "Không lấy được dữ liệu nến" },
    } as never);
    assert.ok(errRes.value.includes("Tool error: Không lấy được dữ liệu nến"));
  });

  it("marketPlaybookTool toModelOutput summarizes brief and errors cleanly", () => {
    assert.ok(marketPlaybookTool.toModelOutput, "must define toModelOutput");

    const okRes = marketPlaybookTool.toModelOutput({
      output: {
        kind: "market_playbook",
        mode: "evaluate",
        modelBrief: "PLAYBOOK_EVAL XAUUSD M5 | verdict=WAIT grade=B(6/9)",
      },
    } as never);
    assert.ok(okRes.value.includes("PLAYBOOK_EVAL XAUUSD M5"));

    const errRes = marketPlaybookTool.toModelOutput({
      output: { error: "Thiếu dữ liệu nến" },
    } as never);
    assert.ok(errRes.value.includes("Lỗi Playbook Engine: Thiếu dữ liệu nến"));
  });
});

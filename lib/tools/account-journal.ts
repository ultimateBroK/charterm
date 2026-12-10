import { tool, zodSchema } from "ai";
import { z } from "zod";

import { analyzeBehavioralBiases } from "@/lib/desk/behavioral-bias-engine";
import type { Mt5HistoryTrade } from "@/lib/mt5/types";
import {
  AccountSourceSchema,
  filterHistoryByPeriod,
  formatToolModelOutput,
  HistoryPeriodSchema,
  loadAccountDataForTools,
} from "./shared";

export const AccountJournalInputSchema = z.object({
  period: HistoryPeriodSchema.default("all").describe(
    "Khoảng thời gian: 'today' | 'this_week' | 'this_month' | 'all' (mặc định 'all').",
  ),
  symbolFilter: z
    .string()
    .optional()
    .describe("Lọc theo sản phẩm (vd: XAUUSD, BTC), bỏ trống để lấy tất cả."),
  includeJournal: z
    .boolean()
    .optional()
    .default(false)
    .describe("true = kèm bảng Nhật ký Markdown chi tiết từng lệnh đã đóng."),
  includeAudit: z
    .boolean()
    .optional()
    .default(true)
    .describe("true = kèm phân tích kỷ luật & thiên kiến tâm lý (Revenge/FOMO/EarlyExit/Disposition/Anchoring)."),
  title: z.string().optional().describe("Tiêu đề nhật ký nếu includeJournal=true."),
  source: AccountSourceSchema.optional()
    .default("auto")
    .describe("Nguồn lịch sử: auto | mt5 | propr."),
  accountId: z.string().optional().describe("ID tài khoản Propr nếu source='propr'."),
});

export type AccountJournalInput = z.infer<typeof AccountJournalInputSchema>;

export const accountJournalTool = tool({
  description:
    "Thống kê hiệu suất giao dịch (Win Rate, Profit Factor, R:R thực tế, Net PnL, cặp tốt/xấu) và xuất Nhật ký Markdown chi tiết cho MT5 hoặc Propr.",
  inputSchema: zodSchema(AccountJournalInputSchema),
  execute: async ({
    period = "all",
    symbolFilter,
    includeJournal = false,
    includeAudit = true,
    title,
    source = "auto",
    accountId,
  }: AccountJournalInput) => {
    try {
      const accData = await loadAccountDataForTools({ source, accountId });
      let history = filterHistoryByPeriod(accData.history || [], period);

      if (symbolFilter) {
        const cleanSymbol = symbolFilter.toUpperCase().trim();
        history = history.filter((h) => h.symbol.toUpperCase().includes(cleanSymbol));
      }

      const now = new Date();
      const todayStr = now.toISOString().split("T")[0]!;

      if (history.length === 0) {
        return {
          provider: accData.provider,
          period,
          includeJournal,
          totalTrades: 0,
          tradeCount: 0,
          totalPnl: 0,
          totalNetProfit: 0,
          winRate: 0,
          stats: {
            totalTrades: 0,
            winTrades: 0,
            lossTrades: 0,
            breakEvenCount: 0,
            winRate: 0,
            totalPnl: 0,
            netProfit: 0,
            profitFactor: 0,
            realizedRrRatio: 0,
            avgWin: 0,
            avgLoss: 0,
            grossProfit: 0,
            grossLoss: 0,
            bestTrade: null,
            worstTrade: null,
          },
          symbolBreakdown: [],
          trades: [],
          journalMarkdown: includeJournal
            ? `### 📓 NHẬT KÝ GIAO DỊCH (${period.toUpperCase()})\n\nKhông có vị thế nào được hoàn tất trong khoảng thời gian được chọn.`
            : undefined,
          summaryVi: `Chưa ghi nhận lệnh giao dịch nào trong lịch sử cho khoảng thời gian '${period}'${symbolFilter ? ` (Symbol: ${symbolFilter})` : ""}.`,
        };
      }

      let grossProfit = 0;
      let grossLoss = 0;
      let winningCount = 0;
      let losingCount = 0;
      let breakEvenCount = 0;
      let bestTrade: Mt5HistoryTrade | null = null;
      let worstTrade: Mt5HistoryTrade | null = null;

      const symbolStats: Record<
        string,
        { trades: number; wins: number; netProfit: number }
      > = {};

      const structuredTrades: Array<{
        ticket: number;
        symbol: string;
        type: "BUY" | "SELL";
        volume: number;
        openPrice: number;
        closePrice: number;
        profit: number;
        openTime?: string;
        closeTime?: string;
        comment?: string;
      }> = [];

      const tradeRows: string[] = [];

      for (const trade of history) {
        const pnl = (trade.profit || 0) + (trade.swap || 0) + (trade.commission || 0);

        if (pnl > 0.001) {
          grossProfit += pnl;
          winningCount += 1;
        } else if (pnl < -0.001) {
          grossLoss += Math.abs(pnl);
          losingCount += 1;
        } else {
          breakEvenCount += 1;
        }

        if (!bestTrade || pnl > bestTrade.profit + bestTrade.swap + bestTrade.commission) {
          bestTrade = trade;
        }
        if (!worstTrade || pnl < worstTrade.profit + worstTrade.swap + worstTrade.commission) {
          worstTrade = trade;
        }

        const sym = trade.symbol.toUpperCase();
        if (!symbolStats[sym]) {
          symbolStats[sym] = { trades: 0, wins: 0, netProfit: 0 };
        }
        symbolStats[sym].trades += 1;
        if (pnl > 0) symbolStats[sym].wins += 1;
        symbolStats[sym].netProfit += pnl;

        if (includeJournal) {
          structuredTrades.push({
            ticket: trade.ticket,
            symbol: trade.symbol,
            type: trade.type,
            volume: trade.volume,
            openPrice: trade.openPrice,
            closePrice: trade.closePrice,
            profit: parseFloat(pnl.toFixed(2)),
            openTime: trade.openTime,
            closeTime: trade.closeTime,
            comment: trade.comment,
          });
          const icon = pnl >= 0 ? "🟢" : "🔴";
          const formattedNet = `${pnl >= 0 ? "+" : ""}$${pnl.toFixed(2)}`;
          const openFmt = trade.openTime ? trade.openTime.split("T")[1]?.slice(0, 5) || trade.openTime : "-";
          const closeFmt = trade.closeTime ? trade.closeTime.split("T")[1]?.slice(0, 5) || trade.closeTime : "-";
          tradeRows.push(
            `| #${trade.ticket} | ${trade.symbol} | ${trade.type} | ${trade.volume} | ${trade.openPrice} | ${trade.closePrice} | ${icon} **${formattedNet}** | ${openFmt} → ${closeFmt} | ${trade.comment || "-"} |`,
          );
        }
      }

      const totalTrades = history.length;
      const winRate = parseFloat(((winningCount / Math.max(1, totalTrades)) * 100).toFixed(1));
      const netProfit = parseFloat((grossProfit - grossLoss).toFixed(2));
      const profitFactor =
        grossLoss > 0
          ? parseFloat((grossProfit / grossLoss).toFixed(2))
          : grossProfit > 0
            ? 99.99
            : 0;
      const avgWin = winningCount > 0 ? parseFloat((grossProfit / winningCount).toFixed(2)) : 0;
      const avgLoss = losingCount > 0 ? parseFloat((grossLoss / losingCount).toFixed(2)) : 0;
      const realizedRrRatio = avgLoss > 0 ? parseFloat((avgWin / avgLoss).toFixed(2)) : avgWin > 0 ? 99.99 : 0;

      const symbolBreakdown = Object.entries(symbolStats).map(([sym, stats]) => ({
        symbol: sym,
        trades: stats.trades,
        winRate: parseFloat(((stats.wins / stats.trades) * 100).toFixed(1)),
        pnl: parseFloat(stats.netProfit.toFixed(2)),
        netProfit: parseFloat(stats.netProfit.toFixed(2)),
      }));

      const periodLabelMap = {
        today: "Hôm nay",
        this_week: "Tuần này",
        this_month: "Tháng này",
        all: "Toàn bộ lịch sử",
      };

      const auditReport = includeAudit ? analyzeBehavioralBiases(history) : null;
      const behavioralAudit = auditReport
        ? {
            overallDisciplineScore: auditReport.biasMetrics.overallDisciplineScore,
            violationCount: auditReport.summary.violationCount,
            disciplineRate: auditReport.summary.disciplineRate,
            actualTotalPnl: auditReport.summary.actualTotalPnl,
            shadowTotalPnl: auditReport.summary.shadowTotalPnl,
            deltaTotalPnl: auditReport.summary.deltaTotalPnl,
            biases: {
              disposition: {
                score: auditReport.biasMetrics.disposition.score,
                severity: auditReport.biasMetrics.disposition.severity,
                ratio: auditReport.biasMetrics.disposition.ratio,
              },
              revenge: {
                score: auditReport.biasMetrics.revenge.score,
                severity: auditReport.biasMetrics.revenge.severity,
                incidentCount: auditReport.biasMetrics.revenge.incidentCount,
              },
              fomo: {
                score: auditReport.biasMetrics.fomo.score,
                severity: auditReport.biasMetrics.fomo.severity,
                fomoTradeCount: auditReport.biasMetrics.fomo.fomoTradeCount,
              },
              anchoring: {
                score: auditReport.biasMetrics.anchoring.score,
                severity: auditReport.biasMetrics.anchoring.severity,
                anchoredTradeCount: auditReport.biasMetrics.anchoring.anchoredTradeCount,
              },
            },
            recommendations: auditReport.recommendations.slice(0, 3).map((r) => ({
              titleVi: r.titleVi,
              descVi: r.descVi,
              severity: r.severity,
            })),
          }
        : undefined;

      const auditLine = behavioralAudit
        ? `\n• **Shadow Audit (Kỷ luật)**: **${behavioralAudit.overallDisciplineScore}/100** (${behavioralAudit.violationCount}/${totalTrades} lệnh vi phạm) | Shadow PnL: $${behavioralAudit.shadowTotalPnl >= 0 ? "+" : ""}${behavioralAudit.shadowTotalPnl} (Delta: ${behavioralAudit.deltaTotalPnl >= 0 ? "+" : ""}$${behavioralAudit.deltaTotalPnl})`
        : "";

      const summaryVi =
        `**THỐNG KÊ HIỆU SUẤT (${accData.provider.toUpperCase()} · ${periodLabelMap[period].toUpperCase()})**\n` +
        `• **Tổng lệnh đóng**: ${totalTrades} (${winningCount} Thắng | ${losingCount} Thua | ${breakEvenCount} Hòa)\n` +
        `• **Win Rate**: **${winRate}%** | **Net PnL**: **$${netProfit >= 0 ? "+" : ""}${netProfit.toLocaleString()}**\n` +
        `• **Profit Factor**: **${profitFactor}** | **R:R thực tế**: **1:${realizedRrRatio}**\n` +
        `• **Avg Win / Loss**: +$${avgWin} / -$${avgLoss}\n` +
        `• **Tốt nhất**: ${bestTrade ? `${bestTrade.type} ${bestTrade.symbol} (+$${(bestTrade.profit + bestTrade.swap + bestTrade.commission).toFixed(2)})` : "N/A"} | **Xấu nhất**: ${worstTrade ? `${worstTrade.type} ${worstTrade.symbol} (-$${Math.abs(worstTrade.profit + worstTrade.swap + worstTrade.commission).toFixed(2)})` : "N/A"}\n` +
        symbolBreakdown
          .map((s) => `• ${s.symbol}: ${s.trades} lệnh | WR ${s.winRate}% | Net $${s.netProfit >= 0 ? "+" : ""}${s.netProfit}`)
          .join("\n") +
        auditLine;

      const journalTitle = title || `BÁO CÁO NHẬT KÝ GIAO DỊCH (${todayStr})`;
      const journalMarkdown = includeJournal
        ? `# 📓 ${journalTitle}\n\n` +
          `**Tài khoản**: ${accData.account.login} (${accData.account.server}) | **Số dư**: $${accData.account.balance.toLocaleString()}\n\n` +
          `- **Tổng số lệnh**: ${totalTrades} | **Win Rate**: **${winRate}%** | **Net PnL**: **${netProfit >= 0 ? "+" : ""}$${netProfit.toFixed(2)}**\n\n` +
          `| Ticket | Symbol | Type | Volume | Entry | Close | Net PnL | Giờ | Ghi chú |\n` +
          `|---|---|---|---|---|---|---|---|---|\n` +
          tradeRows.join("\n")
        : undefined;

      const statsObj = {
        totalTrades,
        winTrades: winningCount,
        lossTrades: losingCount,
        winningCount,
        losingCount,
        breakEvenCount,
        winRate,
        totalPnl: netProfit,
        netProfit,
        profitFactor,
        realizedRrRatio,
        avgWin,
        avgLoss,
        grossProfit: parseFloat(grossProfit.toFixed(2)),
        grossLoss: parseFloat(grossLoss.toFixed(2)),
        bestTrade: bestTrade
          ? {
              symbol: bestTrade.symbol,
              type: bestTrade.type,
              volume: bestTrade.volume,
              profit: parseFloat((bestTrade.profit + bestTrade.swap + bestTrade.commission).toFixed(2)),
            }
          : null,
        worstTrade: worstTrade
          ? {
              symbol: worstTrade.symbol,
              type: worstTrade.type,
              volume: worstTrade.volume,
              profit: parseFloat((worstTrade.profit + worstTrade.swap + worstTrade.commission).toFixed(2)),
            }
          : null,
      };

      return {
        provider: accData.provider,
        period,
        includeJournal,
        tradeCount: totalTrades,
        totalNetProfit: netProfit,
        stats: statsObj,
        ...statsObj,
        symbolBreakdown,
        behavioralAudit,
        ...(includeJournal ? { trades: structuredTrades, journalMarkdown } : {}),
        summaryVi,
      };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      return { error: `Lỗi phân tích nhật ký & hiệu suất: ${msg}` };
    }
  },
  toModelOutput: ({ output }) =>
    formatToolModelOutput(
      output,
      (rec) => {
        if (rec.includeJournal === true) {
          const total = typeof rec.totalTrades === "number" ? rec.totalTrades : 0;
          const pnl = typeof rec.totalPnl === "number" ? rec.totalPnl : 0;
          const wr = typeof rec.winRate === "number" ? rec.winRate : 0;
          return `Đã xuất nhật ký giao dịch: ${total} lệnh, Winrate ${wr}%, Net PnL $${pnl}. Chi tiết hiển thị trong thẻ UI bên dưới.`;
        }
        if (typeof rec.summaryVi === "string") return rec.summaryVi;
        const wr = typeof rec.winRate === "number" ? rec.winRate : 0;
        const pnl = typeof rec.netProfit === "number" ? rec.netProfit : 0;
        const pf = typeof rec.profitFactor === "number" ? rec.profitFactor : 0;
        return `Hiệu suất: Winrate ${wr}%, Net PnL $${pnl}, Profit Factor ${pf}.`;
      },
      { errorPrefix: "Lỗi nhật ký/thống kê" },
    ),
});

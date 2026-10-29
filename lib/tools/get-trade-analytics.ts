import { tool, zodSchema } from "ai";
import { z } from "zod";

import { getMt5DataForTools } from "@/lib/mt5/service";
import type { Mt5HistoryTrade } from "@/lib/mt5/types";

export const GetTradeAnalyticsInputSchema = z.object({
  period: z
    .enum(["today", "this_week", "this_month", "all"])
    .default("all")
    .describe("Khoảng thời gian thống kê: 'today' (hôm nay), 'this_week' (tuần này), 'this_month' (tháng này), 'all' (toàn bộ lịch sử)."),
  symbolFilter: z
    .string()
    .optional()
    .describe("Lọc theo sản phẩm giao dịch cụ thể (vd: XAUUSD), bỏ trống để thống kê tất cả các cặp."),
});

export type GetTradeAnalyticsInput = z.infer<typeof GetTradeAnalyticsInputSchema>;

export const getTradeAnalyticsTool = tool({
  description:
    "Thống kê và phân tích hiệu suất giao dịch từ lịch sử MT5 MCP: Win Rate (%), Profit Factor, R:R thực tế, tổng lợi nhuận ròng, lệnh thắng/thua lớn nhất và phân tích theo từng sản phẩm giao dịch.",
  inputSchema: zodSchema(GetTradeAnalyticsInputSchema),
  execute: async ({ period = "all", symbolFilter }: GetTradeAnalyticsInput) => {
    try {
      const mt5Res = await getMt5DataForTools();
      let history = mt5Res.history || [];

      // Filter by symbol
      if (symbolFilter) {
        const cleanSymbol = symbolFilter.toUpperCase().trim();
        history = history.filter((h) => h.symbol.toUpperCase().includes(cleanSymbol));
      }

      // Filter by period
      const now = new Date();
      if (period === "today") {
        const todayStr = now.toISOString().split("T")[0];
        history = history.filter((h) => h.closeTime.startsWith(todayStr) || Boolean(h.openTime?.startsWith(todayStr)));
      } else if (period === "this_week") {
        const startOfWeek = new Date(now);
        const day = startOfWeek.getDay() || 7;
        startOfWeek.setDate(startOfWeek.getDate() - day + 1);
        startOfWeek.setHours(0, 0, 0, 0);
        history = history.filter((h) => {
          const t = new Date(h.closeTime || h.openTime || "").getTime();
          return t >= startOfWeek.getTime();
        });
      } else if (period === "this_month") {
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        history = history.filter((h) => {
          const t = new Date(h.closeTime || h.openTime || "").getTime();
          return t >= startOfMonth.getTime();
        });
      }

      if (history.length === 0) {
        return {
          period,
          totalTrades: 0,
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
          summaryVi: `Chưa ghi nhận lệnh giao dịch nào trong lịch sử cho khoảng thời gian '${period}'${symbolFilter ? ` (Symbol: ${symbolFilter})` : ""}.`,
        };
      }

      let grossProfit = 0;
      let grossLoss = 0;
      let winningCount = 0;
      let losingCount = 0;
      let breakEvenCount = 0;
      let totalSwap = 0;
      let totalCommission = 0;
      let bestTrade: Mt5HistoryTrade | null = null;
      let worstTrade: Mt5HistoryTrade | null = null;

      const symbolStats: Record<
        string,
        { trades: number; wins: number; netProfit: number }
      > = {};

      for (const trade of history) {
        const pnl = (trade.profit || 0) + (trade.swap || 0) + (trade.commission || 0);
        totalSwap += trade.swap || 0;
        totalCommission += trade.commission || 0;

        if (pnl > 0.001) {
          grossProfit += pnl;
          winningCount += 1;
        } else if (pnl < -0.001) {
          grossLoss += Math.abs(pnl);
          losingCount += 1;
        } else {
          breakEvenCount += 1;
        }

        if (!bestTrade || pnl > (bestTrade.profit + bestTrade.swap + bestTrade.commission)) {
          bestTrade = trade;
        }
        if (!worstTrade || pnl < (worstTrade.profit + worstTrade.swap + worstTrade.commission)) {
          worstTrade = trade;
        }

        const sym = trade.symbol.toUpperCase();
        if (!symbolStats[sym]) {
          symbolStats[sym] = { trades: 0, wins: 0, netProfit: 0 };
        }
        symbolStats[sym].trades += 1;
        if (pnl > 0) symbolStats[sym].wins += 1;
        symbolStats[sym].netProfit += pnl;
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

      const summaryVi =
        `**THỐNG KÊ HIỆU SUẤT GIAO DỊCH (${periodLabelMap[period].toUpperCase()})**\n` +
        `• **Tổng số lệnh đã đóng**: ${totalTrades} lệnh (${winningCount} Thắng | ${losingCount} Thua | ${breakEvenCount} Hòa)\n` +
        `• **Tỷ lệ thắng (Win Rate)**: **${winRate}%**\n` +
        `• **Lợi nhuận ròng (Net Profit)**: **$${netProfit >= 0 ? "+" : ""}${netProfit.toLocaleString()}**\n` +
        `• **Profit Factor**: **${profitFactor}** | **Tỷ lệ R:R thực tế**: **1:${realizedRrRatio}**\n` +
        `• **Trung bình Lợi nhuận / Lệnh thắng**: $${avgWin} | **Trung bình Thua / Lệnh thua**: -$${avgLoss}\n` +
        `• **Lệnh thắng tốt nhất**: ${bestTrade ? `${bestTrade.type} ${bestTrade.symbol} (+$${(bestTrade.profit + bestTrade.swap + bestTrade.commission).toFixed(2)})` : "N/A"}\n` +
        `• **Lệnh thua lớn nhất**: ${worstTrade ? `${worstTrade.type} ${worstTrade.symbol} (-$${Math.abs(worstTrade.profit + worstTrade.swap + worstTrade.commission).toFixed(2)})` : "N/A"}\n\n` +
        `**Hiệu suất theo Cặp tiền:**\n` +
        symbolBreakdown.map((s) => `• ${s.symbol}: ${s.trades} lệnh | Winrate ${s.winRate}% | Net: $${s.netProfit >= 0 ? "+" : ""}${s.netProfit}`).join("\n");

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
        period,
        stats: statsObj,
        ...statsObj,
        symbolBreakdown,
        summaryVi,
      };
    } catch (e: any) {
      return { error: `Lỗi khi phân tích hiệu suất giao dịch: ${e?.message || e}` };
    }
  },
  toModelOutput: ({ output }) => {
    if (!output || typeof output !== "object") {
      return { type: "text", value: String(output ?? "No data") };
    }
    if ("error" in output && typeof output.error === "string") {
      return {
        type: "text",
        value: `Lỗi phân tích hiệu suất: ${output.error}`,
      };
    }
    if ("summaryVi" in output && typeof output.summaryVi === "string") {
      return {
        type: "text",
        value: output.summaryVi,
      };
    }
    const winRate = "winRate" in output && typeof output.winRate === "number" ? output.winRate : 0;
    const netProfit = "netProfit" in output && typeof output.netProfit === "number" ? output.netProfit : 0;
    const pf = "profitFactor" in output && typeof output.profitFactor === "number" ? output.profitFactor : 0;
    return {
      type: "text",
      value: `Hiệu suất: Winrate ${winRate}%, Net PnL $${netProfit}, Profit Factor ${pf}.`,
    };
  },
});

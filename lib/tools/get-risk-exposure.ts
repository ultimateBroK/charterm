import { tool, zodSchema } from "ai";
import { z } from "zod";

import { getMt5DataForTools } from "@/lib/mt5/service";
import type { Mt5Position } from "@/lib/mt5/types";

export const GetRiskExposureInputSchema = z.object({
  symbolFilter: z
    .string()
    .optional()
    .describe("Lọc theo sản phẩm giao dịch cụ thể (vd: XAUUSD), bỏ trống để kiểm tra toàn bộ tài khoản."),
});

export type GetRiskExposureInput = z.infer<typeof GetRiskExposureInputSchema>;

export const getRiskExposureTool = tool({
  description:
    "Đánh giá rủi ro hiện tại của tài khoản và các vị thế đang mở trên MT5 (Total Lots, Margin Level, Floating Drawdown %, cảnh báo nguy cơ margin call/dồn vị thế).",
  inputSchema: zodSchema(GetRiskExposureInputSchema),
  execute: async ({ symbolFilter }: GetRiskExposureInput) => {
    try {
      const mt5Res = await getMt5DataForTools();
      const { account, positions = [] } = mt5Res;

      let targetPositions = positions;
      if (symbolFilter) {
        const cleanFilter = symbolFilter.toUpperCase().trim();
        targetPositions = positions.filter((p) =>
          p.symbol.toUpperCase().includes(cleanFilter),
        );
      }

      // Group exposure by symbol
      const symbolMap: Record<
        string,
        {
          buyLots: number;
          sellLots: number;
          netLots: number;
          count: number;
          floatingProfit: number;
        }
      > = {};

      let totalBuyLots = 0;
      let totalSellLots = 0;
      let totalFloatingProfit = 0;

      for (const pos of targetPositions) {
        const sym = pos.symbol.toUpperCase();
        if (!symbolMap[sym]) {
          symbolMap[sym] = {
            buyLots: 0,
            sellLots: 0,
            netLots: 0,
            count: 0,
            floatingProfit: 0,
          };
        }

        const vol = pos.volume || 0;
        const profit = pos.profit || 0;
        symbolMap[sym].count += 1;
        symbolMap[sym].floatingProfit += profit;
        totalFloatingProfit += profit;

        if (pos.type === "BUY") {
          symbolMap[sym].buyLots += vol;
          totalBuyLots += vol;
        } else {
          symbolMap[sym].sellLots += vol;
          totalSellLots += vol;
        }
        symbolMap[sym].netLots = symbolMap[sym].buyLots - symbolMap[sym].sellLots;
      }

      const totalOpenLots = totalBuyLots + totalSellLots;
      const floatingDdPercent =
        account.equity > 0
          ? parseFloat(((Math.min(0, totalFloatingProfit) / account.equity) * 100).toFixed(2))
          : 0;

      // Assess Risk Level Status
      let riskLevel: "CRITICAL" | "WARNING" | "HEALTHY" = "HEALTHY";
      const warnings: string[] = [];

      if (account.marginLevel > 0 && account.marginLevel < 150) {
        riskLevel = "CRITICAL";
        warnings.push(`🔴 Margin Level quá thấp (${account.marginLevel}%) — Rất gần ngưỡng Margin Call!`);
      } else if (account.marginLevel > 0 && account.marginLevel < 300) {
        riskLevel = "WARNING";
        warnings.push(`🟡 Margin Level khá thấp (${account.marginLevel}%) — Cần hạn chế nhồi thêm vị thế.`);
      }

      if (Math.abs(floatingDdPercent) >= 15) {
        riskLevel = "CRITICAL";
        warnings.push(`🔴 Floating Drawdown cao (${floatingDdPercent}%) — Tiềm ẩn nguy cơ cháy tài khoản.`);
      } else if (Math.abs(floatingDdPercent) >= 8) {
        if (riskLevel !== "CRITICAL") riskLevel = "WARNING";
        warnings.push(`🟡 Floating Drawdown đang ở mức ${floatingDdPercent}%.`);
      }

      // Check symbol concentration
      const symbolBreakdown = Object.entries(symbolMap).map(([sym, data]) => ({
        symbol: sym,
        totalLots: parseFloat((data.buyLots + data.sellLots).toFixed(2)),
        buyLots: parseFloat(data.buyLots.toFixed(2)),
        sellLots: parseFloat(data.sellLots.toFixed(2)),
        count: data.count,
        floatingProfit: parseFloat(data.floatingProfit.toFixed(2)),
      }));

      for (const item of symbolBreakdown) {
        if (item.totalLots >= 2.0) {
          warnings.push(`⚠️ Mức độ tập trung vị thế cao trên ${item.symbol}: ${item.totalLots} Lot.`);
        }
      }

      if (warnings.length === 0) {
        warnings.push("🟢 Tài khoản ở trạng thái an toàn: Margin dư dả, khối lượng nằm trong hạn mức.");
      }

      const summaryVi =
        `**ĐÁNH GIÁ RỦI RO TÀI KHOẢN (RISK EXPOSURE REPORT)**\n` +
        `• Số dư (Balance): $${account.balance.toLocaleString()} | Vốn thực (Equity): $${account.equity.toLocaleString()}\n` +
        `• Trạng thái Rủi ro: **${riskLevel}**\n` +
        `• Ký quỹ (Margin): $${account.margin.toLocaleString()} | Margin Level: **${account.marginLevel}%**\n` +
        `• Lợi nhuận tạm tính: $${totalFloatingProfit.toFixed(2)} (Drawdown: ${floatingDdPercent}% Equity)\n` +
        `• Tổng số vị thế đang mở: ${targetPositions.length} lệnh (${totalOpenLots.toFixed(2)} Lot)\n\n` +
        `**Cảnh báo & Khuyến nghị:**\n` +
        warnings.map((w) => `• ${w}`).join("\n");

      return {
        accountSummary: {
          balance: account.balance,
          equity: account.equity,
          margin: account.margin,
          freeMargin: account.freeMargin,
          marginLevel: account.marginLevel,
          floatingProfit: account.floatingProfit,
          isLive: account.isLive,
        },
        riskLevel,
        totalOpenPositions: targetPositions.length,
        totalOpenLots: parseFloat(totalOpenLots.toFixed(2)),
        floatingDdPercent,
        symbolBreakdown,
        positions: targetPositions,
        warnings,
        summaryVi,
      };
    } catch (e: any) {
      return { error: `Lỗi khi đánh giá Risk Exposure: ${e?.message || e}` };
    }
  },
  toModelOutput: ({ output }) => {
    if (!output || typeof output !== "object") {
      return { type: "text", value: String(output ?? "No data") };
    }
    if ("error" in output && typeof output.error === "string") {
      return {
        type: "text",
        value: `Lỗi đánh giá Risk Exposure: ${output.error}`,
      };
    }
    if ("summaryVi" in output && typeof output.summaryVi === "string") {
      return {
        type: "text",
        value: output.summaryVi,
      };
    }
    const riskLevel = "riskLevel" in output && typeof output.riskLevel === "string" ? output.riskLevel : "UNKNOWN";
    const totalLots = "totalOpenLots" in output && typeof output.totalOpenLots === "number" ? output.totalOpenLots : 0;
    return {
      type: "text",
      value: `Trạng thái rủi ro: ${riskLevel}, tổng khối lượng mở: ${totalLots} Lot.`,
    };
  },
});

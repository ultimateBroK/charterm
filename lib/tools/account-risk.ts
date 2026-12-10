import { tool, zodSchema } from "ai";
import { z } from "zod";

import {
  checkPositionSlExposure,
  computeHtfLevels,
  computeLiquiditySweeps,
  type SlExposureWarning,
} from "@/lib/forex/indicators/suite-engine";
import { resolveForexSymbol } from "@/lib/forex/instruments";
import { analysisBarsOf } from "@/lib/forex/series-bars";
import { fetchForexSeries } from "@/lib/forex/series-fetcher";
import {
  AccountSourceSchema,
  formatToolModelOutput,
  getSymbolDecimals,
  loadAccountDataForTools,
  withTimeout,
} from "./shared";

export const AccountRiskInputSchema = z.object({
  symbolFilter: z
    .string()
    .optional()
    .describe("Lọc theo sản phẩm (vd: XAUUSD, BTC), bỏ trống để kiểm tra toàn bộ."),
  source: AccountSourceSchema.optional()
    .default("auto")
    .describe("Nguồn tài khoản: auto | mt5 | propr."),
  accountId: z.string().optional().describe("ID tài khoản Propr nếu source='propr'."),
});

export type AccountRiskInput = z.infer<typeof AccountRiskInputSchema>;

export const accountRiskTool = tool({
  description:
    "Đánh giá rủi ro tài khoản & vị thế đang mở (MT5 hoặc Propr): tổng Lot, Margin Level, Floating Drawdown %, tập trung vị thế và cảnh báo cháy ngưỡng.",
  inputSchema: zodSchema(AccountRiskInputSchema),
  execute: async ({ symbolFilter, source = "auto", accountId }: AccountRiskInput) => {
    try {
      const accData = await loadAccountDataForTools({ source, accountId });
      const { account, positions = [], provider, proprSnapshot } = accData;

      let targetPositions = positions;
      if (symbolFilter) {
        const cleanFilter = symbolFilter.toUpperCase().trim();
        targetPositions = positions.filter((p) =>
          p.symbol.toUpperCase().includes(cleanFilter),
        );
      }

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

      let riskLevel: "CRITICAL" | "WARNING" | "HEALTHY" = "HEALTHY";
      const warnings: string[] = [];

      if (account.marginLevel > 0 && account.marginLevel < 150) {
        riskLevel = "CRITICAL";
        warnings.push(`🔴 Margin Level quá thấp (${account.marginLevel.toFixed(1)}%) — Rất gần ngưỡng Margin Call!`);
      } else if (account.marginLevel > 0 && account.marginLevel < 300) {
        riskLevel = "WARNING";
        warnings.push(`🟡 Margin Level khá thấp (${account.marginLevel.toFixed(1)}%) — Cần hạn chế nhồi thêm vị thế.`);
      }

      if (Math.abs(floatingDdPercent) >= 15) {
        riskLevel = "CRITICAL";
        warnings.push(`🔴 Floating Drawdown cao (${floatingDdPercent}%) — Tiềm ẩn nguy cơ cháy tài khoản.`);
      } else if (Math.abs(floatingDdPercent) >= 8) {
        if (riskLevel !== "CRITICAL") riskLevel = "WARNING";
        warnings.push(`🟡 Floating Drawdown đang ở mức ${floatingDdPercent}%.`);
      }

      if (provider === "propr" && proprSnapshot?.derivedRisk) {
        const pr = proprSnapshot.derivedRisk;
        if (pr.statusTone === "danger") {
          riskLevel = "CRITICAL";
          warnings.push(
            `🔴 Propr Prop Guard NGUY HIỂM: Còn $${pr.bindingBufferUsd.toFixed(2)} trước ngưỡng ${pr.bindingLimit === "daily" ? "Daily Loss" : "Max Drawdown"}.`,
          );
        } else if (pr.statusTone === "warn") {
          if (riskLevel !== "CRITICAL") riskLevel = "WARNING";
          warnings.push(
            `🟡 Propr Prop Guard CẢNH BÁO: Buffer ${pr.bindingLimit} còn $${pr.bindingBufferUsd.toFixed(2)}.`,
          );
        }
      }

      const symbolBreakdown = Object.entries(symbolMap).map(([sym, data]) => ({
        symbol: sym,
        totalLots: parseFloat((data.buyLots + data.sellLots).toFixed(2)),
        buyLots: parseFloat(data.buyLots.toFixed(2)),
        sellLots: parseFloat(data.sellLots.toFixed(2)),
        count: data.count,
        floatingProfit: parseFloat(data.floatingProfit.toFixed(2)),
      }));

      for (const item of symbolBreakdown) {
        if (provider === "mt5" && item.totalLots >= 2.0) {
          warnings.push(`⚠️ Tập trung vị thế cao trên ${item.symbol}: ${item.totalLots} Lot.`);
        }
      }

      // Check whether open position Stop Losses sit exposed near unswept Liquidity Pools
      const slExposureWarnings: SlExposureWarning[] = [];
      const positionsWithSl = targetPositions.filter((p) => (p.sl ?? 0) > 0);
      if (positionsWithSl.length > 0) {
        const uniqueSyms = Array.from(
          new Set(
            positionsWithSl
              .map((p) => resolveForexSymbol(p.symbol))
              .filter((s): s is NonNullable<typeof s> => Boolean(s)),
          ),
        ).slice(0, 3);

        await Promise.all(
          uniqueSyms.map(async (sym) => {
            try {
              const series = await withTimeout(
                fetchForexSeries({ symbol: sym, timeframe: "m15", lookbackDays: 3 }),
                3000,
                `SL_EXPOSURE_${sym}`,
              );
              if ("error" in series) return;
              const bars = analysisBarsOf(series);
              if (bars.length < 20) return;
              const decimals = getSymbolDecimals(sym);
              const htf = computeHtfLevels(bars);
              const sweeps = computeLiquiditySweeps(bars, {
                timeframe: "m15",
                decimals,
                htf,
              });
              const symPositions = positionsWithSl.filter(
                (p) => resolveForexSymbol(p.symbol) === sym,
              );
              const exposed = checkPositionSlExposure({
                positions: symPositions,
                sweeps,
                decimals,
              });
              slExposureWarnings.push(...exposed);
            } catch {
              /* non-blocking liquidity SL check */
            }
          }),
        );

        for (const w of slExposureWarnings) {
          if (riskLevel === "HEALTHY") riskLevel = "WARNING";
          warnings.push(`🎯 ${w.reasonVi}`);
        }
      }

      if (warnings.length === 0) {
        warnings.push("🟢 Tài khoản ở trạng thái an toàn: Margin dư dả, khối lượng nằm trong hạn mức.");
      }

      const headerTag = provider === "propr" ? "PROPR RISK EXPOSURE" : "MT5 RISK EXPOSURE";
      const summaryVi =
        `**ĐÁNH GIÁ RỦI RO TÀI KHOẢN (${headerTag})**\n` +
        `• Số dư (Balance): $${account.balance.toLocaleString()} | Vốn thực (Equity): $${account.equity.toLocaleString()}\n` +
        `• Trạng thái Rủi ro: **${riskLevel}**\n` +
        `• Ký quỹ (Margin): $${account.margin.toLocaleString()} | Margin Level: **${account.marginLevel.toFixed(1)}%**\n` +
        `• Lợi nhuận tạm tính: $${totalFloatingProfit.toFixed(2)} (Drawdown: ${floatingDdPercent}% Equity)\n` +
        `• Tổng số vị thế đang mở: ${targetPositions.length} lệnh (${totalOpenLots.toFixed(2)} Lot)\n\n` +
        `**Cảnh báo & Khuyến nghị:**\n` +
        warnings.map((w) => `• ${w}`).join("\n");

      return {
        provider,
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
        slExposureWarnings,
        positions: targetPositions,
        warnings,
        summaryVi,
      };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      return { error: `Lỗi khi đánh giá Risk Exposure: ${msg}` };
    }
  },
  toModelOutput: ({ output }) =>
    formatToolModelOutput(
      output,
      (rec) => {
        if (typeof rec.summaryVi === "string") return rec.summaryVi;
        const riskLevel = typeof rec.riskLevel === "string" ? rec.riskLevel : "UNKNOWN";
        const totalLots = typeof rec.totalOpenLots === "number" ? rec.totalOpenLots : 0;
        return `Trạng thái rủi ro: ${riskLevel}, tổng khối lượng mở: ${totalLots} Lot.`;
      },
      { errorPrefix: "Lỗi đánh giá Risk Exposure" },
    ),
});

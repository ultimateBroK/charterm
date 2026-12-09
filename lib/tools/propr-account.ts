import { tool, zodSchema } from "ai";
import { z } from "zod";

import { fetchProprSnapshot } from "@/lib/propr/account-service";
import { toFiniteNumber } from "@/lib/propr/metrics";
import { loadProprCredentials } from "@/lib/propr/runtime-config";
import { getProprWsHub } from "@/lib/propr/ws-hub";
import { formatToolModelOutput } from "./shared";

export const ProprAccountInputSchema = z.object({
  action: z
    .enum(["overview", "positions", "trades", "leverage"])
    .optional()
    .default("overview")
    .describe(
      "Chế độ soi quỹ Propr: 'overview' (tổng quan tài khoản, Daily/Max DD, Profit Target & vị thế), 'positions' (chi tiết lệnh mở, giá thanh lý & giá cháy daily/DD), 'trades' (lịch sử lệnh đã đóng, phí, PnL), 'leverage' (giới hạn đòn bẩy theo tài sản).",
    ),
  accountId: z
    .string()
    .optional()
    .describe("ID tài khoản Propr cụ thể (bỏ trống để chọn tài khoản Funded/Challenge đang hoạt động)."),
  symbolFilter: z
    .string()
    .optional()
    .describe("Lọc vị thế/lệnh theo mã tài sản (vd: BTC, ETH, GOLD, XAUUSD)."),
  forceRefresh: z
    .boolean()
    .optional()
    .default(false)
    .describe("Bỏ qua cache 5 giây để kéo dữ liệu mới nhất từ Propr API."),
});

export type ProprAccountInput = z.infer<typeof ProprAccountInputSchema>;

function matchesSymbolFilter(asset: string, base: string, filter?: string): boolean {
  if (!filter?.trim()) return true;
  const f = filter.trim().toUpperCase().replace(/USD$|USDC$/, "");
  const normAsset = asset.toUpperCase().replace(/^XYZ:/, "");
  const normBase = base.toUpperCase();
  if (f === "XAU" && normAsset.includes("GOLD")) return true;
  if (f === "XAG" && normAsset.includes("SILVER")) return true;
  return normAsset.includes(f) || normBase.includes(f);
}

export async function runProprAccount({
  action = "overview",
  accountId,
  symbolFilter,
  forceRefresh = false,
}: ProprAccountInput) {
  const creds = loadProprCredentials();
  if (!creds) {
    return {
      kind: "propr_account" as const,
      configured: false,
      error: "Chưa cấu hình Propr API key. Mở Cài đặt → Propr để nhập API key.",
    };
  }

  try {
    const liveMarks = getProprWsHub().getLatestMarks();
    const snapshot = await fetchProprSnapshot({
      accountId: accountId?.trim() || null,
      forceRefresh,
      liveMarks,
    });

    if (!snapshot.configured) {
      return {
        kind: "propr_account" as const,
        configured: false,
        error: "Tài khoản Propr chưa được cấu hình.",
      };
    }

    const sel = snapshot.selectedAccount;
    const risk = snapshot.derivedRisk;
    const accountsSummary = snapshot.accounts.map((a) => ({
      accountId: a.accountId,
      kind: a.kind,
      status: a.status,
      label: a.label,
      phaseName: a.phaseName ?? null,
      balance: a.balance,
      initialBalance: a.initialBalance,
      drawdownType: a.drawdownType,
      maxDailyLossPercent: a.maxDailyLossPercent,
      maxDrawdownPercent: a.maxDrawdownPercent,
      profitTargetPercent: a.profitTargetPercent,
      profitSplitPercent: a.profitSplitPercent,
      selected: sel?.accountId === a.accountId,
    }));

    if (!sel || !risk) {
      return {
        kind: "propr_account" as const,
        configured: true,
        env: snapshot.env,
        action,
        accounts: accountsSummary,
        error: "Không tìm thấy tài khoản Propr đang hoạt động.",
      };
    }

    const positions = snapshot.derivedPositions.filter((p) =>
      matchesSymbolFilter(p.asset, p.base, symbolFilter),
    );
    const openOrders = snapshot.openOrders
      .filter((o) => matchesSymbolFilter(o.asset, o.base, symbolFilter))
      .map((o) => ({
        orderId: o.orderId,
        asset: o.asset,
        side: o.side,
        positionSide: o.positionSide,
        type: o.type,
        status: o.status,
        quantity: toFiniteNumber(o.quantity),
        price: o.price != null ? toFiniteNumber(o.price) : null,
        triggerPrice: o.triggerPrice != null ? toFiniteNumber(o.triggerPrice) : null,
        reduceOnly: Boolean(o.reduceOnly),
      }));

    const closedFiltered = snapshot.closedPositions.filter((p) =>
      matchesSymbolFilter(p.asset, p.base, symbolFilter),
    );
    const tradesFiltered = snapshot.trades.filter((t) =>
      matchesSymbolFilter(t.asset, t.base, symbolFilter),
    );

    let closedWins = 0;
    let closedLosses = 0;
    let totalRealized = 0;
    let totalFees = 0;
    let totalFunding = 0;
    for (const cp of closedFiltered) {
      const rpnl = toFiniteNumber(cp.realizedPnl);
      totalRealized += rpnl;
      totalFees += Math.abs(toFiniteNumber(cp.cumulativeTradingFees));
      totalFunding += toFiniteNumber(cp.cumulativeFunding);
      if (rpnl > 0.001) closedWins++;
      else if (rpnl < -0.001) closedLosses++;
    }
    const closedTotal = closedFiltered.length;
    const closedWinRate =
      closedTotal > 0 ? Number(((closedWins / closedTotal) * 100).toFixed(1)) : 0;

    const recentClosed = closedFiltered.slice(0, 15).map((cp) => ({
      positionId: cp.positionId,
      asset: cp.asset,
      side: cp.positionSide,
      leverage: toFiniteNumber(cp.leverage, 1),
      quantity: Math.abs(toFiniteNumber(cp.quantity)),
      entryPrice: toFiniteNumber(cp.entryPrice),
      realizedPnl: Number(toFiniteNumber(cp.realizedPnl).toFixed(2)),
      fees: Number(Math.abs(toFiniteNumber(cp.cumulativeTradingFees)).toFixed(2)),
      closedAt: cp.closedAt ?? cp.updatedAt ?? null,
    }));

    const recentTrades = tradesFiltered.slice(0, 20).map((t) => ({
      tradeId: t.tradeId,
      asset: t.asset,
      type: t.type,
      side: t.side,
      positionSide: t.positionSide,
      quantity: toFiniteNumber(t.quantity),
      price: toFiniteNumber(t.price),
      fee: Number(toFiniteNumber(t.fee).toFixed(4)),
      realizedPnl: Number(toFiniteNumber(t.realizedPnl).toFixed(2)),
      executedAt: t.executedAt,
    }));

    const toneBadge =
      risk.statusTone === "danger"
        ? "🔴 NGUY HIỂM"
        : risk.statusTone === "warn"
          ? "🟡 CẢNH BÁO"
          : "🟢 AN TOÀN";
    const dailyBuf = Number.isFinite(risk.dailyBufferUsd)
      ? `$${risk.dailyBufferUsd.toFixed(2)}`
      : "Không giới hạn";
    const bindingText =
      risk.bindingLimit === "daily"
        ? `Daily Loss ($${risk.bindingBufferUsd.toFixed(2)})`
        : `Max Drawdown ($${risk.ddBufferUsd.toFixed(2)})`;

    const summaryLines = [
      `PROPR [${snapshot.env.toUpperCase()}] ${sel.label} (${sel.phaseName ?? sel.kind}) | ${toneBadge}`,
      `Balance=$${risk.balance.toFixed(2)} | Equity=$${risk.equity.toFixed(2)} | Available=$${risk.availableBalance.toFixed(2)} | uPnL=${risk.totalUnrealizedPnl >= 0 ? "+" : ""}$${risk.totalUnrealizedPnl.toFixed(2)}`,
      `Daily Loss: ${risk.dailyLossUsedPct.toFixed(2)}%/${sel.maxDailyLossPercent}% (Floor=$${risk.dailyLimit.toFixed(2)}, Buffer=${dailyBuf})`,
      `Max DD (${sel.drawdownType}): ${risk.drawdownUsedPct.toFixed(2)}%/${sel.maxDrawdownPercent}% (Floor=$${risk.ddLimit.toFixed(2)}, Buffer=$${risk.ddBufferUsd.toFixed(2)}) | HWM=$${risk.highWaterMark.toFixed(2)}`,
      risk.profitTargetEquity != null
        ? `Target: ${risk.profitTargetPct.toFixed(2)}%/${sel.profitTargetPercent}% (Mục tiêu $${risk.profitTargetEquity.toFixed(2)}, còn $${(risk.profitRemainingUsd ?? 0).toFixed(2)})`
        : `Profit Split: ${sel.profitSplitPercent ?? 80}%`,
      `Giới hạn sát nhất: ${bindingText} | Vị thế mở: ${positions.length} | Lệnh chờ: ${openOrders.length}`,
    ];

    if (positions.length > 0) {
      summaryLines.push(
        "Vị thế mở: " +
          positions
            .map(
              (p) =>
                `${p.asset} ${p.positionSide.toUpperCase()} ${p.leverage}x qty=${p.quantity} entry=${p.entryPrice} mark=${p.markPrice} uPnL=$${p.unrealizedPnl.toFixed(2)} liq=${p.liquidationPrice.toFixed(2)} dailyBreach=${p.dailyBreachPrice != null ? p.dailyBreachPrice.toFixed(2) : "—"} ddBreach=${p.drawdownBreachPrice != null ? p.drawdownBreachPrice.toFixed(2) : "—"}`,
            )
            .join(" ; "),
      );
    }

    if (action === "trades" || closedTotal > 0) {
      summaryLines.push(
        `Thống kê đóng lệnh: ${closedTotal} lệnh (WR ${closedWinRate}%, Realized $${totalRealized.toFixed(2)}, Fees $${totalFees.toFixed(2)}, Funding $${totalFunding.toFixed(2)})`,
      );
    }

    if (action === "leverage") {
      summaryLines.push(
        `Leverage defaults=${JSON.stringify(snapshot.leverageLimits.defaults)} overrides=${JSON.stringify(snapshot.leverageLimits.overrides)}`,
      );
    }

    return {
      kind: "propr_account" as const,
      configured: true,
      stale: snapshot.stale,
      env: snapshot.env,
      action,
      fetchedAt: snapshot.fetchedAt,
      accounts: accountsSummary,
      selectedAccount: sel,
      risk,
      positions,
      openOrders,
      tradeSummary: {
        closedCount: closedTotal,
        wins: closedWins,
        losses: closedLosses,
        winRate: closedWinRate,
        totalRealizedPnl: Number(totalRealized.toFixed(2)),
        totalFees: Number(totalFees.toFixed(2)),
        totalFunding: Number(totalFunding.toFixed(2)),
      },
      recentClosed: action === "trades" ? recentClosed : recentClosed.slice(0, 5),
      recentTrades: action === "trades" ? recentTrades : [],
      leverageLimits: snapshot.leverageLimits,
      summaryVi: summaryLines.join("\n"),
    };
  } catch (err) {
    return {
      kind: "propr_account" as const,
      configured: true,
      error: `Lỗi khi soi tài khoản Propr: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export const proprAccountTool = tool({
  description:
    "Soi tài khoản quỹ Propr (Hyperliquid Prop Firm): tổng hợp Challenge/Funded, số dư/Equity, Daily Loss & Max Drawdown buffer, Profit Target, vị thế đang mở (giá thanh lý, giá chạm ngưỡng Daily/DD Breach), lệnh chờ, lịch sử giao dịch và giới hạn đòn bẩy.",
  inputSchema: zodSchema(ProprAccountInputSchema),
  execute: async (args: ProprAccountInput) => runProprAccount(args),
  toModelOutput: ({ output }) =>
    formatToolModelOutput(
      output,
      (rec) =>
        typeof rec.summaryVi === "string"
          ? rec.summaryVi
          : "Đã trích xuất dữ liệu tài khoản Propr.",
      { emptyText: "Không có dữ liệu Propr", errorPrefix: "Lỗi Propr" },
    ),
});

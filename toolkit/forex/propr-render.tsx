"use client";

import React from "react";
import { ShieldAlertIcon, ShieldCheckIcon, AlertTriangleIcon, WalletIcon } from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { FROSTED_PANEL_CARD, FROSTED_PANEL_SUBCARD } from "@/components/panelui/frosted-surface";
import { createToolRenderer } from "@/components/tool-ui/shared/create-tool-renderer";
import { cn } from "@/lib/utils";

interface ProprAccountOutput {
  kind?: string;
  configured?: boolean;
  env?: string;
  action?: string;
  accounts?: Array<{
    accountId: string;
    kind: string;
    status: string;
    label: string;
    phaseName?: string | null;
    balance: number;
    selected?: boolean;
  }>;
  selectedAccount?: {
    accountId: string;
    kind: string;
    label: string;
    phaseName?: string | null;
    drawdownType: string;
    maxDailyLossPercent: number;
    maxDrawdownPercent: number;
    profitTargetPercent: number | null;
    profitSplitPercent: number | null;
  };
  risk?: {
    balance: number;
    equity: number;
    availableBalance: number;
    totalUnrealizedPnl: number;
    highWaterMark: number;
    dailyLimit: number;
    dailyBufferUsd: number;
    dailyLossUsedPct: number;
    ddLimit: number;
    ddBufferUsd: number;
    drawdownUsedPct: number;
    profitTargetPct: number;
    profitTargetEquity: number | null;
    profitRemainingUsd: number | null;
    bindingLimit: "daily" | "drawdown";
    bindingBufferUsd: number;
    statusTone: "safe" | "warn" | "danger";
  };
  positions?: Array<{
    positionId: string;
    asset: string;
    positionSide: "long" | "short";
    marginMode: string;
    leverage: number;
    quantity: number;
    entryPrice: number;
    markPrice: number;
    unrealizedPnl: number;
    roe: number;
    liquidationPrice: number;
    dailyBreachPrice: number | null;
    drawdownBreachPrice: number | null;
  }>;
  openOrders?: Array<{
    orderId: string;
    asset: string;
    side: string;
    type: string;
    quantity: number;
    price: number | null;
    triggerPrice: number | null;
  }>;
  tradeSummary?: {
    closedCount: number;
    wins: number;
    losses: number;
    winRate: number;
    totalRealizedPnl: number;
    totalFees: number;
    totalFunding: number;
  };
  error?: string;
}

export const ProprAccountRender = createToolRenderer<
  ProprAccountOutput,
  { action?: string; accountId?: string; symbolFilter?: string }
>({
  title: ({ isVi, data }) => {
    const label = data?.selectedAccount?.label ?? "Propr Prop Firm";
    return isVi ? `Soi Tài Khoản Quỹ ${label}` : `Propr Account Inspector · ${label}`;
  },
  badge: ({ data }) => {
    const tone = data?.risk?.statusTone;
    if (tone === "danger") return "🔴 DANGER";
    if (tone === "warn") return "🟡 WARN";
    if (tone === "safe") return "🟢 SAFE";
    return "Propr";
  },
  loadingMessage: ({ isVi }) =>
    isVi ? "Đang soi dữ liệu quỹ Propr live…" : "Inspecting live Propr prop-firm account…",
  render: ({ data, isVi }) => {
    const sel = data.selectedAccount;
    const risk = data.risk;
    if (!sel || !risk) return null;

    const positions = Array.isArray(data.positions) ? data.positions : [];
    const orders = Array.isArray(data.openOrders) ? data.openOrders : [];
    const accounts = Array.isArray(data.accounts) ? data.accounts : [];
    const ts = data.tradeSummary;

    const ToneIcon =
      risk.statusTone === "danger"
        ? ShieldAlertIcon
        : risk.statusTone === "warn"
          ? AlertTriangleIcon
          : ShieldCheckIcon;

    const dailyPct =
      sel.maxDailyLossPercent > 0
        ? Math.min(100, Math.max(0, (risk.dailyLossUsedPct / sel.maxDailyLossPercent) * 100))
        : 0;
    const ddPct =
      sel.maxDrawdownPercent > 0
        ? Math.min(100, Math.max(0, (risk.drawdownUsedPct / sel.maxDrawdownPercent) * 100))
        : 0;

    return (
      <div className="space-y-3 font-mono text-xs">
        <div className={cn("flex flex-wrap items-center justify-between gap-2 rounded-xl p-3", FROSTED_PANEL_CARD)}>
          <div className="flex items-center gap-2">
            <ToneIcon
              className={cn(
                "size-4 shrink-0",
                risk.statusTone === "danger" && "text-rose-400",
                risk.statusTone === "warn" && "text-amber-400",
                risk.statusTone === "safe" && "text-emerald-400",
              )}
            />
            <div>
              <div className="font-semibold text-foreground">
                {sel.label} · {sel.phaseName ?? sel.kind}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {data.env?.toUpperCase()} · {sel.drawdownType.toUpperCase()} DD ·{" "}
                {isVi ? "Tài khoản" : "Accounts"}: {accounts.length}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant={
                risk.statusTone === "danger"
                  ? "destructive"
                  : risk.statusTone === "warn"
                    ? "warning"
                    : "success"
              }
              size="sm"
            >
              {isVi ? "Buffer gần nhất" : "Binding"}: $
              {Number.isFinite(risk.bindingBufferUsd) ? risk.bindingBufferUsd.toFixed(2) : "∞"}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className={cn("rounded-lg p-2.5", FROSTED_PANEL_SUBCARD)}>
            <div className="text-[10px] text-muted-foreground">Balance</div>
            <div className="text-sm font-bold text-foreground">${risk.balance.toFixed(2)}</div>
          </div>
          <div className={cn("rounded-lg p-2.5", FROSTED_PANEL_SUBCARD)}>
            <div className="text-[10px] text-muted-foreground">Equity</div>
            <div className="text-sm font-bold text-foreground">${risk.equity.toFixed(2)}</div>
          </div>
          <div className={cn("rounded-lg p-2.5", FROSTED_PANEL_SUBCARD)}>
            <div className="text-[10px] text-muted-foreground">Unrealized PnL</div>
            <div
              className={cn(
                "text-sm font-bold",
                risk.totalUnrealizedPnl >= 0 ? "text-emerald-400" : "text-rose-400",
              )}
            >
              {risk.totalUnrealizedPnl >= 0 ? "+" : ""}${risk.totalUnrealizedPnl.toFixed(2)}
            </div>
          </div>
          <div className={cn("rounded-lg p-2.5", FROSTED_PANEL_SUBCARD)}>
            <div className="text-[10px] text-muted-foreground">
              {risk.profitTargetEquity != null ? "Profit Target" : "Available"}
            </div>
            <div className="text-sm font-bold text-cyan-400">
              {risk.profitTargetEquity != null
                ? `${risk.profitTargetPct.toFixed(2)}% / ${sel.profitTargetPercent}%`
                : `$${risk.availableBalance.toFixed(2)}`}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className={cn("rounded-lg p-2.5 space-y-1.5", FROSTED_PANEL_SUBCARD)}>
            <div className="flex justify-between text-[11px]">
              <span className="text-muted-foreground">
                Daily Loss ({risk.dailyLossUsedPct.toFixed(2)}% / {sel.maxDailyLossPercent}%)
              </span>
              <span className="font-semibold text-foreground">
                Floor ${risk.dailyLimit.toFixed(2)}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
              <div
                className={cn(
                  "h-full transition-all",
                  dailyPct >= 80 ? "bg-rose-500" : dailyPct >= 50 ? "bg-amber-400" : "bg-emerald-500",
                )}
                style={{ width: `${dailyPct}%` }}
              />
            </div>
          </div>

          <div className={cn("rounded-lg p-2.5 space-y-1.5", FROSTED_PANEL_SUBCARD)}>
            <div className="flex justify-between text-[11px]">
              <span className="text-muted-foreground">
                Max DD ({risk.drawdownUsedPct.toFixed(2)}% / {sel.maxDrawdownPercent}%)
              </span>
              <span className="font-semibold text-foreground">
                Floor ${risk.ddLimit.toFixed(2)}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
              <div
                className={cn(
                  "h-full transition-all",
                  ddPct >= 80 ? "bg-rose-500" : ddPct >= 50 ? "bg-amber-400" : "bg-emerald-500",
                )}
                style={{ width: `${ddPct}%` }}
              />
            </div>
          </div>
        </div>

        {positions.length > 0 && (
          <div className={cn("overflow-x-auto rounded-xl p-2", FROSTED_PANEL_CARD)}>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border/40 text-[10px] uppercase text-muted-foreground">
                  <th className="p-1.5">Asset</th>
                  <th className="p-1.5">Side</th>
                  <th className="p-1.5">Qty</th>
                  <th className="p-1.5">Entry / Mark</th>
                  <th className="p-1.5">uPnL</th>
                  <th className="p-1.5">Liq</th>
                  <th className="p-1.5">Daily / DD Breach</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/25">
                {positions.map((p) => (
                  <tr key={p.positionId}>
                    <td className="p-1.5 font-bold text-foreground">{p.asset}</td>
                    <td className="p-1.5">
                      <span
                        className={cn(
                          "px-1.5 py-0.5 rounded text-[10px] font-bold uppercase",
                          p.positionSide === "long"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-rose-500/15 text-rose-400",
                        )}
                      >
                        {p.positionSide} {p.leverage}x
                      </span>
                    </td>
                    <td className="p-1.5">{p.quantity}</td>
                    <td className="p-1.5 text-muted-foreground">
                      {p.entryPrice} → <span className="text-foreground">{p.markPrice}</span>
                    </td>
                    <td
                      className={cn(
                        "p-1.5 font-bold",
                        p.unrealizedPnl >= 0 ? "text-emerald-400" : "text-rose-400",
                      )}
                    >
                      {p.unrealizedPnl >= 0 ? "+" : ""}${p.unrealizedPnl.toFixed(2)}
                    </td>
                    <td className="p-1.5 text-amber-300">{p.liquidationPrice.toFixed(2)}</td>
                    <td className="p-1.5 text-rose-300">
                      {p.dailyBreachPrice != null ? p.dailyBreachPrice.toFixed(2) : "—"} /{" "}
                      {p.drawdownBreachPrice != null ? p.drawdownBreachPrice.toFixed(2) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {(orders.length > 0 || (ts && ts.closedCount > 0)) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/30 bg-muted/15 px-3 py-2 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <WalletIcon className="size-3.5 text-primary" />
              {isVi ? "Lệnh chờ" : "Open orders"}: <strong className="text-foreground">{orders.length}</strong>
            </span>
            {ts && (
              <span>
                {isVi ? "Đã đóng" : "Closed"}: <strong className="text-foreground">{ts.closedCount}</strong> · WR{" "}
                <strong className="text-foreground">{ts.winRate}%</strong> · Realized{" "}
                <strong className={ts.totalRealizedPnl >= 0 ? "text-emerald-400" : "text-rose-400"}>
                  ${ts.totalRealizedPnl.toFixed(2)}
                </strong>
              </span>
            )}
          </div>
        )}
      </div>
    );
  },
});

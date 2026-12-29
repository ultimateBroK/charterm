"use client";

import React from "react";
import {
  ShieldAlertIcon,
  ShieldCheckIcon,
  AlertTriangleIcon,
  CalculatorIcon,
  CheckCircle2Icon,
  XCircleIcon,
  TargetIcon,
  ClockIcon,
  ActivityIcon,
} from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { FROSTED_PANEL_CARD, FROSTED_PANEL_SUBCARD } from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";
import { createToolRenderer } from "@/components/tool-ui/shared/create-tool-renderer";

/**
 * Render 1: Risk Exposure Card UI (get_risk_exposure)
 */
export const RiskExposureRender = createToolRenderer<
  {
    accountSummary?: {
      balance: number;
      equity: number;
      margin: number;
      freeMargin: number;
      marginLevel: number;
      floatingProfit: number;
      isLive?: boolean;
    };
    riskLevel?: "HEALTHY" | "WARNING" | "CRITICAL";
    totalOpenPositions?: number;
    totalOpenLots?: number;
    floatingDdPercent?: number;
    symbolBreakdown?: Array<{
      symbol: string;
      totalLots: number;
      buyLots: number;
      sellLots: number;
      count: number;
      floatingProfit?: number;
      pnl?: number;
    }>;
    positions?: Array<{
      ticket: number;
      symbol: string;
      type: "BUY" | "SELL";
      volume: number;
      openPrice: number;
      currentPrice: number;
      sl: number;
      tp: number;
      profit?: number;
      openTime?: string;
    }>;
    warnings?: string[];
  },
  { symbolFilter?: string }
>({
  title: ({ isVi }) =>
    isVi ? "Đánh giá Rủi ro & Quản trị Vị thế" : "Risk Exposure & Margin Assessment",
  badge: ({ data }) => data?.riskLevel,
  loadingMessage: ({ isVi }) =>
    isVi ? "Đang tính toán Margin Level & Drawdown…" : "Calculating Margin Level & Drawdown…",
  render: ({ data: res, isVi }) => {
    if (!res.riskLevel) return null;
    const riskLevel = res.riskLevel;
    const acc = res.accountSummary;
    const positions = res.positions || [];
    const symbolBreakdown = res.symbolBreakdown || [];
    const warnings = res.warnings || [];

    return (
      <div className="space-y-3 p-1">
        {/* Risk Status Banner */}
        <div
          className={cn(
            "flex items-center justify-between rounded-xl border p-3 shadow-2xs backdrop-blur-md transition-colors",
            riskLevel === "HEALTHY" && "border-bull/35 bg-bull/10 text-bull",
            riskLevel === "WARNING" && "border-warn/35 bg-warn/10 text-warn",
            riskLevel === "CRITICAL" && "border-bear/35 bg-bear/10 text-bear",
          )}
        >
          <div className="flex items-center gap-2.5">
            {riskLevel === "HEALTHY" && <ShieldCheckIcon className="size-5 text-bull shrink-0" />}
            {riskLevel === "WARNING" && <AlertTriangleIcon className="size-5 text-warn shrink-0" />}
            {riskLevel === "CRITICAL" && <ShieldAlertIcon className="size-5 text-bear shrink-0" />}
            <div>
              <div className="text-xs font-bold">
                {isVi
                  ? riskLevel === "HEALTHY"
                    ? "Tài khoản an toàn"
                    : riskLevel === "WARNING"
                    ? "Cảnh báo rủi ro"
                    : "Rủi ro nguy hiểm"
                  : `Account status: ${riskLevel}`}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 text-micro text-foreground/80">
                {acc ? (
                  <>
                    <span>Balance: ${(acc.balance ?? 0).toLocaleString()}</span>
                    <span>Equity: ${(acc.equity ?? 0).toLocaleString()}</span>
                  </>
                ) : null}
              </div>
            </div>
          </div>
          <Badge
            variant={riskLevel === "HEALTHY" ? "success" : riskLevel === "WARNING" ? "warning" : "destructive"}
            dot
            className="font-bold"
          >
            {riskLevel}
          </Badge>
        </div>

        {/* Account Metrics Grid */}
        {acc && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className={cn("rounded-lg p-2.5", FROSTED_PANEL_SUBCARD)}>
              <div className="text-micro text-muted-foreground font-semibold">Margin Level</div>
              <div className={cn("text-base font-extrabold tabular-nums", (acc.marginLevel ?? 0) < 150 ? "text-bear" : (acc.marginLevel ?? 0) < 300 ? "text-warn" : "text-bull")}>
                {(acc.marginLevel ?? 0) > 0 ? `${(acc.marginLevel ?? 0).toFixed(1)}%` : "N/A"}
              </div>
            </div>

            <div className={cn("rounded-lg p-2.5", FROSTED_PANEL_SUBCARD)}>
              <div className="text-micro text-muted-foreground font-semibold">Floating PnL</div>
              <div className={cn("text-base font-extrabold tabular-nums", (acc.floatingProfit ?? 0) >= 0 ? "text-bull" : "text-bear")}>
                {(acc.floatingProfit ?? 0) >= 0 ? "+" : ""}${(acc.floatingProfit ?? 0).toFixed(2)}
              </div>
            </div>

            <div className={cn("rounded-lg p-2.5", FROSTED_PANEL_SUBCARD)}>
              <div className="text-micro text-muted-foreground font-semibold">Tổng Lot Đang Mở</div>
              <div className="text-base font-extrabold tabular-nums text-foreground">
                {(res.totalOpenLots ?? 0).toFixed(2)} Lot ({res.totalOpenPositions ?? 0} lệnh)
              </div>
            </div>

            <div className={cn("rounded-lg p-2.5", FROSTED_PANEL_SUBCARD)}>
              <div className="text-micro text-muted-foreground font-semibold">Drawdown (%)</div>
              <div className={cn("text-base font-extrabold tabular-nums", Math.abs(res.floatingDdPercent ?? 0) > 10 ? "text-bear" : "text-foreground")}>
                {res.floatingDdPercent ?? 0}%
              </div>
            </div>
          </div>
        )}

        {/* Symbol Breakdown */}
        {symbolBreakdown.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <div className="text-xs font-semibold text-muted-foreground">Phân bổ vị thế theo sản phẩm</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {symbolBreakdown.map((s) => {
                const pnl = s.floatingProfit ?? s.pnl ?? 0;
                const isPos = pnl >= 0;
                return (
                  <div key={s.symbol} className={cn("flex items-center justify-between rounded-md px-3 py-1.5 text-xs", FROSTED_PANEL_SUBCARD)}>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-foreground">{s.symbol}</span>
                      <span className="text-micro text-muted-foreground">
                        ({s.count ?? 0} lệnh, {s.totalLots ?? 0} Lot)
                      </span>
                    </div>
                    <div className={cn("font-semibold tabular-nums", isPos ? "text-bull" : "text-bear")}>
                      {isPos ? "+" : ""}${pnl.toFixed(2)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Open Positions Detailed List */}
        {positions.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <div className="text-xs font-semibold text-muted-foreground">Chi tiết các vị thế đang mở ({positions.length})</div>
            <div className={cn("overflow-x-auto rounded-lg", FROSTED_PANEL_CARD)}>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border/60 bg-muted/50 text-micro text-muted-foreground font-semibold">
                  <tr>
                    <th className="py-2 px-3">Ticket</th>
                    <th className="py-2 px-2">Cặp</th>
                    <th className="py-2 px-2">Loại</th>
                    <th className="py-2 px-2 text-right">Khối lượng</th>
                    <th className="py-2 px-2 text-right">Giá vào</th>
                    <th className="py-2 px-2 text-right">SL / TP</th>
                    <th className="py-2 px-3 text-right">PnL tạm tính</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30 font-sans">
                  {positions.map((p) => {
                    const prof = p.profit ?? 0;
                    const isPos = prof >= 0;
                    return (
                      <tr key={p.ticket} className="hover:bg-muted/30 transition-colors">
                        <td className="py-2 px-3 font-mono text-micro text-muted-foreground">#{p.ticket}</td>
                        <td className="py-2 px-2 font-bold text-foreground">{p.symbol}</td>
                        <td className="py-2 px-2">
                          <span
                            className={cn(
                              "inline-flex items-center px-1.5 py-0.5 rounded text-micro font-bold uppercase",
                              p.type === "BUY" ? "bg-bull/15 text-bull" : "bg-bear/15 text-bear",
                            )}
                          >
                            {p.type}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-right font-medium tabular-nums">{p.volume} Lot</td>
                        <td className="py-2 px-2 text-right font-mono text-micro tabular-nums">{p.openPrice}</td>
                        <td className="py-2 px-2 text-right font-mono text-micro text-muted-foreground tabular-nums">
                          {(p.sl ?? 0) > 0 ? p.sl : "—"} / {(p.tp ?? 0) > 0 ? p.tp : "—"}
                        </td>
                        <td className={cn("py-2 px-3 text-right font-bold tabular-nums", isPos ? "text-bull" : "text-bear")}>
                          {isPos ? "+" : ""}${prof.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Warnings list */}
        {warnings.length > 0 && (
          <div className="rounded-lg border border-warn/30 bg-warn/10 p-2.5 space-y-1 text-xs text-warn">
            {warnings.map((w, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <span className="shrink-0">•</span>
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  },
});

/**
 * Render 2: Position Size Calculator Card UI (calculate_position_size)
 */
export const CalculatePositionSizeRender = createToolRenderer<
  {
    symbol?: string;
    direction?: "BUY" | "SELL";
    entryPrice?: number;
    slPrice?: number;
    accountBalance?: number;
    riskPercent?: number;
    targetRiskDollars?: number;
    recommendedLot?: number;
    actualRiskUsd?: number;
    lossPerLot?: number;
    distancePips?: number;
    scenarios?: Array<{
      label?: string;
      direction?: "BUY" | "SELL";
      entryPrice: number;
      slPrice: number;
      riskPercent: number;
      lossPerLot: number;
      recommendedLot: number;
      targetRiskDollars: number;
      actualRiskUsd: number;
      actualRiskPercent: number;
      distancePips: number;
      unitLabel?: string;
    }>;
  },
  {
    symbol?: string;
    entryPrice?: number;
    slPrice?: number;
    riskPercent?: number;
    riskAmountUsd?: number;
    accountBalance?: number;
  }
>({
  title: ({ isVi, data, args }) => {
    const sym = (data?.symbol || args?.symbol || "").toUpperCase();
    const base = isVi
      ? "Khối lượng lệnh"
      : "Position size";
    if (data?.scenarios && data.scenarios.length > 1 && sym) {
      return `${base}: ${sym}`;
    }
    const dir =
      data?.direction ||
      (args?.entryPrice != null && args?.slPrice != null && args.entryPrice !== args.slPrice
        ? args.entryPrice > args.slPrice
          ? "BUY"
          : "SELL"
        : "");
    return sym ? `${base}: ${sym}${dir ? ` ${dir}` : ""}` : base;
  },
  badge: ({ isVi, data }) => {
    if (data?.scenarios && data.scenarios.length > 1) {
      return isVi ? `${data.scenarios.length} Kịch bản` : `${data.scenarios.length} Scenarios`;
    }
    if (data?.distancePips != null) {
      return `${data.distancePips} pips`;
    }
    return isVi ? "Quản lý Vốn" : "Position Sizing";
  },
  loadingMessage: ({ isVi }) =>
    isVi
      ? "Đang tính toán khối lượng lot tối ưu…"
      : "Calculating recommended position lot size…",
  render: ({ data: res, isVi }) => {
    const scenarios = res.scenarios && res.scenarios.length > 1 ? res.scenarios : null;
    if (!scenarios && res.recommendedLot == null) return null;
    if (scenarios) {
      return (
        <div className="space-y-2.5 p-1">
          <div className="grid grid-cols-1 @[560px]/tool:grid-cols-2 gap-2.5">
            {scenarios.map((sc, idx) => {
              const isSell = sc.direction === "SELL";
              return (
                <div
                  key={`${sc.label ?? sc.direction}-${idx}`}
                  className={cn(
                    "rounded-xl border p-3 space-y-2",
                    isSell ? "border-bear/35 bg-bear/[0.07]" : "border-bull/35 bg-bull/[0.07]",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn("text-micro font-bold", isSell ? "text-bear" : "text-bull")}>
                      {sc.label || sc.direction} ({res.symbol || "—"})
                    </span>
                    <Badge variant={isSell ? "destructive" : "success"} size="sm" className="font-mono text-micro">
                      {sc.distancePips} pips
                    </Badge>
                  </div>
                  <div className="flex items-baseline gap-1.5 tabular-nums">
                    <span className={cn("text-xl font-semibold tracking-tight", isSell ? "text-bear" : "text-bull")}>
                      {sc.recommendedLot.toFixed(2)}
                    </span>
                    <span className="text-xs font-semibold text-muted-foreground">Lot</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 text-micro text-muted-foreground font-mono tabular-nums">
                    <span>{sc.entryPrice} → {sc.slPrice}</span>
                    <span>
                      {isVi ? "Rủi ro" : "Risk"}:{" "}
                      <strong className="text-foreground">-${sc.actualRiskUsd.toFixed(2)}</strong> ({sc.actualRiskPercent.toFixed(2)}%)
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="text-[11px] text-muted-foreground px-1">
            {isVi ? "Số dư tính toán:" : "Account balance:"}{" "}
            <strong className="font-mono tabular-nums text-foreground">
              ${res.accountBalance != null ? res.accountBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—"}
            </strong>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-3 p-1">
        {/* Recommended Lot Size Highlight Hero */}
        <div className="rounded-xl border border-bull/35 bg-bull/[0.08] p-4 flex items-center justify-between shadow-xs">
          <div>
            <div className="text-micro font-bold text-bull">
              {isVi ? "Khối lượng lệnh đề xuất" : "Recommended position size"}
            </div>
            <div className="text-3xl font-black tabular-nums text-foreground tracking-tight flex items-baseline gap-1.5 mt-0.5">
              <span className="text-bull">
                {(res.recommendedLot ?? 0).toFixed(2)}
              </span>
              <span className="text-sm font-semibold text-muted-foreground">Lot</span>
            </div>
            <div className="text-xs text-muted-foreground mt-1">
              {isVi ? "Rủi ro:" : "Risk:"}{" "}
              <strong className="text-foreground">${(res.actualRiskUsd ?? 0).toFixed(2)}</strong> ({res.riskPercent ?? 0}%{" "}
              {isVi ? "số dư" : "of"} ${(res.accountBalance ?? 0).toLocaleString()})
            </div>
          </div>
          <div className="size-12 rounded-full border border-bull/30 bg-bull/15 flex items-center justify-center shrink-0">
            <CalculatorIcon className="size-6 text-bull" />
          </div>
        </div>

        {/* Risk Detail Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className={cn("rounded-lg p-2.5", FROSTED_PANEL_SUBCARD)}>
            <div className="text-micro text-muted-foreground font-semibold">Sản phẩm</div>
            <div className="text-sm font-bold text-foreground">{res.symbol || "—"}</div>
          </div>
          <div className={cn("rounded-lg p-2.5", FROSTED_PANEL_SUBCARD)}>
            <div className="text-micro text-muted-foreground font-semibold">Khoảng SL (Pips)</div>
            <div className="text-sm font-bold tabular-nums text-foreground">{res.distancePips ?? 0} pips</div>
          </div>
          <div className={cn("rounded-lg p-2.5", FROSTED_PANEL_SUBCARD)}>
            <div className="text-micro text-muted-foreground font-semibold">Rủi ro / 1 Lot</div>
            <div className="text-sm font-bold tabular-nums text-foreground">${(res.lossPerLot ?? 0).toLocaleString()}</div>
          </div>
          <div className={cn("rounded-lg p-2.5", FROSTED_PANEL_SUBCARD)}>
            <div className="text-micro text-muted-foreground font-semibold">Mức lỗ tối đa</div>
            <div className="text-sm font-bold tabular-nums text-bear">-${(res.targetRiskDollars ?? 0).toFixed(2)}</div>
          </div>
        </div>
      </div>
    );
  },
});

/**
 * Render 3: Trade Analytics Card UI (get_trade_analytics)
 */
export const TradeAnalyticsRender = createToolRenderer<
  {
    period?: string;
    totalTrades?: number;
    winRate?: number;
    netProfit?: number;
    totalPnl?: number;
    stats?: {
      totalTrades?: number;
      winTrades?: number;
      lossTrades?: number;
      winRate?: number;
      profitFactor?: number;
      totalPnl?: number;
      netProfit?: number;
      grossProfit?: number;
      grossLoss?: number;
      maxDrawdown?: number;
      avgWin?: number;
      avgLoss?: number;
      bestTrade?: number | { symbol?: string; type?: string; volume?: number; profit?: number } | null;
      worstTrade?: number | { symbol?: string; type?: string; volume?: number; profit?: number } | null;
      expectancy?: number;
    };
    symbolBreakdown?: Array<{
      symbol: string;
      trades?: number;
      count?: number;
      winRate?: number;
      pnl?: number;
      netProfit?: number;
      floatingProfit?: number;
    }>;
  },
  { period?: string; symbolFilter?: string }
>({
  title: ({ isVi }) =>
    isVi
      ? "Thống kê Hiệu suất Giao dịch (Trade Analytics)"
      : "Performance & Trade Analytics",
  badge: ({ isVi }) => (isVi ? "Thống kê Hiệu suất" : "Performance Analytics"),
  loadingMessage: ({ isVi }) =>
    isVi
      ? "Đang tính toán chỉ số Winrate & PnL…"
      : "Calculating Winrate & Performance stats…",
  render: ({ data: res }) => {
    const st = res.stats || (res as unknown as typeof res.stats);
    const totalPnl = st?.totalPnl ?? st?.netProfit ?? res?.netProfit ?? res?.totalPnl ?? 0;
    const isProfitable = totalPnl >= 0;
    const winRate = st?.winRate ?? res?.winRate ?? 0;

    return (
      <div className="space-y-3 p-1">
        {/* PnL & Winrate Banner */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className={cn("rounded-xl border p-3 flex flex-col justify-between", isProfitable ? "border-bull/30 bg-bull/10" : "border-bear/30 bg-bear/10")}>
            <div className="text-micro font-bold text-muted-foreground">Tổng Lợi Nhuận (Net PnL)</div>
            <div className={cn("text-2xl font-black tabular-nums mt-1", isProfitable ? "text-bull" : "text-bear")}>
              {isProfitable ? "+" : ""}${totalPnl.toFixed(2)}
            </div>
            <div className="text-micro text-muted-foreground mt-1">
              Đã chốt trên {st?.totalTrades ?? res?.totalTrades ?? 0} giao dịch
            </div>
          </div>

          <div className={cn("rounded-xl p-3 flex flex-col justify-between", FROSTED_PANEL_CARD)}>
            <div className="text-micro font-bold text-muted-foreground">Tỷ Lệ Thắng (Win Rate)</div>
            <div className="text-2xl font-black tabular-nums text-foreground mt-1 flex items-baseline gap-1">
              <span>{winRate.toFixed(1)}%</span>
              <span className="text-xs font-normal text-muted-foreground">
                ({st?.winTrades ?? 0}W / {st?.lossTrades ?? 0}L)
              </span>
            </div>
            {/* Mini Progress bar */}
            <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden mt-1 flex">
              <div className="bg-bull h-full" style={{ width: `${winRate}%` }} />
              <div className="bg-bear h-full flex-1" />
            </div>
          </div>

          <div className={cn("rounded-xl p-3 flex flex-col justify-between", FROSTED_PANEL_CARD)}>
            <div className="text-micro font-bold text-muted-foreground">Profit Factor</div>
            <div className="text-2xl font-black tabular-nums text-foreground mt-1">
              {st?.profitFactor && st.profitFactor > 0 ? st.profitFactor.toFixed(2) : "—"}
            </div>
            <div className="flex flex-wrap items-center gap-x-2 text-micro text-muted-foreground mt-1">
              <span>Tổng thắng: <strong className="text-bull">+${(st?.grossProfit ?? 0).toFixed(0)}</strong></span>
              <span>Lỗ: <strong className="text-bear">-${Math.abs(st?.grossLoss ?? 0).toFixed(0)}</strong></span>
            </div>
          </div>
        </div>

        {/* Detailed Matrix */}
        {st && (() => {
          const bestVal = typeof st.bestTrade === "number" ? st.bestTrade : (st.bestTrade?.profit ?? 0);
          const worstVal = typeof st.worstTrade === "number" ? st.worstTrade : (st.worstTrade?.profit ?? 0);
          const bestSym = typeof st.bestTrade === "object" && st.bestTrade ? st.bestTrade.symbol : undefined;
          const worstSym = typeof st.worstTrade === "object" && st.worstTrade ? st.worstTrade.symbol : undefined;

          return (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className={cn("rounded-lg p-2", FROSTED_PANEL_SUBCARD)}>
                <div className="text-micro text-muted-foreground font-semibold">Lệnh thắng TB</div>
                <div className="font-bold text-bull tabular-nums">+${(st.avgWin ?? 0).toFixed(2)}</div>
              </div>
              <div className={cn("rounded-lg p-2", FROSTED_PANEL_SUBCARD)}>
                <div className="text-micro text-muted-foreground font-semibold">Lệnh thua TB</div>
                <div className="font-bold text-bear tabular-nums">-${Math.abs(st.avgLoss ?? 0).toFixed(2)}</div>
              </div>
              <div className={cn("rounded-lg p-2", FROSTED_PANEL_SUBCARD)}>
                <div className="text-micro text-muted-foreground font-semibold">Lệnh thắng lớn nhất</div>
                <div className="font-bold text-bull tabular-nums">
                  +${bestVal.toFixed(2)}
                  {bestSym ? <span className="text-micro font-normal text-muted-foreground ml-1">({bestSym})</span> : null}
                </div>
              </div>
              <div className={cn("rounded-lg p-2", FROSTED_PANEL_SUBCARD)}>
                <div className="text-micro text-muted-foreground font-semibold">Lệnh thua lớn nhất</div>
                <div className="font-bold text-bear tabular-nums">
                  -${Math.abs(worstVal).toFixed(2)}
                  {worstSym ? <span className="text-micro font-normal text-muted-foreground ml-1">({worstSym})</span> : null}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Symbol Breakdown */}
        {res.symbolBreakdown && res.symbolBreakdown.length > 0 && (
          <div className="space-y-1 pt-1">
            <div className="text-xs font-semibold text-muted-foreground">Hiệu suất theo sản phẩm</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {res.symbolBreakdown.map((sb) => {
                const pnl = sb?.pnl ?? sb?.floatingProfit ?? 0;
                const isPos = pnl >= 0;
                const tradeCount = sb?.trades ?? sb?.count ?? 0;
                const winRatio = sb?.winRate != null ? `${sb.winRate}%` : "—";
                return (
                  <div key={sb.symbol} className={cn("flex items-center justify-between rounded-md px-3 py-1.5 text-xs", FROSTED_PANEL_SUBCARD)}>
                    <div>
                      <span className="font-bold text-foreground">{sb.symbol}</span>
                      <span className="text-micro text-muted-foreground ml-1.5">({tradeCount} lệnh, Win {winRatio})</span>
                    </div>
                    <div className={cn("font-semibold tabular-nums", isPos ? "text-bull" : "text-bear")}>
                      {isPos ? "+" : ""}${pnl.toFixed(2)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  },
});

/**
 * Render 4: Export Trade Journal Card UI (export_trade_journal)
 */
export const ExportTradeJournalRender = createToolRenderer<
  {
    period?: string;
    totalTrades?: number;
    tradeCount?: number;
    totalPnl?: number;
    totalNetProfit?: number;
    winRate?: number;
    trades?: Array<{
      ticket: number;
      symbol: string;
      type: "BUY" | "SELL";
      volume: number;
      openPrice: number;
      closePrice: number;
      profit?: number;
      openTime?: string;
      closeTime?: string;
      pips?: number;
      rMultiple?: number;
    }>;
  },
  { period?: string; title?: string }
>({
  title: ({ isVi }) =>
    isVi
      ? "Nhật ký Giao dịch Chi tiết (Trade Journal)"
      : "Trade Journal Export",
  badge: ({ isVi }) => (isVi ? "Nhật ký Giao dịch" : "Trade Journal"),
  loadingMessage: ({ isVi }) =>
    isVi
      ? "Đang truy xuất nhật ký lịch sử giao dịch…"
      : "Exporting trade journal entries…",
  render: ({ data: res }) => {
    const trades = res.trades || (res as { recentTrades?: typeof res.trades }).recentTrades || [];
    const totalTrades = res.totalTrades ?? res.tradeCount ?? trades.length;
    const totalPnl = res.totalPnl ?? res.totalNetProfit ?? 0;
    const isProfitable = totalPnl >= 0;

    return (
      <div className="space-y-3 p-1">
        {/* Header Summary */}
        <div className={cn("flex items-center justify-between rounded-xl p-3", FROSTED_PANEL_CARD)}>
          <div>
            <div className="text-micro text-muted-foreground font-bold">Tổng kết Nhật ký ({res.period || "Kỳ"})</div>
            <div className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-foreground mt-0.5">
              <span>Đã ghi nhận <strong className="text-primary">{totalTrades}</strong> giao dịch</span>
              <span>Winrate: <strong className="text-bull">{res.winRate ?? 0}%</strong></span>
            </div>
          </div>
          <div className={cn("text-lg font-black tabular-nums", isProfitable ? "text-bull" : "text-bear")}>
            {isProfitable ? "+" : ""}${totalPnl.toFixed(2)}
          </div>
        </div>

        {/* Trade Journal Table */}
        {trades.length > 0 && (
          <div className={cn("overflow-x-auto rounded-lg", FROSTED_PANEL_CARD)}>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border/60 bg-muted/50 text-micro text-muted-foreground font-semibold">
                <tr>
                  <th className="py-2 px-3">Ticket</th>
                  <th className="py-2 px-2">Cặp</th>
                  <th className="py-2 px-2">Loại</th>
                  <th className="py-2 px-2 text-right">Khối lượng</th>
                  <th className="py-2 px-2 text-right">Vào / Đóng</th>
                  <th className="py-2 px-2 text-right">Pips</th>
                  <th className="py-2 px-3 text-right">Lợi nhuận</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30 font-sans">
                {trades.map((t) => {
                  const prof = t.profit ?? 0;
                  const isPos = prof >= 0;
                  return (
                    <tr key={t.ticket} className="hover:bg-muted/30 transition-colors">
                      <td className="py-2 px-3 font-mono text-micro text-muted-foreground">#{t.ticket}</td>
                      <td className="py-2 px-2 font-bold text-foreground">{t.symbol}</td>
                      <td className="py-2 px-2">
                        <span
                          className={cn(
                            "inline-flex items-center px-1.5 py-0.5 rounded text-micro font-bold uppercase",
                            t.type === "BUY" ? "bg-bull/15 text-bull" : "bg-bear/15 text-bear",
                          )}
                        >
                          {t.type}
                        </span>
                      </td>
                      <td className="py-2 px-2 text-right font-medium tabular-nums">{t.volume} Lot</td>
                      <td className="py-2 px-2 text-right font-mono text-[11px] tabular-nums text-muted-foreground">
                        {t.openPrice} → {t.closePrice}
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-[11px] tabular-nums">
                        {t.pips != null ? `${t.pips > 0 ? "+" : ""}${t.pips}` : "—"}
                      </td>
                      <td className={cn("py-2 px-3 text-right font-bold tabular-nums", isPos ? "text-bull" : "text-bear")}>
                        {isPos ? "+" : ""}${prof.toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  },
});

/**
 * Render 6: Unified Account Journal & Analytics Card (account_journal)
 */
export const AccountJournalRender = React.memo(function AccountJournalRender(props: {
  result?: unknown;
  status?: { type: string };
  args?: { period?: string; symbolFilter?: string; includeJournal?: boolean };
}) {
  const res = props.result as { journalMarkdown?: string; includeJournal?: boolean; trades?: unknown[]; recentTrades?: unknown[] } | undefined;
  const hasTrades = Boolean(
    (Array.isArray(res?.trades) && res.trades.length > 0) ||
    (Array.isArray(res?.recentTrades) && res.recentTrades.length > 0),
  );
  const showJournal = Boolean(res?.journalMarkdown || res?.includeJournal || props.args?.includeJournal);

  if (showJournal && (res?.journalMarkdown || hasTrades)) {
    return (
      <div className="space-y-2">
        <TradeAnalyticsRender {...props} />
        <ExportTradeJournalRender {...props} />
      </div>
    );
  }
  return <TradeAnalyticsRender {...props} />;
});

/**
 * Render 5: Evaluate Plan Card UI (evaluate_plan)
 */
export const EvaluatePlanRender = createToolRenderer<
  {
    symbol?: string;
    timeframe?: string;
    evaluatedPosition?: {
      status: "TP_HIT" | "SL_HIT" | "OPEN";
      hitPrice?: number;
      hitTime?: string;
      hitBarIndex?: number;
      pipsGained?: number;
      currentPrice: number;
      highestHigh: number;
      lowestLow: number;
      distanceToTpPips?: number;
      distanceToSlPips?: number;
      summaryVi: string;
    } | null;
    priceAction?: {
      structureBias: string;
      structureDescription: string;
      patterns: Array<{
        name: string;
        type: string;
        strength: string;
        detail: string;
      }>;
      summaryVi: string;
    } | null;
    summaryVi?: string;
    score?: number;
    isViable?: boolean;
  },
  {
    symbol?: string;
    type?: "buy" | "sell";
    entryPrice?: number;
    tp?: number;
    sl?: number;
    timeframe?: string;
  }
>({
  title: ({ isVi }) =>
    isVi
      ? "Đánh giá Kế hoạch Giao dịch (Plan Evaluator)"
      : "Trading Plan Evaluator",
  badge: ({ isVi, data }) => {
    const status = data?.evaluatedPosition?.status;
    return status ? `Plan: ${status}` : (isVi ? "Đánh giá Plan" : "Plan Evaluation");
  },
  loadingMessage: ({ isVi }) =>
    isVi
      ? "Đang tra cứu dữ liệu nến và đánh giá vị thế…"
      : "Evaluating trading plan on historical bars…",
  render: ({ data: res, isVi }) => {
    const pos = res.evaluatedPosition;
    const pa = res.priceAction;
    const posStatus = pos?.status ?? (res.isViable === false ? "SL_HIT" : "OPEN");
    const isTpHit = posStatus === "TP_HIT";
    const isSlHit = posStatus === "SL_HIT";
    const isOpen = posStatus === "OPEN";

    const pipsGained = pos?.pipsGained;
    const pipsFormatted = pipsGained != null ? `${pipsGained >= 0 ? "+" : ""}${pipsGained} pips` : null;

    return (
      <div className="space-y-3 p-1">
        {/* Main Status Banner */}
        <div
          className={cn(
            "flex items-center justify-between rounded-xl border p-3.5 shadow-2xs backdrop-blur-md transition-colors",
            isTpHit && "border-bull/35 bg-bull/10 text-bull",
            isSlHit && "border-bear/35 bg-bear/10 text-bear",
            isOpen && "border-info/35 bg-info/10 text-info",
          )}
        >
          <div className="flex items-center gap-3">
            {isTpHit && <CheckCircle2Icon className="size-6 text-bull shrink-0" />}
            {isSlHit && <XCircleIcon className="size-6 text-bear shrink-0" />}
            {isOpen && <ClockIcon className="size-6 text-info shrink-0" />}
            <div>
              <div className="text-sm font-bold">
                {isTpHit
                  ? isVi
                    ? "Đã Chạm Take Profit (TP Hit)"
                    : "Take Profit Reached"
                  : isSlHit
                  ? isVi
                    ? "Đã Chạm Stop Loss (SL Hit)"
                    : "Stop Loss Triggered"
                  : isVi
                  ? "Kế Hoạch Đang Chạy (Running)"
                  : "Position Running"}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 text-xs text-foreground/80 mt-0.5">
                {res.symbol ? <span>{res.symbol.toUpperCase()}</span> : null}
                {res.timeframe ? <span>{res.timeframe.toUpperCase()}</span> : null}
                {pos?.currentPrice != null ? <span>Giá hiện tại: {pos.currentPrice}</span> : null}
                {pos?.hitPrice != null ? <span>(Chạm tại: {pos.hitPrice})</span> : null}
              </div>
            </div>
          </div>
          <Badge
            variant={isTpHit ? "success" : isSlHit ? "destructive" : "default"}
            className="text-xs font-bold px-2.5 py-1"
          >
            {pipsFormatted ?? posStatus}
          </Badge>
        </div>

        {/* Position Metrics Grid */}
        {pos && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className={cn("rounded-lg p-2.5", FROSTED_PANEL_SUBCARD)}>
              <div className="text-micro text-muted-foreground font-semibold">Giá Hiện Tại</div>
              <div className="text-sm font-bold tabular-nums text-foreground mt-0.5">{pos.currentPrice}</div>
            </div>

            <div className={cn("rounded-lg p-2.5", FROSTED_PANEL_SUBCARD)}>
              <div className="text-micro text-muted-foreground font-semibold">PnL Tạm Tính</div>
              <div
                className={cn(
                  "text-sm font-bold tabular-nums mt-0.5",
                  (pos.pipsGained ?? 0) >= 0 ? "text-bull" : "text-bear",
                )}
              >
                {pipsFormatted ?? "—"}
              </div>
            </div>

            <div className={cn("rounded-lg p-2.5", FROSTED_PANEL_SUBCARD)}>
              <div className="text-micro text-muted-foreground font-semibold">Cực Trị High / Low</div>
              <div className="text-xs font-bold tabular-nums text-foreground mt-0.5">
                <span className="text-bull font-mono">{pos.highestHigh}</span> /{" "}
                <span className="text-bear font-mono">{pos.lowestLow}</span>
              </div>
            </div>

            <div className={cn("rounded-lg p-2.5", FROSTED_PANEL_SUBCARD)}>
              <div className="text-micro text-muted-foreground font-semibold">Cách TP / SL</div>
              <div className="text-xs font-medium tabular-nums text-muted-foreground mt-0.5">
                {pos.distanceToTpPips != null ? `${pos.distanceToTpPips}p to TP` : "—"} /{" "}
                {pos.distanceToSlPips != null ? `${pos.distanceToSlPips}p to SL` : "—"}
              </div>
            </div>
          </div>
        )}

        {/* Price Action & Structure */}
        {pa && (
          <div className={cn("rounded-lg p-3 space-y-2 text-xs", FROSTED_PANEL_CARD)}>
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-semibold text-muted-foreground uppercase flex items-center gap-1.5">
                <ActivityIcon className="size-3.5 text-primary" />
                Cấu trúc Price Action ({res.timeframe?.toUpperCase() ?? "M15"})
              </div>
              <Badge variant="outline" size="sm" className="font-semibold capitalize">
                {pa.structureBias}
              </Badge>
            </div>
            <div className="text-foreground/90 text-xs leading-relaxed">{pa.structureDescription}</div>

            {pa.patterns && pa.patterns.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {pa.patterns.map((p, idx) => (
                  <span
                    key={idx}
                    className={cn(
                      "inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border",
                      p.type === "bullish" && "border-bull/35 bg-bull/10 text-bull",
                      p.type === "bearish" && "border-bear/35 bg-bear/10 text-bear",
                      p.type === "neutral" && "border-border/60 bg-muted/50 text-muted-foreground",
                    )}
                  >
                    {p.name}
                    <span className="opacity-75 text-micro">({p.strength})</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Summary note / Recommendation */}
        {(res.summaryVi || pos?.summaryVi) && (
          <div className={cn("rounded-lg p-3 text-xs space-y-1", FROSTED_PANEL_CARD)}>
            <div className="font-bold text-primary flex items-center gap-1.5">
              <TargetIcon className="size-4 shrink-0" />
              Tổng kết đánh giá vị thế:
            </div>
            <div className="text-foreground/90 leading-relaxed">
              {res.summaryVi ?? pos?.summaryVi}
            </div>
          </div>
        )}
      </div>
    );
  },
});

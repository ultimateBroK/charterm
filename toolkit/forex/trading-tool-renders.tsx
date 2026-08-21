"use client";

import React, { memo } from "react";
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
import { CollapsibleToolWrapper } from "@/components/tool-ui/shared/collapsible-tool-wrapper";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import { LoadingRow, ErrorCard } from "./common";

/**
 * Render 1: Risk Exposure Card UI (get_risk_exposure)
 */
export const RiskExposureRender = memo(function RiskExposureRender({
  result,
  status,
}: {
  result?: unknown;
  status?: { type: string };
}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const isRunning = status?.type === "running" || result == null;
  const title = isVi ? "Đánh giá Rủi ro & Quản trị Vị thế" : "Risk Exposure & Margin Assessment";

  if (isRunning) {
    return (
      <CollapsibleToolWrapper title={title} badge={isVi ? "Risk Check" : "Risk Check"} status="running">
        <LoadingRow label={isVi ? "Đang tính toán Margin Level & Drawdown…" : "Calculating Margin Level & Drawdown…"} />
      </CollapsibleToolWrapper>
    );
  }

  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return (
      <CollapsibleToolWrapper title={title} badge={isVi ? "Lỗi" : "Error"} status="error">
        <ErrorCard message={(result as { error: string }).error} />
      </CollapsibleToolWrapper>
    );
  }

  const res = result as {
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
  };

  const riskLevel = res.riskLevel || "HEALTHY";
  const acc = res.accountSummary;
  const positions = res.positions || [];
  const symbolBreakdown = res.symbolBreakdown || [];
  const warnings = res.warnings || [];

  return (
    <CollapsibleToolWrapper title={title} badge={isVi ? "Quản trị Rủi ro" : "Risk Management"} status="complete">
      <div className="space-y-3 p-1">
        {/* Risk Status Banner */}
        <div
          className={cn(
            "flex items-center justify-between rounded-xl border p-3 shadow-2xs backdrop-blur-md transition-colors",
            riskLevel === "HEALTHY" && "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
            riskLevel === "WARNING" && "border-yellow-500/30 bg-yellow-500/10 text-yellow-300",
            riskLevel === "CRITICAL" && "border-rose-500/30 bg-rose-500/10 text-rose-300",
          )}
        >
          <div className="flex items-center gap-2.5">
            {riskLevel === "HEALTHY" && <ShieldCheckIcon className="size-5 text-emerald-400 shrink-0" />}
            {riskLevel === "WARNING" && <AlertTriangleIcon className="size-5 text-yellow-400 shrink-0" />}
            {riskLevel === "CRITICAL" && <ShieldAlertIcon className="size-5 text-rose-400 shrink-0" />}
            <div>
              <div className="text-xs font-bold uppercase tracking-wider">
                {isVi
                  ? riskLevel === "HEALTHY"
                    ? "Tài khoản An toàn"
                    : riskLevel === "WARNING"
                    ? "Cảnh báo Rủi ro"
                    : "Rủi ro Nguy hiểm!"
                  : `Account Status: ${riskLevel}`}
              </div>
              <div className="text-[11px] opacity-80">
                {acc ? `Balance: $${(acc.balance ?? 0).toLocaleString()} · Equity: $${(acc.equity ?? 0).toLocaleString()}` : ""}
              </div>
            </div>
          </div>
          <Badge
            variant={riskLevel === "HEALTHY" ? "success" : riskLevel === "WARNING" ? "warn" : "destructive"}
            className="text-xs font-bold"
          >
            {riskLevel}
          </Badge>
        </div>

        {/* Account Metrics Grid */}
        {acc && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-lg border border-border/60 bg-muted/30 p-2.5">
              <div className="text-[10px] text-muted-foreground uppercase font-semibold">Margin Level</div>
              <div className={cn("text-base font-extrabold tabular-nums", (acc.marginLevel ?? 0) < 150 ? "text-rose-400" : (acc.marginLevel ?? 0) < 300 ? "text-yellow-400" : "text-emerald-400")}>
                {(acc.marginLevel ?? 0) > 0 ? `${(acc.marginLevel ?? 0).toFixed(1)}%` : "N/A"}
              </div>
            </div>

            <div className="rounded-lg border border-border/60 bg-muted/30 p-2.5">
              <div className="text-[10px] text-muted-foreground uppercase font-semibold">Floating PnL</div>
              <div className={cn("text-base font-extrabold tabular-nums", (acc.floatingProfit ?? 0) >= 0 ? "text-emerald-400" : "text-rose-400")}>
                {(acc.floatingProfit ?? 0) >= 0 ? "+" : ""}${(acc.floatingProfit ?? 0).toFixed(2)}
              </div>
            </div>

            <div className="rounded-lg border border-border/60 bg-muted/30 p-2.5">
              <div className="text-[10px] text-muted-foreground uppercase font-semibold">Tổng Lot Đang Mở</div>
              <div className="text-base font-extrabold tabular-nums text-foreground">
                {(res.totalOpenLots ?? 0).toFixed(2)} Lot ({res.totalOpenPositions ?? 0} lệnh)
              </div>
            </div>

            <div className="rounded-lg border border-border/60 bg-muted/30 p-2.5">
              <div className="text-[10px] text-muted-foreground uppercase font-semibold">Drawdown (%)</div>
              <div className={cn("text-base font-extrabold tabular-nums", Math.abs(res.floatingDdPercent ?? 0) > 10 ? "text-rose-400" : "text-foreground")}>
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
                  <div key={s.symbol} className="flex items-center justify-between rounded-md border border-border/40 bg-card/60 px-3 py-1.5 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-foreground">{s.symbol}</span>
                      <span className="text-[10px] text-muted-foreground">
                        ({s.count ?? 0} lệnh · {s.totalLots ?? 0} Lot)
                      </span>
                    </div>
                    <div className={cn("font-semibold tabular-nums", isPos ? "text-emerald-400" : "text-rose-400")}>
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
            <div className="overflow-x-auto rounded-lg border border-border/60 bg-card/40">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border/60 bg-muted/50 text-[10px] uppercase text-muted-foreground font-semibold">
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
                        <td className="py-2 px-3 font-mono text-[11px] text-muted-foreground">#{p.ticket}</td>
                        <td className="py-2 px-2 font-bold text-foreground">{p.symbol}</td>
                        <td className="py-2 px-2">
                          <span
                            className={cn(
                              "inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase",
                              p.type === "BUY" ? "bg-emerald-500/20 text-emerald-400" : "bg-rose-500/20 text-rose-400",
                            )}
                          >
                            {p.type}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-right font-medium tabular-nums">{p.volume} Lot</td>
                        <td className="py-2 px-2 text-right font-mono text-[11px] tabular-nums">{p.openPrice}</td>
                        <td className="py-2 px-2 text-right font-mono text-[10px] text-muted-foreground tabular-nums">
                          {(p.sl ?? 0) > 0 ? p.sl : "—"} / {(p.tp ?? 0) > 0 ? p.tp : "—"}
                        </td>
                        <td className={cn("py-2 px-3 text-right font-bold tabular-nums", isPos ? "text-emerald-400" : "text-rose-400")}>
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
          <div className="rounded-lg border border-yellow-500/20 bg-yellow-500/5 p-2.5 space-y-1 text-xs text-yellow-200/90">
            {warnings.map((w, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <span className="shrink-0">•</span>
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </CollapsibleToolWrapper>
  );
});

/**
 * Render 2: Position Size Calculator Card UI (calculate_position_size)
 */
export const CalculatePositionSizeRender = memo(function CalculatePositionSizeRender({
  result,
  status,
}: {
  result?: unknown;
  status?: { type: string };
}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const isRunning = status?.type === "running" || result == null;
  const title = isVi ? "Tính toán Khối lượng Lệnh (Lot Size Calculator)" : "Position Size & Risk Calculator";

  if (isRunning) {
    return (
      <CollapsibleToolWrapper title={title} badge={isVi ? "Lot Calculator" : "Lot Calculator"} status="running">
        <LoadingRow label={isVi ? "Đang tính toán khối lượng lot tối ưu…" : "Calculating recommended position lot size…"} />
      </CollapsibleToolWrapper>
    );
  }

  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return (
      <CollapsibleToolWrapper title={title} badge={isVi ? "Lỗi" : "Error"} status="error">
        <ErrorCard message={(result as { error: string }).error} />
      </CollapsibleToolWrapper>
    );
  }

  const res = result as {
    symbol?: string;
    accountBalance?: number;
    riskPercent?: number;
    targetRiskDollars?: number;
    recommendedLot?: number;
    actualRiskUsd?: number;
    lossPerLot?: number;
    distancePips?: number;
  };

  return (
    <CollapsibleToolWrapper title={title} badge={isVi ? "Quản lý Vốn" : "Position Sizing"} status="complete">
      <div className="space-y-3 p-1">
        {/* Recommended Lot Size Highlight Hero */}
        <div className="rounded-xl border border-emerald-500/40 bg-gradient-to-br from-emerald-500/15 via-emerald-500/5 to-transparent p-4 flex items-center justify-between shadow-xs">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">Khối lượng lệnh đề xuất</div>
            <div className="text-3xl font-black tabular-nums text-foreground tracking-tight flex items-baseline gap-1.5 mt-0.5">
              <span className="bg-gradient-to-r from-emerald-300 to-teal-200 bg-clip-text text-transparent">
                {(res.recommendedLot ?? 0).toFixed(2)}
              </span>
              <span className="text-sm font-semibold text-muted-foreground">Lot</span>
            </div>
            <div className="text-xs text-muted-foreground mt-1">
              Rủi ro: <strong className="text-foreground">${(res.actualRiskUsd ?? 0).toFixed(2)}</strong> ({res.riskPercent ?? 0}% số dư ${(res.accountBalance ?? 0).toLocaleString()})
            </div>
          </div>
          <div className="size-12 rounded-full border border-emerald-500/30 bg-emerald-500/20 flex items-center justify-center shrink-0">
            <CalculatorIcon className="size-6 text-emerald-400" />
          </div>
        </div>

        {/* Risk Detail Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="rounded-lg border border-border/60 bg-muted/30 p-2.5">
            <div className="text-[10px] text-muted-foreground uppercase font-semibold">Sản phẩm</div>
            <div className="text-sm font-bold text-foreground">{res.symbol || "—"}</div>
          </div>
          <div className="rounded-lg border border-border/60 bg-muted/30 p-2.5">
            <div className="text-[10px] text-muted-foreground uppercase font-semibold">Khoảng SL (Pips)</div>
            <div className="text-sm font-bold tabular-nums text-foreground">{res.distancePips ?? 0} pips</div>
          </div>
          <div className="rounded-lg border border-border/60 bg-muted/30 p-2.5">
            <div className="text-[10px] text-muted-foreground uppercase font-semibold">Rủi ro / 1 Lot</div>
            <div className="text-sm font-bold tabular-nums text-foreground">${(res.lossPerLot ?? 0).toLocaleString()}</div>
          </div>
          <div className="rounded-lg border border-border/60 bg-muted/30 p-2.5">
            <div className="text-[10px] text-muted-foreground uppercase font-semibold">Mức lỗ tối đa</div>
            <div className="text-sm font-bold tabular-nums text-rose-400">-${(res.targetRiskDollars ?? 0).toFixed(2)}</div>
          </div>
        </div>
      </div>
    </CollapsibleToolWrapper>
  );
});

/**
 * Render 3: Trade Analytics Card UI (get_trade_analytics)
 */
export const TradeAnalyticsRender = memo(function TradeAnalyticsRender({
  result,
  status,
}: {
  result?: unknown;
  status?: { type: string };
}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const isRunning = status?.type === "running" || result == null;
  const title = isVi ? "Thống kê Hiệu suất Giao dịch (Trade Analytics)" : "Performance & Trade Analytics";

  if (isRunning) {
    return (
      <CollapsibleToolWrapper title={title} badge={isVi ? "Analytics" : "Analytics"} status="running">
        <LoadingRow label={isVi ? "Đang tính toán chỉ số Winrate & PnL…" : "Calculating Winrate & Performance stats…"} />
      </CollapsibleToolWrapper>
    );
  }

  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return (
      <CollapsibleToolWrapper title={title} badge={isVi ? "Lỗi" : "Error"} status="error">
        <ErrorCard message={(result as { error: string }).error} />
      </CollapsibleToolWrapper>
    );
  }

  const res = result as {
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
  };

  const st = res.stats || (res as any);
  const totalPnl = st?.totalPnl ?? st?.netProfit ?? res?.netProfit ?? res?.totalPnl ?? 0;
  const isProfitable = totalPnl >= 0;
  const winRate = st?.winRate ?? res?.winRate ?? 0;

  return (
    <CollapsibleToolWrapper title={title} badge={isVi ? "Thống kê Hiệu suất" : "Performance Analytics"} status="complete">
      <div className="space-y-3 p-1">
        {/* PnL & Winrate Banner */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className={cn("rounded-xl border p-3 flex flex-col justify-between", isProfitable ? "border-emerald-500/30 bg-emerald-500/10" : "border-rose-500/30 bg-rose-500/10")}>
            <div className="text-[10px] uppercase font-bold text-muted-foreground">Tổng Lợi Nhuận (Net PnL)</div>
            <div className={cn("text-2xl font-black tabular-nums mt-1", isProfitable ? "text-emerald-400" : "text-rose-400")}>
              {isProfitable ? "+" : ""}${totalPnl.toFixed(2)}
            </div>
            <div className="text-[10px] text-muted-foreground mt-1">Kỳ thống kê: {res.period || "All"}</div>
          </div>

          <div className="rounded-xl border border-border/60 bg-card/60 p-3 flex flex-col justify-between">
            <div className="text-[10px] uppercase font-bold text-muted-foreground">Tỷ Lệ Thắng (Win Rate)</div>
            <div className="text-2xl font-black tabular-nums text-foreground mt-1 flex items-baseline gap-1">
              <span>{winRate.toFixed(1)}%</span>
              <span className="text-xs font-normal text-muted-foreground">
                ({st?.winTrades ?? 0}W / {st?.lossTrades ?? 0}L)
              </span>
            </div>
            {/* Mini Progress bar */}
            <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden mt-1 flex">
              <div className="bg-emerald-400 h-full" style={{ width: `${winRate}%` }} />
              <div className="bg-rose-400 h-full flex-1" />
            </div>
          </div>

          <div className="rounded-xl border border-border/60 bg-card/60 p-3 flex flex-col justify-between">
            <div className="text-[10px] uppercase font-bold text-muted-foreground">Profit Factor</div>
            <div className="text-2xl font-black tabular-nums text-foreground mt-1">
              {st?.profitFactor && st.profitFactor > 0 ? st.profitFactor.toFixed(2) : "—"}
            </div>
            <div className="text-[10px] text-muted-foreground mt-1">
              Tổng thắng: <strong className="text-emerald-400">+${(st?.grossProfit ?? 0).toFixed(0)}</strong> · Lỗ: <strong className="text-rose-400">-${Math.abs(st?.grossLoss ?? 0).toFixed(0)}</strong>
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
              <div className="rounded-lg border border-border/60 bg-muted/30 p-2">
                <div className="text-[10px] text-muted-foreground font-semibold">Lệnh thắng TB</div>
                <div className="font-bold text-emerald-400 tabular-nums">+${(st.avgWin ?? 0).toFixed(2)}</div>
              </div>
              <div className="rounded-lg border border-border/60 bg-muted/30 p-2">
                <div className="text-[10px] text-muted-foreground font-semibold">Lệnh thua TB</div>
                <div className="font-bold text-rose-400 tabular-nums">-${Math.abs(st.avgLoss ?? 0).toFixed(2)}</div>
              </div>
              <div className="rounded-lg border border-border/60 bg-muted/30 p-2">
                <div className="text-[10px] text-muted-foreground font-semibold">Lệnh thắng lớn nhất</div>
                <div className="font-bold text-emerald-400 tabular-nums">
                  +${bestVal.toFixed(2)}
                  {bestSym ? <span className="text-[9px] font-normal text-muted-foreground ml-1">({bestSym})</span> : null}
                </div>
              </div>
              <div className="rounded-lg border border-border/60 bg-muted/30 p-2">
                <div className="text-[10px] text-muted-foreground font-semibold">Lệnh thua lớn nhất</div>
                <div className="font-bold text-rose-400 tabular-nums">
                  -${Math.abs(worstVal).toFixed(2)}
                  {worstSym ? <span className="text-[9px] font-normal text-muted-foreground ml-1">({worstSym})</span> : null}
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
                  <div key={sb.symbol} className="flex items-center justify-between rounded-md border border-border/40 bg-card/40 px-3 py-1.5 text-xs">
                    <div>
                      <span className="font-bold text-foreground">{sb.symbol}</span>
                      <span className="text-[10px] text-muted-foreground ml-1.5">({tradeCount} lệnh · Win {winRatio})</span>
                    </div>
                    <span className={cn("font-bold tabular-nums", isPos ? "text-emerald-400" : "text-rose-400")}>
                      {isPos ? "+" : ""}${pnl.toFixed(2)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </CollapsibleToolWrapper>
  );
});

/**
 * Render 4: Export Trade Journal Card UI (export_trade_journal)
 */
export const ExportTradeJournalRender = memo(function ExportTradeJournalRender({
  result,
  status,
}: {
  result?: unknown;
  status?: { type: string };
}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const isRunning = status?.type === "running" || result == null;
  const title = isVi ? "Nhật ký Giao dịch Chi tiết (Trade Journal)" : "Trade Journal Export";

  if (isRunning) {
    return (
      <CollapsibleToolWrapper title={title} badge={isVi ? "Trade Journal" : "Trade Journal"} status="running">
        <LoadingRow label={isVi ? "Đang truy xuất nhật ký lịch sử giao dịch…" : "Exporting trade journal entries…"} />
      </CollapsibleToolWrapper>
    );
  }

  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return (
      <CollapsibleToolWrapper title={title} badge={isVi ? "Lỗi" : "Error"} status="error">
        <ErrorCard message={(result as { error: string }).error} />
      </CollapsibleToolWrapper>
    );
  }

  const res = result as {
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
  };

  const trades = res.trades || [];
  const totalTrades = res.totalTrades ?? res.tradeCount ?? trades.length;
  const totalPnl = res.totalPnl ?? res.totalNetProfit ?? 0;
  const isProfitable = totalPnl >= 0;

  return (
    <CollapsibleToolWrapper title={title} badge={isVi ? "Nhật ký Giao dịch" : "Trade Journal"} status="complete">
      <div className="space-y-3 p-1">
        {/* Header Summary */}
        <div className="flex items-center justify-between rounded-xl border border-border/60 bg-card/60 p-3">
          <div>
            <div className="text-[10px] text-muted-foreground uppercase font-bold">Tổng kết Nhật ký ({res.period || "Kỳ"})</div>
            <div className="text-sm font-semibold text-foreground mt-0.5">
              Đã ghi nhận <strong className="text-primary">{totalTrades}</strong> giao dịch · Winrate: <strong className="text-emerald-400">{res.winRate ?? 0}%</strong>
            </div>
          </div>
          <div className={cn("text-lg font-black tabular-nums", isProfitable ? "text-emerald-400" : "text-rose-400")}>
            {isProfitable ? "+" : ""}${totalPnl.toFixed(2)}
          </div>
        </div>

        {/* Trade Journal Table */}
        {trades.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-border/60 bg-card/40">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border/60 bg-muted/50 text-[10px] uppercase text-muted-foreground font-semibold">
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
                      <td className="py-2 px-3 font-mono text-[11px] text-muted-foreground">#{t.ticket}</td>
                      <td className="py-2 px-2 font-bold text-foreground">{t.symbol}</td>
                      <td className="py-2 px-2">
                        <span
                          className={cn(
                            "inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase",
                            t.type === "BUY" ? "bg-emerald-500/20 text-emerald-400" : "bg-rose-500/20 text-rose-400",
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
                      <td className={cn("py-2 px-3 text-right font-bold tabular-nums", isPos ? "text-emerald-400" : "text-rose-400")}>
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
    </CollapsibleToolWrapper>
  );
});

/**
 * Render 5: Evaluate Plan Card UI (evaluate_plan)
 */
export const EvaluatePlanRender = memo(function EvaluatePlanRender({
  result,
  status,
}: {
  result?: unknown;
  status?: { type: string };
}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const isRunning = status?.type === "running" || result == null;
  const title = isVi ? "Đánh giá Kế hoạch Giao dịch (Plan Evaluator)" : "Trading Plan Evaluator";

  if (isRunning) {
    return (
      <CollapsibleToolWrapper title={title} badge={isVi ? "Plan Check" : "Plan Check"} status="running">
        <LoadingRow label={isVi ? "Đang tra cứu dữ liệu nến và đánh giá vị thế…" : "Evaluating trading plan on historical bars…"} />
      </CollapsibleToolWrapper>
    );
  }

  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return (
      <CollapsibleToolWrapper title={title} badge={isVi ? "Lỗi" : "Error"} status="error">
        <ErrorCard message={(result as { error: string }).error} />
      </CollapsibleToolWrapper>
    );
  }

  const res = result as {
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
    // Fallback support if score is provided
    score?: number;
    isViable?: boolean;
    evaluation?: {
      trendAlignment?: string;
      riskRewardRatio?: number;
      newsRisk?: string;
      recommendation?: string;
    };
  };

  const pos = res.evaluatedPosition;
  const pa = res.priceAction;
  const posStatus = pos?.status ?? (res.isViable === false ? "SL_HIT" : "OPEN");
  const isTpHit = posStatus === "TP_HIT";
  const isSlHit = posStatus === "SL_HIT";
  const isOpen = posStatus === "OPEN";

  const pipsGained = pos?.pipsGained;
  const pipsFormatted = pipsGained != null ? `${pipsGained >= 0 ? "+" : ""}${pipsGained} pips` : null;

  return (
    <CollapsibleToolWrapper title={title} badge={isVi ? "Đánh giá Plan" : "Plan Evaluation"} status="complete">
      <div className="space-y-3 p-1">
        {/* Main Status Banner */}
        <div
          className={cn(
            "flex items-center justify-between rounded-xl border p-3.5 shadow-2xs backdrop-blur-md transition-colors",
            isTpHit && "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
            isSlHit && "border-rose-500/30 bg-rose-500/10 text-rose-300",
            isOpen && "border-sky-500/30 bg-sky-500/10 text-sky-300",
          )}
        >
          <div className="flex items-center gap-3">
            {isTpHit && <CheckCircle2Icon className="size-6 text-emerald-400 shrink-0" />}
            {isSlHit && <XCircleIcon className="size-6 text-rose-400 shrink-0" />}
            {isOpen && <ClockIcon className="size-6 text-sky-400 shrink-0" />}
            <div>
              <div className="text-sm font-bold uppercase tracking-wider">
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
              <div className="text-xs opacity-85 mt-0.5">
                {res.symbol?.toUpperCase()} {res.timeframe ? `· ${res.timeframe.toUpperCase()}` : ""}{" "}
                {pos?.currentPrice != null ? `· Giá hiện tại: ${pos.currentPrice}` : ""}
                {pos?.hitPrice != null ? ` (Chạm tại: ${pos.hitPrice})` : ""}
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
            <div className="rounded-lg border border-border/60 bg-muted/30 p-2.5">
              <div className="text-[10px] text-muted-foreground uppercase font-semibold">Giá Hiện Tại</div>
              <div className="text-sm font-bold tabular-nums text-foreground mt-0.5">{pos.currentPrice}</div>
            </div>

            <div className="rounded-lg border border-border/60 bg-muted/30 p-2.5">
              <div className="text-[10px] text-muted-foreground uppercase font-semibold">PnL Tạm Tính</div>
              <div
                className={cn(
                  "text-sm font-bold tabular-nums mt-0.5",
                  (pos.pipsGained ?? 0) >= 0 ? "text-emerald-400" : "text-rose-400",
                )}
              >
                {pipsFormatted ?? "—"}
              </div>
            </div>

            <div className="rounded-lg border border-border/60 bg-muted/30 p-2.5">
              <div className="text-[10px] text-muted-foreground uppercase font-semibold">Cực Trị High / Low</div>
              <div className="text-xs font-bold tabular-nums text-foreground mt-0.5">
                <span className="text-emerald-400 font-mono">{pos.highestHigh}</span> /{" "}
                <span className="text-rose-400 font-mono">{pos.lowestLow}</span>
              </div>
            </div>

            <div className="rounded-lg border border-border/60 bg-muted/30 p-2.5">
              <div className="text-[10px] text-muted-foreground uppercase font-semibold">Cách TP / SL</div>
              <div className="text-xs font-medium tabular-nums text-muted-foreground mt-0.5">
                {pos.distanceToTpPips != null ? `${pos.distanceToTpPips}p to TP` : "—"} /{" "}
                {pos.distanceToSlPips != null ? `${pos.distanceToSlPips}p to SL` : "—"}
              </div>
            </div>
          </div>
        )}

        {/* Price Action & Structure */}
        {pa && (
          <div className="rounded-lg border border-border/60 bg-card/40 p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-semibold text-muted-foreground uppercase flex items-center gap-1.5">
                <ActivityIcon className="size-3.5 text-primary" />
                Cấu trúc Price Action ({res.timeframe?.toUpperCase() ?? "M15"})
              </div>
              <Badge variant="outline" className="text-[10px] font-semibold capitalize">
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
                      p.type === "bullish" && "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
                      p.type === "bearish" && "border-rose-500/30 bg-rose-500/10 text-rose-300",
                      p.type === "neutral" && "border-border/60 bg-muted/50 text-muted-foreground",
                    )}
                  >
                    {p.name}
                    <span className="opacity-70 text-[9px]">({p.strength})</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Summary note / Recommendation */}
        {(res.summaryVi || pos?.summaryVi) && (
          <div className="rounded-lg border border-border/60 bg-card/60 p-3 text-xs space-y-1">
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
    </CollapsibleToolWrapper>
  );
});

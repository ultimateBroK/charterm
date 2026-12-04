"use client";

import React, { useMemo } from "react";
import { ActivityIcon, ShieldCheckIcon, TrendingUpIcon, WalletIcon } from "lucide-react";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import { calculateAccountAgeFromTrades, getFirmDisplayName } from "@/lib/mt5/risk-calc";
import type { BehavioralAuditReport } from "@/lib/desk/behavioral-bias-engine";
import { calculateTradingOverview } from "@/lib/mt5/analytics";
import { formatCurrency } from "@/lib/mt5/format";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/components/panelui/button";
import { Kpi } from "@/components/panelui/kpi";
import { Progress } from "@/components/panelui/progress";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { AnimatedHeightSwitch } from "@/components/ui/collapsible-motion";
import { PropBufferCell, derivePropBufferViewModel } from "./prop-buffer-cell";

export interface AccountSpineProps {
  account: Mt5AccountSummary;
  positions: Mt5Position[];
  history: Mt5HistoryTrade[];
  risk: RiskGuardCalculation;
  biasReport: BehavioralAuditReport;
  source: string;
  isLiveConnected: boolean;
  onOpenRules?: () => void;
  collapsed?: boolean;
  className?: string;
}

function buildSparklineGeometry(
  values: number[],
  width = 76,
  height = 24
): { line: string; area: string } {
  if (!values.length) return { line: "", area: "" };
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const pad = 2;
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;

  const coords = values.map((val, idx) => {
    const x = values.length === 1 ? width / 2 : pad + (idx / (values.length - 1)) * innerW;
    const y = pad + (1 - (val - min) / range) * innerH;
    return { x, y };
  });

  const line = coords
    .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ");
  const firstX = coords[0]!.x.toFixed(1);
  const lastX = coords[coords.length - 1]!.x.toFixed(1);
  const bottomY = (height - pad).toFixed(1);
  const area = `${line} L ${lastX} ${bottomY} L ${firstX} ${bottomY} Z`;

  return { line, area };
}

function resolveTopHabitInsight(
  biasReport: BehavioralAuditReport,
  isVi: boolean
): { label: string; isAlert: boolean } {
  const m = biasReport.biasMetrics;
  if (biasReport.summary.totalTrades === 0) {
    return {
      label: isVi ? "Chưa có lệnh lịch sử để đánh giá thói quen" : "No closed trades yet for habit audit",
      isAlert: false,
    };
  }
  const candidates: Array<{ weight: number; label: string }> = [];
  if (m.revenge.incidentCount > 0) {
    candidates.push({
      weight: m.revenge.incidentCount * 3,
      label: isVi
        ? `Revenge: ${m.revenge.incidentCount} lần vào lại sau thua`
        : `Revenge: ${m.revenge.incidentCount} post-loss entries`,
    });
  }
  if (m.fomo.fomoTradeCount > 0) {
    candidates.push({
      weight: m.fomo.fomoTradeCount * 2,
      label: isVi
        ? `FOMO: ${m.fomo.fomoTradeCount} lệnh đuổi giá`
        : `FOMO: ${m.fomo.fomoTradeCount} momentum chases`,
    });
  }
  if (m.anchoring.anchoredTradeCount > 0) {
    candidates.push({
      weight: m.anchoring.anchoredTradeCount * 2,
      label: isVi
        ? `Gồng lỗ: ${m.anchoring.anchoredTradeCount} lệnh dời SL`
        : `Anchoring: ${m.anchoring.anchoredTradeCount} widened stops`,
    });
  }
  if (m.disposition.ratio >= 1.4 && m.disposition.avgLossDurationMin > m.disposition.avgWinDurationMin) {
    candidates.push({
      weight: m.disposition.ratio * 2,
      label: isVi
        ? `Giữ lệnh lỗ lâu gấp ${m.disposition.ratio.toFixed(1)}x lệnh thắng`
        : `Holds losers ${m.disposition.ratio.toFixed(1)}x longer than wins`,
    });
  }

  candidates.sort((a, b) => b.weight - a.weight);
  if (candidates.length > 0) {
    return { label: candidates[0]!.label, isAlert: true };
  }
  return {
    label: isVi ? "Thực thi chuẩn quy tắc, không phát hiện lệch tâm lý" : "Consistent execution with no major bias leaks",
    isAlert: false,
  };
}

/**
 * Unified single-source-of-truth Account Spine shared across all /portfolio surfaces.
 * Displays equity, floating status, prop-firm buffer with absolute floor & reset countdown, and discipline score.
 */
export function AccountSpine({
  account,
  positions,
  history,
  risk,
  biasReport,
  source,
  isLiveConnected,
  onOpenRules,
  collapsed = false,
  className,
}: AccountSpineProps) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const m = t.mt5Monitor;

  const equity = Number(account.equity) || 0;
  const balance = Number(account.balance) || 0;
  const freeMargin = Number(account.freeMargin) || 0;
  const margin = Number(account.margin) || 0;
  const marginLevel = Number(account.marginLevel) || 0;
  const floatingProfit = Number(account.floatingProfit) || 0;
  const isBalanceSameAsEquity = Math.abs(balance - equity) < 0.01;
  const isFreeSameAsEquity = Math.abs(freeMargin - equity) < 0.01;

  const isMock = source === "demo" || (!isLiveConnected && account.login === 88492015);
  const accountAge = useMemo(() => calculateAccountAgeFromTrades(history, positions), [history, positions]);

  const overview = useMemo(
    () => calculateTradingOverview(history, positions, account, 3, isMock),
    [history, positions, account, isMock]
  );

  const sparkline = useMemo(() => {
    const pts = overview.sparklineData.map((p) => p.value);
    return buildSparklineGeometry(pts.length > 1 ? pts : [0, 0]);
  }, [overview.sparklineData]);

  const propBufferVm = useMemo(() => derivePropBufferViewModel(risk), [risk]);

  // Today realized vs total realized (prefer closed today; fallback to total only if today is 0)
  const todayClosedPnl = risk.daily.closedPnlToday ?? 0;
  const totalRealized =
    account.totalRealizedProfit ??
    (account.initialBalance ? balance - account.initialBalance : 0);
  const displayRealized = Math.abs(todayClosedPnl) > 0.005 ? todayClosedPnl : totalRealized;
  const isTodayRealized = Math.abs(todayClosedPnl) > 0.005;

  const hasPositions = positions.length > 0;
  const isProfitable = floatingProfit >= 0;
  const pnlPercent = balance > 0 ? (floatingProfit / balance) * 100 : 0;
  const openLotsTotal = useMemo(
    () => positions.reduce((sum, p) => sum + (Number(p.volume) || 0), 0),
    [positions]
  );

  const equityRatioPct =
    balance > 0 ? Math.min(100, Math.max(0, (equity / balance) * 100)) : 100;
  const equityProgressColor =
    equity >= balance * 0.995
      ? "success"
      : equity >= balance * 0.95
        ? "warning"
        : "destructive";

  const totalClosedCount = overview.winsCount + overview.lossesCount + overview.beCount;
  const winSegmentPct = totalClosedCount > 0 ? (overview.winsCount / totalClosedCount) * 100 : 0;
  const lossSegmentPct = totalClosedCount > 0 ? (overview.lossesCount / totalClosedCount) * 100 : 0;
  const floatingProgressValue =
    hasPositions && Math.abs(floatingProfit) >= 0.01
      ? Math.min(100, Math.max(6, Math.abs(pnlPercent) * 20))
      : 0;
  const floatingProgressColor =
    !hasPositions || Math.abs(floatingProfit) < 0.01
      ? "muted"
      : isProfitable
        ? "success"
        : "destructive";

  const totalBiasTrades = biasReport.summary.totalTrades;
  const disciplineScore = biasReport.biasMetrics.overallDisciplineScore;
  const disciplineRate = biasReport.summary.disciplineRate;
  const violationRate = Math.max(0, 100 - disciplineRate);
  const violationCount = biasReport.summary.violationCount;
  const shadowDelta = biasReport.summary.deltaTotalPnl;
  const topHabit = useMemo(() => resolveTopHabitInsight(biasReport, isVi), [biasReport, isVi]);

  const disciplineTone =
    totalBiasTrades === 0
      ? "neutral"
      : disciplineScore >= 80
        ? "good"
        : disciplineScore >= 60
          ? "flat"
          : "bad";

  const netFees = (overview.costsAndFees.totalCommissions || 0) + (overview.costsAndFees.totalSwap || 0);
  const avgDailyPnl = overview.pnlStats.avgDailyPnL || 0;
  const avgTradePnl = overview.pnlStats.avgTradePnL || 0;
  const bestSessionName = overview.radars.session.bestSession || overview.radars.session.best;
  const bestSessionPct = overview.radars.session.bestPercent;
  const bestPairName = overview.radars.pairs.bestPair || overview.radars.pairs.best;
  const bestPairPct = overview.radars.pairs.bestPercent;
  const avgWinDur = overview.longShortStats.win.avgWinDuration;
  const avgLossDur = overview.longShortStats.loss.avgLossDuration;
  const hasDurations = avgWinDur !== "—" || avgLossDur !== "—";

  const fmtUsd = (v: number, showSign = false) =>
    formatCurrency(v, { showSign, currencySymbol: "$" });

  const flatLabel = isVi ? "phẳng" : "flat";
  const floatingMobileText = hasPositions
    ? fmtUsd(floatingProfit, true)
    : flatLabel;

  const shell = "h-full rounded-xl p-2 sm:px-2.5 sm:py-1.5 gap-1 shadow-none min-w-0";
  const valueSize = "text-kpi-sub sm:text-kpi-hero font-mono font-bold leading-none";
  const footerPad = "pt-1 text-micro";
  const bottomCluster = "mt-auto flex flex-col gap-1";

  const renderCompactBar = () => {
    const bufferColorClass =
      propBufferVm.tone === "danger"
        ? "text-bear"
        : propBufferVm.tone === "warn"
          ? "text-warn"
          : "text-bull";
    const bufferTag =
      propBufferVm.bindingSource === "daily"
        ? propBufferVm.isSoftPauseBinding
          ? isVi
            ? "tạm dừng ngày"
            : "daily pause"
          : isVi
            ? "còn lại hôm nay"
            : "daily left"
        : isVi
          ? "còn lại tối đa"
          : "max left";

    return (
      <div className="rounded-xl border border-border bg-card px-2.5 py-1.5 grid grid-cols-2 md:grid-cols-4 items-center gap-x-3 gap-y-1 text-caption tabular-nums min-w-0">
          {/* 1. Balance & Equity */}
          <div className="flex items-center justify-between gap-2 min-w-0 md:border-r md:border-border/70 md:pr-3">
            <div className="flex items-center gap-1.5 min-w-0">
              <WalletIcon className="size-3.5 text-muted-foreground shrink-0" />
              <span className="font-mono font-bold text-foreground truncate">
                <RollingNumber
                  value={equity}
                  format={{ style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                  duration={420}
                />
              </span>
              {!isBalanceSameAsEquity && (
                <span className="hidden xl:inline text-micro text-muted-foreground truncate">
                  ({isVi ? "Số dư" : "Bal"} {fmtUsd(balance)})
                </span>
              )}
            </div>
            {!isLiveConnected ? (
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded text-micro font-sans font-semibold uppercase border shrink-0",
                  source === "disconnected"
                    ? "bg-bear/10 text-bear border-bear/30"
                    : "bg-muted text-muted-foreground border-border/50"
                )}
              >
                {source === "disconnected" ? "OFFLINE" : "DEMO"}
              </span>
            ) : overview.tradingActivity.totalTrades > 0 ? (
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded text-micro font-mono font-semibold shrink-0",
                  overview.netPnLChangePercent >= 0 ? "bg-bull/15 text-bull" : "bg-bear/15 text-bear"
                )}
              >
                {overview.netPnLChangePercent >= 0 ? "+" : ""}
                {overview.netPnLChangePercent.toFixed(1)}%
              </span>
            ) : null}
          </div>

          {/* 2. Floating P/L or Edge & Session */}
          <div className="flex items-center justify-between gap-2 min-w-0 md:border-r md:border-border/70 md:pr-3">
            {hasPositions ? (
              <>
                <span className={cn("font-mono font-bold truncate", isProfitable ? "text-bull" : "text-bear")}>
                  {fmtUsd(floatingProfit, true)}
                </span>
                <span className="text-micro text-muted-foreground shrink-0 truncate">
                  {positions.length} {isVi ? "vị thế mở" : "open"} · {openLotsTotal.toFixed(2)}L
                </span>
              </>
            ) : (
              <>
                <span className={cn("font-mono font-bold truncate", avgTradePnl >= 0 ? "text-bull" : "text-bear")}>
                  {totalClosedCount > 0 ? `${fmtUsd(avgTradePnl, true)}/t` : isVi ? "Chưa mở lệnh" : "Flat"}
                </span>
                <span className="text-micro text-muted-foreground shrink-0 truncate">
                  {bestSessionName && bestSessionName !== "—" && bestSessionName !== "None"
                    ? `${bestSessionName}${typeof bestSessionPct === "number" ? ` ${bestSessionPct >= 0 ? "+" : ""}${bestSessionPct.toFixed(1)}%` : ""}`
                    : flatLabel}
                </span>
              </>
            )}
          </div>

          {/* 3. Prop Buffer */}
          <div className="flex items-center justify-between gap-2 min-w-0 md:border-r md:border-border/70 md:pr-3">
            <div className="flex items-center gap-1.5 min-w-0">
              <ShieldCheckIcon className={cn("size-3.5 shrink-0", bufferColorClass)} />
              <span className={cn("font-mono font-bold truncate", bufferColorClass)}>
                {fmtUsd(propBufferVm.bindingMetric.bufferRemaining)}
              </span>
              <span className="hidden sm:inline text-micro text-muted-foreground truncate">
                {bufferTag} · {Math.max(0, propBufferVm.bindingMetric.remainingInR).toFixed(1)}R
              </span>
            </div>
            {onOpenRules && (
              <Button
                variant="ghost"
                size="xs"
                onClick={onOpenRules}
                className="h-5 px-1.5 text-micro text-muted-foreground hover:not-disabled:text-primary shrink-0"
              >
                {isVi ? "Luật quỹ" : "Rules"}
              </Button>
            )}
          </div>

          {/* 4. Discipline & Habits */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <ActivityIcon className="size-3.5 text-muted-foreground shrink-0" />
              <span className="font-mono font-bold text-foreground">
                {totalBiasTrades > 0 ? `${disciplineScore}/100` : "—"}
              </span>
              <span className="hidden xl:inline text-micro text-muted-foreground truncate">
                {bestPairName && bestPairName !== "—" && bestPairName !== "None"
                  ? bestPairName
                  : `${violationCount}/${totalBiasTrades}`}
              </span>
            </div>
            {totalBiasTrades > 0 && Math.abs(shadowDelta) >= 1 && (
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 text-micro font-mono font-semibold shrink-0",
                  shadowDelta > 0 ? "bg-warn/15 text-warn" : "bg-bull/15 text-bull"
                )}
              >
                {isVi ? "Lệch" : "Shadow"} {fmtUsd(shadowDelta, true)}
              </span>
            )}
          </div>
      </div>
    );
  };

  const renderExpandedGrid = () => (
    <>
      {/* 4-card Kpi grid matching AccountSummaryCards style (folds to 2 cells on mobile < 768px) */}
      <div className="grid grid-cols-2 items-stretch gap-2 md:grid-cols-4">
        {/* Card 1: Balance & Equity + Return % + Area Sparkline + Avg Day / Fees */}
        <Kpi surface className={shell}>
          <Kpi.Header className="gap-1.5">
            <Kpi.Icon tone="neutral" className="rounded-md size-5">
              <WalletIcon />
            </Kpi.Icon>
            <Kpi.Title className="text-micro font-semibold uppercase tracking-wider">
              <span className="sm:hidden">{isVi ? "Số dư" : "Balance"}</span>
              <span className="hidden sm:inline">{m.balanceEquity}</span>
            </Kpi.Title>
            <Kpi.Actions className="gap-1">
              {!isLiveConnected ? (
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded text-micro font-sans font-semibold uppercase border",
                    source === "disconnected"
                      ? "bg-bear/10 text-bear border-bear/30"
                      : "bg-muted text-muted-foreground border-border/50"
                  )}
                >
                  {source === "disconnected" ? "OFFLINE" : "DEMO"}
                </span>
              ) : overview.tradingActivity.totalTrades > 0 ? (
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded text-micro font-mono font-semibold tabular-nums",
                    overview.netPnLChangePercent >= 0 ? "bg-bull/15 text-bull" : "bg-bear/15 text-bear"
                  )}
                >
                  {overview.netPnLChangePercent >= 0 ? "+" : ""}
                  {overview.netPnLChangePercent.toFixed(1)}%
                </span>
              ) : (
                <span className="hidden sm:inline-block rounded bg-secondary px-1.5 py-0.5 font-sans text-micro font-medium text-muted-foreground">
                  {getFirmDisplayName(risk.brandTheme, isVi ? "vi" : "en")}
                </span>
              )}
            </Kpi.Actions>
          </Kpi.Header>

          <Kpi.Content className="flex-1 items-end justify-between gap-2 min-w-0">
            <div className="flex flex-col gap-0.5 min-w-0">
              <Kpi.Value className={valueSize}>
                <RollingNumber
                  value={equity}
                  format={{ style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                  duration={420}
                />
              </Kpi.Value>
              <span className="hidden md:block text-micro leading-tight text-muted-foreground truncate">
                {isBalanceSameAsEquity ? (
                  isVi ? "Số dư khớp Equity" : "Balance matches Equity"
                ) : (
                  <span className="inline-flex items-baseline gap-1">
                    <span>{isVi ? "Số dư" : "Balance"}</span>
                    <strong className="font-mono font-semibold text-foreground">
                      <RollingNumber
                        value={balance}
                        format={{ style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                        duration={420}
                      />
                    </strong>
                  </span>
                )}
                {accountAge.accountAgeDays > 0
                  ? ` · ${accountAge.accountAgeDays} ${isVi ? "ngày" : "days"}`
                  : ""}
              </span>
            </div>

            {sparkline.line && (
              <svg
                className="w-16 h-5 shrink-0 text-bull hidden sm:block"
                viewBox="0 0 76 24"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="spineEqGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d={sparkline.area} fill="url(#spineEqGrad)" />
                <path
                  d={sparkline.line}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </Kpi.Content>

          <div className={bottomCluster}>
            <Kpi.Footer className={cn("hidden md:flex flex-wrap justify-between gap-x-2 border-t border-border", footerPad)}>
              {margin > 0 ? (
                <span>
                  {isVi ? "Ký quỹ khả dụng:" : "Free margin:"}{" "}
                  <strong className="font-mono text-foreground">{fmtUsd(freeMargin)}</strong>
                </span>
              ) : overview.tradingActivity.tradingDays > 0 ? (
                <span>
                  {isVi ? "TB ngày:" : "Daily avg:"}{" "}
                  <strong className={cn("font-mono", avgDailyPnl >= 0 ? "text-bull" : "text-bear")}>
                    {fmtUsd(avgDailyPnl, true)}
                  </strong>
                </span>
              ) : (
                <span className="font-mono text-muted-foreground">
                  {account.login ? `#${account.login}` : "MT5"}
                </span>
              )}

              {Math.abs(netFees) > 0.05 ? (
                <span className="text-muted-foreground shrink-0">
                  {isVi ? "Phí:" : "Fees:"}{" "}
                  <strong className="font-mono font-medium text-foreground/85">{fmtUsd(netFees)}</strong>
                </span>
              ) : (
                <span className="text-muted-foreground shrink-0">
                  {account.broker?.split(" ")[0] || "MT5"} {account.login ? `#${account.login}` : ""}
                </span>
              )}
            </Kpi.Footer>
            <Progress
              value={equityRatioPct}
              size="xs"
              color={equityProgressColor}
              aria-label={m.balanceEquity}
            />
          </div>
        </Kpi>

        {/* Card 2: Open Risk & Session Pulse (switches cleanly between Live Floating vs Flat Expectancy + Best Session) */}
        <Kpi surface className={cn(shell, "hidden md:flex")}>
          <Kpi.Header className="gap-1.5">
            <Kpi.Icon
              tone={!hasPositions ? (avgTradePnl >= 0 ? "good" : "bad") : isProfitable ? "good" : "bad"}
              className="rounded-md size-5"
            >
              <TrendingUpIcon className={cn(((hasPositions && !isProfitable) || (!hasPositions && avgTradePnl < 0)) && "rotate-180")} />
            </Kpi.Icon>
            <Kpi.Title className="text-micro font-semibold uppercase tracking-wider">
              {hasPositions
                ? isVi
                  ? "Vị thế đang mở"
                  : "Open Floating P/L"
                : isVi
                  ? "Kỳ vọng & Phiên"
                  : "Edge & Session"}
            </Kpi.Title>
            <Kpi.Actions>
              {hasPositions ? (
                <Kpi.Trend value={pnlPercent} variant="badge" />
              ) : (
                <span className="rounded px-1.5 py-0.5 text-micro font-sans font-medium bg-muted text-muted-foreground">
                  {isVi ? `Không mở lệnh (${flatLabel})` : `No open (${flatLabel})`}
                </span>
              )}
            </Kpi.Actions>
          </Kpi.Header>

          <Kpi.Content className="flex-1 items-end justify-between gap-2 min-w-0">
            <div className="flex flex-col gap-0.5 min-w-0">
              {hasPositions ? (
                <>
                  <Kpi.Value className={cn(valueSize, isProfitable ? "text-bull" : "text-bear")}>
                    <RollingNumber
                      value={floatingProfit}
                      format={{
                        style: "currency",
                        currency: "USD",
                        signDisplay: "exceptZero",
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      }}
                      duration={350}
                    />
                  </Kpi.Value>
                  <span className="text-micro leading-tight text-muted-foreground truncate">
                    {positions.length} {isVi ? "vị thế mở" : "open"} · {openLotsTotal.toFixed(2)} lots
                  </span>
                </>
              ) : totalClosedCount > 0 ? (
                <>
                  <div className="flex items-baseline gap-1.5 min-w-0">
                    <Kpi.Value className={cn(valueSize, avgTradePnl >= 0 ? "text-bull" : "text-bear")}>
                      <RollingNumber
                        value={avgTradePnl}
                        format={{
                          style: "currency",
                          currency: "USD",
                          signDisplay: "exceptZero",
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        }}
                        duration={350}
                      />
                    </Kpi.Value>
                    <span className="text-micro text-muted-foreground shrink-0">
                      {isVi ? "/ lệnh" : "/ trade"}
                    </span>
                  </div>
                  <span className="text-micro leading-tight text-muted-foreground truncate">
                    {bestSessionName && bestSessionName !== "—" && bestSessionName !== "None" ? (
                      <>
                        {isVi ? "Phiên tốt nhất:" : "Best session:"}{" "}
                        <strong className="text-foreground font-medium">{bestSessionName}</strong>
                        {typeof bestSessionPct === "number" ? (
                          <span className={cn("font-mono ml-1", bestSessionPct >= 0 ? "text-bull" : "text-bear")}>
                            ({bestSessionPct >= 0 ? "+" : ""}
                            {bestSessionPct.toFixed(1)}%)
                          </span>
                        ) : null}
                      </>
                    ) : (
                      <span>{isVi ? "Chưa có lệnh đóng phiên" : "No closed session data"}</span>
                    )}
                  </span>
                </>
              ) : (
                <span className="font-mono text-base font-medium tracking-tight leading-none text-muted-foreground/85">
                  {isVi ? "Chưa có dữ liệu giao dịch" : "No closed trades yet"}
                </span>
              )}
            </div>

            {margin > 0 && marginLevel > 0 && (
              <span className="hidden xl:inline text-micro font-mono text-muted-foreground tabular-nums">
                {isVi ? "Mức" : "Level"} {marginLevel.toFixed(0)}%
              </span>
            )}
          </Kpi.Content>

          <div className={bottomCluster}>
            <Kpi.Footer className={cn("justify-between gap-2 border-t border-border", footerPad)}>
              <span className="truncate">
                {isTodayRealized
                  ? isVi
                    ? "Đã chốt hôm nay:"
                    : "Realized today:"
                  : isVi
                    ? "Tổng đã chốt:"
                    : "Total realized:"}{" "}
                <strong className={cn("font-mono", displayRealized > 0 ? "text-bull" : displayRealized < 0 ? "text-bear" : "text-muted-foreground")}>
                  <RollingNumber
                    value={displayRealized}
                    format={{
                      style: "currency",
                      currency: "USD",
                      signDisplay: "exceptZero",
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }}
                    duration={380}
                  />
                </strong>
              </span>
              {overview.streaksAndPatterns.maxWinStreak > 0 ? (
                <span className="text-muted-foreground shrink-0">
                  {isVi ? "Chuỗi thắng:" : "Max streak:"}{" "}
                  <strong className="font-mono text-foreground">{overview.streaksAndPatterns.maxWinStreak}</strong>
                </span>
              ) : null}
            </Kpi.Footer>
            {hasPositions ? (
              <Progress
                value={floatingProgressValue}
                size="xs"
                color={floatingProgressColor}
                aria-label={m.floatingPnl}
              />
            ) : (
              <Progress
                size="xs"
                aria-label={isVi ? "Tỷ lệ thắng thua" : "Win loss ratio"}
                segments={[
                  { value: winSegmentPct, color: "success", label: isVi ? "Thắng" : "Wins" },
                  { value: lossSegmentPct, color: "destructive", label: isVi ? "Thua" : "Losses" },
                ]}
              />
            )}
          </div>
        </Kpi>

        {/* Card 3: Prop Fund Buffer */}
        <PropBufferCell risk={risk} isVi={isVi} onOpenRules={onOpenRules} />

        {/* Card 4: Discipline & Behavioral Edge Insights */}
        <Kpi surface className={cn(shell, "hidden md:flex")}>
          <Kpi.Header className="gap-1.5">
            <Kpi.Icon
              tone={disciplineTone}
              className={cn(
                "rounded-md size-5",
                totalBiasTrades > 0 && disciplineScore >= 60 && disciplineScore < 80 && "bg-warn/15 text-warn"
              )}
            >
              <ActivityIcon />
            </Kpi.Icon>
            <Kpi.Title className="text-micro font-semibold uppercase tracking-wider">
              {isVi ? "Kỷ luật & Hành vi" : "Discipline & Habits"}
            </Kpi.Title>
            <Kpi.Actions>
              {totalBiasTrades > 0 && Math.abs(shadowDelta) >= 1 ? (
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 text-micro font-sans font-semibold tabular-nums",
                    shadowDelta > 0 ? "bg-warn/15 text-warn" : "bg-bull/15 text-bull"
                  )}
                  title={
                    isVi
                      ? "Chênh lệch lợi nhuận nếu giữ đúng kỷ luật (Shadow Audit)"
                      : "Shadow Audit P&L difference vs actual"
                  }
                >
                  {isVi ? "Lệch" : "Shadow"}{" "}
                  <span className="font-mono">{fmtUsd(shadowDelta, true)}</span>
                </span>
              ) : totalBiasTrades > 0 ? (
                <span className="rounded px-1.5 py-0.5 text-micro font-sans font-semibold bg-bull/15 text-bull">
                  <span className="font-mono">{Math.round(disciplineRate)}%</span> {isVi ? "chuẩn" : "clean"}
                </span>
              ) : null}
            </Kpi.Actions>
          </Kpi.Header>

          <Kpi.Content className="flex-1 items-end justify-between gap-2 min-w-0">
            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex items-baseline gap-1 min-w-0">
                <Kpi.Value className={valueSize}>
                  {totalBiasTrades > 0 ? (
                    <RollingNumber value={disciplineScore} format={{ maximumFractionDigits: 0 }} duration={350} />
                  ) : (
                    "—"
                  )}
                </Kpi.Value>
                {totalBiasTrades > 0 && (
                  <span className="text-micro font-mono text-muted-foreground">/100</span>
                )}
                {hasDurations && (
                  <span className="hidden xl:inline text-micro text-muted-foreground ml-1.5 truncate">
                    {isVi ? `Thắng ${avgWinDur} · Lỗ ${avgLossDur}` : `Win ${avgWinDur} · Loss ${avgLossDur}`}
                  </span>
                )}
              </div>
              <span
                className={cn(
                  "text-micro leading-tight truncate",
                  topHabit.isAlert ? "text-warn font-medium" : "text-muted-foreground"
                )}
                title={topHabit.label}
              >
                {topHabit.label}
              </span>
            </div>
          </Kpi.Content>

          <div className={bottomCluster}>
            <Kpi.Footer className={cn("justify-between gap-2 border-t border-border", footerPad)}>
              {totalBiasTrades > 0 ? (
                <span className="truncate">
                  {violationCount}/{totalBiasTrades} {isVi ? "vi phạm" : "violations"}
                </span>
              ) : (
                <span className="truncate">
                  {isVi ? "chưa đủ dữ liệu (0 lệnh)" : "insufficient data (0 trades)"}
                </span>
              )}
              {bestPairName && bestPairName !== "—" && bestPairName !== "None" ? (
                <span className="text-muted-foreground shrink-0">
                  {isVi ? "Cặp tốt:" : "Top pair:"}{" "}
                  <strong className="font-mono text-foreground">{bestPairName}</strong>
                  {typeof bestPairPct === "number" ? (
                    <span className={cn("font-mono ml-1", bestPairPct >= 0 ? "text-bull" : "text-bear")}>
                      {bestPairPct >= 0 ? "+" : ""}
                      {bestPairPct.toFixed(1)}%
                    </span>
                  ) : null}
                </span>
              ) : (
                <span className="text-muted-foreground shrink-0">
                  {isVi ? `Đòn bẩy 1:${account.leverage || 100}` : `Leverage 1:${account.leverage || 100}`}
                </span>
              )}
            </Kpi.Footer>
            <Progress
              size="xs"
              aria-label={isVi ? "Kỷ luật" : "Discipline"}
              segments={
                totalBiasTrades > 0
                  ? [
                      { value: disciplineRate, color: "success", label: isVi ? "Chuẩn" : "Clean" },
                      { value: violationRate, color: "warning", label: isVi ? "Vi phạm" : "Violated" },
                    ]
                  : [{ value: 0, color: "muted" }]
              }
            />
          </div>
        </Kpi>
      </div>

      {/* Mobile folded sub-line (< 768px) */}
      <div className="md:hidden mt-1.5 px-1 text-caption font-sans text-muted-foreground truncate tabular-nums">
        {hasPositions ? floatingMobileText : isVi ? "Chưa mở lệnh" : "No open trades"} · {positions.length}{" "}
        {isVi ? "vị thế" : "open"} · {isVi ? "Kỷ luật" : "Discipline"}{" "}
        {totalBiasTrades > 0 ? `${disciplineScore}/100` : "—"}
        {propBufferVm.secondaryMetric
          ? ` · ${propBufferVm.secondarySource === "max" ? (isVi ? "Còn tối đa" : "Max left") : isVi ? "Còn hôm nay" : "Daily left"} ${fmtUsd(propBufferVm.secondaryMetric.bufferRemaining)}`
          : ""}
      </div>
    </>
  );

  return (
    <section
      aria-label={isVi ? "Tổng quan tài khoản" : "Account Spine"}
      className={cn("w-full min-w-0", className)}
    >
      <AnimatedHeightSwitch switchKey={collapsed ? "compact" : "expanded"}>
        {collapsed ? renderCompactBar() : renderExpandedGrid()}
      </AnimatedHeightSwitch>
    </section>
  );
}

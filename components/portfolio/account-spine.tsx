"use client";

import { Micro } from "@/components/panelui/micro";
import React, { useMemo } from "react";
import { ActivityIcon, ShieldCheckIcon, WalletIcon } from "lucide-react";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import { calculateAccountAgeFromTrades, getFirmDisplayName } from "@/lib/mt5/risk-calc";
import type { BehavioralAuditReport } from "@/lib/desk/behavioral-bias-engine";
import { calculateTradingOverview } from "@/lib/mt5/analytics";
import { formatCurrency } from "@/lib/mt5/format";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { Kpi } from "@/components/panelui/kpi";
import { LineChart } from "@/components/panelui/line-chart";
import { Progress } from "@/components/panelui/progress";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { StatBandCard } from "@/components/panelui/stat-band-card";
import { AnimatedHeightSwitch } from "@/components/panelui/collapsible-motion";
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

export function resolveTopHabitInsight(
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
    label: isVi ? "Chưa ghi nhận vi phạm" : "No violations flagged",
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
  const openPositionsCount = positions.length;
  const accountBaseLogin = account.login;
  const accountBaseName = account.name;
  const accountBaseInitial = account.initialBalance;
  const accountBaseBalance = account.balance;
  const accountAge = useMemo(() => calculateAccountAgeFromTrades(history, positions), [history, openPositionsCount]); // eslint-disable-line react-hooks/exhaustive-deps

  // Recompute closed-trade overview only when closed history, position count, or base capital change.
  // avoids full recalculation on every 0.5s floating equity/price tick.
  const overview = useMemo(
    () =>
      calculateTradingOverview(
        history,
        positions,
        {
          ...account,
          login: accountBaseLogin,
          name: accountBaseName,
          initialBalance: accountBaseInitial,
          balance: accountBaseBalance,
        },
        3,
        isMock,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [history, openPositionsCount, accountBaseLogin, accountBaseName, accountBaseInitial, accountBaseBalance, isMock],
  );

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
  const netChange = Number(overview.netPnLChangePercent.toFixed(1));
  const netChangeBadge = (
    <Micro.Delta
      value={netChange}
      decimals={1}
      className={cn(
        "shrink-0 rounded px-1.5 py-0.5 font-mono text-micro font-semibold",
        netChange > 0 && "bg-bull/15 text-bull",
        netChange < 0 && "bg-bear/15 text-bear",
      )}
    />
  );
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
  const equityChartSeries = useMemo(() => {
    if (overview.sparklineData.length > 1) {
      return overview.sparklineData.map((pt, idx) => ({
        label: pt.date || `T${idx + 1}`,
        value: pt.value,
      }));
    }
    return [
      { label: "Start", value: balance },
      { label: "Now", value: equity },
    ];
  }, [overview.sparklineData, balance, equity]);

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
  const bestPairName = overview.radars.pairs.bestPair || overview.radars.pairs.best;
  const bestPairPct = overview.radars.pairs.bestPercent;
  const avgWinDur = overview.longShortStats.win.avgWinDuration;
  const avgLossDur = overview.longShortStats.loss.avgLossDuration;
  const hasDurations = avgWinDur !== "—" || avgLossDur !== "—";

  const fmtUsd = (v: number, showSign = false) =>
    formatCurrency(v, { showSign, currencySymbol: "$" });

  const floatingMobileText = hasPositions ? fmtUsd(floatingProfit, true) : "";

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

    const remainingRText = `${Math.max(0, propBufferVm.bindingMetric.remainingInR).toFixed(1)}R`;
    const cellClass =
      "flex flex-wrap items-center justify-between gap-x-2 gap-y-1 min-w-0 px-2 py-2 sm:px-3";

    return (
      <Card className="grid grid-cols-2 lg:grid-cols-4 text-micro sm:text-caption tabular-nums min-w-0 overflow-hidden">
          {/* 1. Balance & Equity */}
          <div
            className={cn(
              cellClass,
              "border-r border-b border-border/50 dark:border-white/[0.07] lg:border-b-0"
            )}
          >
            <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 min-w-0">
              <WalletIcon aria-label={isVi ? "Vốn" : "Equity"} className="size-3.5 text-muted-foreground shrink-0" />
              <span className="font-mono font-semibold text-foreground whitespace-nowrap">
                <RollingNumber
                  value={equity}
                  format={{ style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                  duration={420}
                />
              </span>
              {!isBalanceSameAsEquity && (
                <span className="hidden xl:inline text-micro text-muted-foreground">
                  ({isVi ? "Số dư" : "Balance"} {fmtUsd(balance)})
                </span>
              )}
            </div>
            {source === "gate-demo" ? (
              <span className="px-1 sm:px-1.5 py-0.5 rounded text-micro leading-none font-sans font-semibold uppercase border shrink-0 bg-warn/15 text-warn border-warn/35">
                {isLiveConnected ? "DEMO" : "OFFLINE"}
              </span>
            ) : !isLiveConnected ? (
              <span
                className={cn(
                  "px-1 sm:px-1.5 py-0.5 rounded text-micro sm:text-micro leading-none font-sans font-semibold uppercase border shrink-0",
                  source === "disconnected"
                    ? "bg-bear/10 text-bear border-bear/30"
                    : "bg-muted text-muted-foreground border-border/50"
                )}
              >
                {source === "disconnected" ? "OFFLINE" : "DEMO"}
              </span>
            ) : overview.tradingActivity.totalTrades > 0 ? netChangeBadge : null}
          </div>

          {/* 2. Floating P/L or Realized P&L */}
          <div
            className={cn(
              cellClass,
              "border-b border-border/50 dark:border-white/[0.07] lg:border-b-0 lg:border-r"
            )}
          >
            {hasPositions ? (
              <>
                <span className={cn("font-mono font-semibold", isProfitable ? "text-bull" : "text-bear")}>
                  {fmtUsd(floatingProfit, true)}
                </span>
                <span className="inline-flex items-center gap-1.5 text-micro leading-none text-muted-foreground shrink-0 whitespace-nowrap">
                  <span>{positions.length} {isVi ? "mở" : "open"}</span>
                  <span className="hidden sm:inline">{openLotsTotal.toFixed(2)} {isVi ? "lô" : "lots"}</span>
                </span>
              </>
            ) : (
              <>
                <span className={cn("font-mono font-semibold", displayRealized >= 0 ? "text-bull" : "text-bear")}>
                  {totalClosedCount > 0 ? fmtUsd(displayRealized, true) : isVi ? "Đứng ngoài" : "Flat"}
                </span>
                <span className="text-micro leading-none text-muted-foreground shrink-0 whitespace-nowrap">
                  {totalClosedCount > 0
                    ? isVi
                      ? `${overview.winsCount} thắng ${overview.lossesCount} thua`
                      : `${overview.winsCount} wins ${overview.lossesCount} losses`
                    : isVi
                      ? "0 lệnh"
                      : "0 trades"}
                </span>
              </>
            )}
          </div>

          {/* 3. Prop Buffer */}
          <div
            className={cn(
              cellClass,
              "border-r border-border/50 dark:border-white/[0.07]"
            )}
            title={`${bufferTag}, ${remainingRText}`}
          >
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <ShieldCheckIcon className={cn("size-3.5 shrink-0", bufferColorClass)} />
              <span className={cn("font-mono font-semibold", bufferColorClass)}>
                {fmtUsd(propBufferVm.bindingMetric.bufferRemaining)}
              </span>
              <span className="hidden xl:inline text-micro leading-none text-muted-foreground">
                {bufferTag}, {remainingRText}
              </span>
            </div>
            {onOpenRules ? (
              <Button
                variant="ghost"
                size="xs"
                onClick={onOpenRules}
                className="h-7 sm:h-6 px-2 text-micro leading-none text-muted-foreground hover:not-disabled:text-primary border border-border/50 dark:border-white/[0.08] bg-slate-900/[0.03] dark:bg-white/[0.03] hover:not-disabled:bg-slate-900/[0.06] dark:hover:not-disabled:bg-white/[0.07] shrink-0 whitespace-nowrap"
              >
                {isVi ? "Luật quỹ" : "Rules"}
              </Button>
            ) : (
              <span className="sm:hidden text-micro leading-none font-mono text-muted-foreground shrink-0">
                {remainingRText}
              </span>
            )}
          </div>

          {/* 4. Discipline & Habits */}
          <div className={cellClass}>
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <ActivityIcon aria-label={isVi ? "Kỷ luật" : "Discipline"} className="size-3.5 text-muted-foreground shrink-0" />
              <span className="font-mono font-bold text-foreground whitespace-nowrap">
                {totalBiasTrades > 0 ? `${disciplineScore}/100` : "—"}
              </span>
              <span className="hidden xl:inline text-micro leading-none text-muted-foreground">
                {bestPairName && bestPairName !== "—" && bestPairName !== "None"
                  ? bestPairName
                  : `${violationCount}/${totalBiasTrades}`}
              </span>
            </div>
            {totalBiasTrades > 0 && Math.abs(shadowDelta) >= 1 && (
              <span
                title={`${isVi ? "Lệch tâm lý (Shadow)" : "Shadow bias delta"}: ${fmtUsd(shadowDelta, true)}`}
                className={cn(
                  "rounded px-1.5 py-0.5 text-micro leading-none font-mono font-semibold shrink-0 whitespace-nowrap",
                  shadowDelta > 0 ? "bg-warn/15 text-warn" : "bg-bull/15 text-bull"
                )}
              >
                <span className="hidden sm:inline font-sans">{isVi ? "Lệch" : "Shadow"} </span>
                {fmtUsd(shadowDelta, true)}
              </span>
            )}
          </div>
      </Card>
    );
  };

  const renderExpandedGrid = () => {
    const balanceAction = source === "gate-demo" ? (
      <span className="px-1.5 py-0.5 rounded text-micro font-sans font-semibold uppercase border bg-warn/15 text-warn border-warn/35">
        {isLiveConnected ? "DEMO" : "OFFLINE"}
      </span>
    ) : !isLiveConnected ? (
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
    ) : overview.tradingActivity.totalTrades > 0 ? netChangeBadge : (
      <span className="rounded bg-secondary px-1.5 py-0.5 font-sans text-micro font-medium text-muted-foreground">
        {getFirmDisplayName(risk.brandTheme, isVi ? "vi" : "en")}
      </span>
    );

    const balanceFooterLeft =
      margin > 0 && !isFreeSameAsEquity ? (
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
        <span className="font-mono">{account.login ? `#${account.login}` : "MT5"}</span>
      );

    const balanceFooterRight =
      Math.abs(netFees) > 0.05 ? (
        <span>
          {isVi ? "Phí:" : "Fees:"}{" "}
          <strong className="font-mono text-foreground/85">{fmtUsd(netFees)}</strong>
        </span>
      ) : (
        <span>
          {account.broker?.split(" ")[0] || "MT5"} {account.login ? `#${account.login}` : ""}
        </span>
      );

    const realizedFooter = hasPositions ? (
      <>
        <span className="truncate">
          {isTodayRealized
            ? isVi
              ? "Đã chốt hôm nay:"
              : "Realized today:"
            : isVi
              ? "Tổng đã chốt:"
              : "Total realized:"}{" "}
          <strong
            className={cn(
              "font-mono",
              displayRealized > 0 ? "text-bull" : displayRealized < 0 ? "text-bear" : "text-muted-foreground"
            )}
          >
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
        {margin > 0 && marginLevel > 0 ? (
          <span className="font-mono shrink-0">
            {isVi ? "Mức" : "Lvl"} {marginLevel.toFixed(0)}%
          </span>
        ) : overview.streaksAndPatterns.maxWinStreak > 0 ? (
          <span className="shrink-0">
            {isVi ? "Chuỗi thắng:" : "Max streak:"}{" "}
            <strong className="font-mono text-foreground">{overview.streaksAndPatterns.maxWinStreak}</strong>
          </span>
        ) : null}
      </>
    ) : (
      <>
        <span className="truncate">
          {isTodayRealized ? (
            <>
              {isVi ? "Tổng đã chốt:" : "Total:"}{" "}
              <strong className={cn("font-mono", totalRealized >= 0 ? "text-bull" : "text-bear")}>
                {fmtUsd(totalRealized, true)}
              </strong>
            </>
          ) : (
            <>
              {isVi ? "Hôm nay:" : "Today:"}{" "}
              <strong className="font-mono text-foreground">{fmtUsd(todayClosedPnl)}</strong>
            </>
          )}
        </span>
        {overview.streaksAndPatterns.maxWinStreak > 0 ? (
          <span className="shrink-0">
            {isVi ? "Chuỗi thắng:" : "Max streak:"}{" "}
            <strong className="font-mono text-foreground">{overview.streaksAndPatterns.maxWinStreak}</strong>
          </span>
        ) : null}
      </>
    );

    const disciplineBadge =
      totalBiasTrades > 0
        ? `${violationCount}/${totalBiasTrades} ${isVi ? "vi phạm" : "violations"}`
        : isVi
          ? "0 lệnh"
          : "0 trades";

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 items-stretch gap-2">
        {/* Card 1: Balance & Equity */}
        <StatBandCard
          compact
          title={m.balanceEquity}
          action={balanceAction}
          footer={
            <>
              {balanceFooterLeft}
              {balanceFooterRight}
            </>
          }
        >
          <Kpi className="flex-1 justify-between gap-1.5">
            <Kpi.Content layout="inline" className="items-end gap-2">
              <Kpi.Stat className="gap-0.5 min-w-0">
                <Kpi.Title className="text-xs font-normal truncate">
                  {isBalanceSameAsEquity ? (
                    isVi ? "Số dư khớp Equity" : "Balance matches Equity"
                  ) : (
                    <span className="inline-flex items-baseline gap-1">
                      <span>{isVi ? "Số dư" : "Balance"}</span>
                      <strong className="font-mono font-semibold text-foreground">
                        {fmtUsd(balance)}
                      </strong>
                    </span>
                  )}
                  {accountAge.accountAgeDays > 0
                    ? `, ${accountAge.accountAgeDays}${isVi ? " ngày" : "d"}`
                    : ""}
                </Kpi.Title>
                <Kpi.Value className="text-xl sm:text-2xl font-mono font-semibold leading-none tracking-tight">
                  <RollingNumber
                    value={equity}
                    format={{ style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                    duration={420}
                  />
                </Kpi.Value>
              </Kpi.Stat>
              <LineChart
                data={equityChartSeries}
                xDataKey="label"
                compact
                height={32}
                curve="monotone"
                className="w-20 sm:w-22 shrink-0"
                label={m.balanceEquity}
              >
                <LineChart.Area dataKey="value" color={equityProgressColor} opacity={0.22} />
                <LineChart.Line dataKey="value" color={equityProgressColor} strokeWidth={1.75} />
                <LineChart.Tooltip
                  showLabel={false}
                  formatValue={(v) => fmtUsd(v)}
                />
              </LineChart>
            </Kpi.Content>
            <Progress
              value={equityRatioPct}
              size="xs"
              color={equityProgressColor}
              aria-label={m.balanceEquity}
            />
          </Kpi>
        </StatBandCard>

        {/* Card 2: Open Floating P/L or Realized P&L */}
        <StatBandCard
          compact
          title={
            hasPositions
              ? isVi
                ? "Vị thế đang mở"
                : "Open Floating Profit"
              : isTodayRealized
                ? isVi
                  ? "Lãi chốt hôm nay"
                  : "Today Realized"
                : isVi
                  ? "Lãi đã chốt"
                  : "Realized Profit"
          }
          action={
            hasPositions ? (
              <Kpi.Trend value={pnlPercent} variant="badge" />
            ) : (
              <span className="rounded bg-muted px-1.5 py-0.5 text-micro font-sans font-medium text-muted-foreground">
                {isVi ? "Đứng ngoài" : "Flat"}
              </span>
            )
          }
          label={
            hasPositions
              ? `${positions.length} ${isVi ? "vị thế mở" : "open"}, ${openLotsTotal.toFixed(2)} lots`
              : totalClosedCount > 0
                ? isVi
                  ? `${totalClosedCount} lệnh đóng (${overview.winsCount} thắng ${overview.lossesCount} thua)`
                  : `${totalClosedCount} closed (${overview.winsCount} wins ${overview.lossesCount} losses)`
                : isVi
                  ? "Chưa mở lệnh"
                  : "No open positions"
          }
          value={
            hasPositions ? (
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
            ) : totalClosedCount > 0 ? (
              <RollingNumber
                value={displayRealized}
                format={{
                  style: "currency",
                  currency: "USD",
                  signDisplay: "exceptZero",
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                }}
                duration={350}
              />
            ) : (
              "—"
            )
          }
          valueClassName={
            hasPositions
              ? isProfitable
                ? "text-bull"
                : "text-bear"
              : totalClosedCount > 0
                ? displayRealized >= 0
                  ? "text-bull"
                  : "text-bear"
                : "text-muted-foreground"
          }
          footer={realizedFooter}
        >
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
              segments={
                totalClosedCount > 0
                  ? [
                      { value: winSegmentPct, color: "success", label: isVi ? "Thắng" : "Wins" },
                      { value: lossSegmentPct, color: "destructive", label: isVi ? "Thua" : "Losses" },
                    ]
                  : [{ value: 0, color: "muted" }]
              }
            />
          )}
        </StatBandCard>

        {/* Card 3: Prop Fund Buffer */}
        <PropBufferCell risk={risk} isVi={isVi} onOpenRules={onOpenRules} />

        {/* Card 4: Discipline & Behavioral Edge Analysis */}
        <StatBandCard
          compact
          title={isVi ? "Kỷ luật & Hành vi" : "Discipline & Habits"}
          action={
            totalBiasTrades > 0 && Math.abs(shadowDelta) >= 1 ? (
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 text-micro font-sans font-semibold tabular-nums",
                  shadowDelta > 0 ? "bg-warn/15 text-warn" : "bg-bull/15 text-bull"
                )}
              >
                {isVi ? "Lệch" : "Shadow"} <span className="font-mono">{fmtUsd(shadowDelta, true)}</span>
              </span>
            ) : totalBiasTrades > 0 ? (
              <span className="rounded px-1.5 py-0.5 text-micro font-sans font-semibold bg-bull/15 text-bull">
                <span className="font-mono">{Math.round(disciplineRate)}%</span> {isVi ? "chuẩn" : "clean"}
              </span>
            ) : (
              `Lev 1:${account.leverage || 100}`
            )
          }
          label={topHabit.label}
          value={
            totalBiasTrades > 0 ? (
              <RollingNumber value={disciplineScore} format={{ maximumFractionDigits: 0 }} duration={350} />
            ) : (
              "—"
            )
          }
          unit={totalBiasTrades > 0 ? "/100" : undefined}
          badge={disciplineBadge}
          footer={
            <>
              <span className="truncate">
                {hasDurations
                  ? isVi
                    ? `Thắng ${avgWinDur}, Lỗ ${avgLossDur}`
                    : `Win ${avgWinDur}, Loss ${avgLossDur}`
                  : isVi
                    ? `Đòn bẩy 1:${account.leverage || 100}`
                    : `Leverage 1:${account.leverage || 100}`}
              </span>
              {bestPairName && bestPairName !== "—" && bestPairName !== "None" ? (
                <span className="shrink-0 font-mono text-foreground">
                  {bestPairName}
                  {typeof bestPairPct === "number" ? (
                    <span className={cn("ml-1", bestPairPct >= 0 ? "text-bull" : "text-bear")}>
                      {bestPairPct >= 0 ? "+" : ""}
                      {bestPairPct.toFixed(1)}%
                    </span>
                  ) : null}
                </span>
              ) : null}
            </>
          }
        >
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
        </StatBandCard>
      </div>
    );
  };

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

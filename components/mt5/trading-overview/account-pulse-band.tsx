"use client";

import React, { useMemo } from "react";
import { AlertTriangleIcon } from "lucide-react";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import { calculateAccountAgeFromTrades } from "@/lib/mt5/risk-calc";
import type { TradingOverviewData } from "@/lib/mt5/analytics-types";
import { derivePropBufferViewModel } from "@/components/portfolio/prop-buffer-cell";
import { formatCurrency } from "@/lib/mt5/format";
import { isProprAccount, summarizeVenueVolume } from "@/lib/propr/volume-unit";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Frame } from "@/components/panelui/frame";
import { Kpi } from "@/components/panelui/kpi";
import { Micro } from "@/components/panelui/micro";
import { Progress } from "@/components/panelui/progress";
import { RollingNumber } from "@/components/panelui/rolling-number";

export interface AccountPulseBandProps {
  account: Mt5AccountSummary;
  positions: Mt5Position[];
  history: Mt5HistoryTrade[];
  risk: RiskGuardCalculation;
  overview: TradingOverviewData;
  source: string;
  isLiveConnected: boolean;
  isVi: boolean;
  onOpenRules?: () => void;
  className?: string;
}

const USD_CURRENCY = {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
} as const;

const USD_SIGNED = {
  ...USD_CURRENCY,
  signDisplay: "exceptZero",
} as const;

export function AccountPulseBand({
  account,
  positions,
  history,
  risk,
  overview,
  source,
  isLiveConnected,
  isVi,
  onOpenRules,
  className,
}: AccountPulseBandProps) {
  const equity = Number(account.equity) || 0;
  const balance = Number(account.balance) || 0;
  const margin = Number(account.margin) || 0;
  const marginLevel = Number(account.marginLevel) || 0;
  const floatingProfit = Number(account.floatingProfit) || 0;
  const isBalanceSameAsEquity = Math.abs(balance - equity) < 0.01;

  const accountAge = useMemo(
    () => calculateAccountAgeFromTrades(history, positions),
    [history, positions],
  );

  const hasPositions = positions.length > 0;
  const openLotsTotal = useMemo(
    () => positions.reduce((sum, p) => sum + (Number(p.volume) || 0), 0),
    [positions],
  );

  const totalTrades =
    overview.tradingActivity?.totalTrades ??
    overview.winsCount + overview.lossesCount + overview.beCount;
  const wins = overview.winsCount ?? 0;
  const losses = overview.lossesCount ?? 0;
  const bes = overview.beCount ?? 0;
  const totalClosedCount = wins + losses + bes;

  const todayClosedPnl = risk.daily.closedPnlToday ?? 0;
  const totalRealized =
    account.totalRealizedProfit ??
    (account.initialBalance ? balance - account.initialBalance : 0);
  const displayRealized =
    Math.abs(todayClosedPnl) > 0.005 ? todayClosedPnl : totalRealized;
  const isTodayRealized = Math.abs(todayClosedPnl) > 0.005;

  const netFees =
    (overview.costsAndFees?.totalCommissions || 0) +
    (overview.costsAndFees?.totalSwap || 0);

  const vm = useMemo(() => derivePropBufferViewModel(risk), [risk]);
  const remainingR = Math.max(0, vm.bindingMetric.remainingInR);
  const propBadgeVariant =
    vm.tone === "danger"
      ? "destructive"
      : vm.tone === "warn"
        ? "warning"
        : "secondary";
  const propBindingLabel =
    vm.bindingSource === "daily"
      ? vm.isSoftPauseBinding
        ? isVi
          ? "Tạm dừng ngày"
          : "Daily pause"
        : isVi
          ? "Còn lại hôm nay"
          : "Daily left"
      : isVi
        ? "Còn lại tối đa"
        : "Max DD left";

  const profitFactor = overview.profitFactor ?? 0;
  const pfVariant =
    totalTrades === 0
      ? "secondary"
      : profitFactor >= 1.5
        ? "success"
        : profitFactor >= 1.0
          ? "info"
          : "destructive";
  const expectancyUsd =
    overview.pnlStats?.avgTradePnL ??
    (totalTrades > 0 ? overview.netPnL / totalTrades : 0);
  const winRate = overview.winRatePercent ?? 0;
  const quant = overview.quantMetrics;
  const maxDdUsd = quant?.maxDrawdownUsd ?? 0;
  const maxDdPct = quant?.maxDrawdownPct ?? 0;
  const hasDrawdown = maxDdUsd < -0.01;
  const outcomeTotal = Math.max(1, wins + losses + bes);

  const fmtUsd = (v: number, showSign = false) =>
    formatCurrency(v, { showSign, currencySymbol: "$" });

  const propProgressTone =
    vm.tone === "danger"
      ? "destructive"
      : vm.tone === "warn"
        ? "warning"
        : "success";
  const propProgressPct = vm.hasTarget ? vm.targetProgressPct : vm.bindingMetric.bufferPercent;
  const propProgressLabel = vm.hasTarget
    ? isVi
      ? `Mục tiêu ${fmtUsd(vm.targetEquityFloor)}`
      : `Target ${fmtUsd(vm.targetEquityFloor)}`
    : "Funded";

  const propProgressNode = (
    <div className="w-full space-y-1">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-micro font-mono tabular-nums text-muted-foreground">
        <span className="whitespace-normal">{propProgressLabel}</span>
        <span className="shrink-0 font-medium text-foreground">
          {Math.round(Math.min(100, Math.max(0, propProgressPct)))}%
        </span>
      </div>
      <Micro.Progress
        value={propProgressPct}
        max={100}
        ticks={20}
        tone={propProgressTone}
        aria-label={isVi ? "Tiến độ quỹ Prop" : "Prop target progress"}
      />
    </div>
  );

  return (
    <Frame variant="band" className={cn("min-w-0", className)}>
      <Frame.Panel className="p-0 overflow-hidden">
        <Kpi.Group
          orientation="horizontal"
          className={cn(
            "grid grid-cols-2 lg:grid-cols-4 gap-0",
            "lg:divide-x divide-border/60 dark:divide-white/[0.07]",
            "[&>*:nth-child(odd)]:border-r [&>*:nth-child(n+3)]:border-t",
            "lg:[&>*:nth-child(odd)]:border-r-0 lg:[&>*:nth-child(n+3)]:border-t-0",
            "*:px-2.5 *:py-2 sm:*:px-3.5 sm:*:py-3 *:first:ps-2.5 sm:*:first:ps-3.5 *:last:pe-2.5 sm:*:last:pe-3.5",
          )}
        >
          {/* Cell 1: Equity */}
          <Kpi className="justify-between gap-2">
            <Kpi.Header className="flex-wrap gap-x-1.5 gap-y-1  [&>[data-kpi-title]]:flex-auto sm:[&>[data-kpi-title]]:flex-1">
              <Kpi.Title className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                {isVi ? "Vốn (Equity)" : "Equity"}
              </Kpi.Title>
              <Kpi.Actions className="ms-0 sm:ms-auto">
                {source === "gate-demo" ? (
                  <Badge
                    variant={isLiveConnected ? "warning" : "destructive"}
                    size="sm"
                    className="font-mono"
                  >
                    {isLiveConnected ? "DEMO" : "OFFLINE"}
                  </Badge>
                ) : !isLiveConnected ? (
                  <Badge
                    variant={source === "disconnected" ? "destructive" : "secondary"}
                    size="sm"
                    className="font-mono"
                  >
                    {source === "disconnected" ? "OFFLINE" : "DEMO"}
                  </Badge>
                ) : totalTrades > 0 ? (
                  <Kpi.Trend value={overview.netPnLChangePercent} variant="badge" />
                ) : null}
              </Kpi.Actions>
            </Kpi.Header>

            <Kpi.Content>
              <Kpi.Value className="text-[15px] sm:text-xl xl:text-2xl font-mono font-semibold leading-none tracking-tight whitespace-nowrap">
                <RollingNumber value={equity} format={USD_CURRENCY} duration={420} />
              </Kpi.Value>
            </Kpi.Content>

            <Kpi.Footer className="flex-wrap justify-between text-micro pt-1.5 border-t border-border/50 dark:border-white/[0.07] tabular-nums gap-1.5">
              <span className="whitespace-normal">
                {isBalanceSameAsEquity
                  ? isVi
                    ? "Khớp số dư"
                    : "Balance matches"
                  : `${isVi ? "Số dư" : "Bal"} ${fmtUsd(balance)}`}
                {accountAge.accountAgeDays > 0
                  ? `, ${accountAge.accountAgeDays}${isVi ? "n" : "d"}`
                  : ""}
              </span>
              {margin > 0 && marginLevel > 0 ? (
                <span className="hidden sm:inline font-mono shrink-0">
                  {isVi ? "Mức ký quỹ" : "Margin Level"}{" "}
                  {marginLevel.toLocaleString("en-US", { maximumFractionDigits: 0 })}%
                </span>
              ) : Math.abs(netFees) > 0.05 ? (
                <span className="hidden sm:inline font-mono shrink-0">
                  {isVi ? "Phí" : "Fees"} {fmtUsd(netFees)}
                </span>
              ) : null}
            </Kpi.Footer>
          </Kpi>

          {/* Cell 2: Open Floating P/L or Realized P&L */}
          <Kpi className="justify-between gap-2">
            <Kpi.Header className="flex-wrap gap-x-1.5 gap-y-1  [&>[data-kpi-title]]:flex-auto sm:[&>[data-kpi-title]]:flex-1">
              <Kpi.Title className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                {hasPositions
                  ? isVi
                    ? "Vị thế đang mở"
                    : "Open P&L"
                  : isTodayRealized
                    ? isVi
                      ? "Lãi chốt hôm nay"
                      : "Today Realized"
                    : isVi
                      ? "Lãi đã chốt"
                      : "Realized P&L"}
              </Kpi.Title>
              <Kpi.Actions className="ms-0 sm:ms-auto">
                {hasPositions ? (
                  <Badge variant="success" dot size="sm" className="font-mono whitespace-nowrap">
                    {positions.length} {isVi ? "mở" : "open"},{" "}
                    {summarizeVenueVolume(positions, isProprAccount(account, source), "L").formatted}
                  </Badge>
                ) : (
                  <span className="text-caption text-muted-foreground">
                    {isVi ? "Đứng ngoài" : "Flat"}
                  </span>
                )}
              </Kpi.Actions>
            </Kpi.Header>

            <Kpi.Content>
              <Kpi.Value
                className={cn(
                  "text-[15px] sm:text-xl xl:text-2xl font-mono font-semibold leading-none tracking-tight whitespace-nowrap",
                  hasPositions
                    ? floatingProfit >= 0
                      ? "text-bull"
                      : "text-bear"
                    : totalClosedCount > 0
                      ? displayRealized >= 0
                        ? "text-bull"
                        : "text-bear"
                      : "text-muted-foreground",
                )}
              >
                {hasPositions ? (
                  <RollingNumber value={floatingProfit} format={USD_SIGNED} duration={350} />
                ) : totalClosedCount > 0 ? (
                  <RollingNumber value={displayRealized} format={USD_SIGNED} duration={350} />
                ) : (
                  "—"
                )}
              </Kpi.Value>
            </Kpi.Content>

            <Kpi.Footer className="flex-wrap justify-between text-micro pt-1.5 border-t border-border/50 dark:border-white/[0.07] tabular-nums gap-x-2 gap-y-1">
              {hasPositions ? (
                <>
                  <span className="whitespace-normal">
                    {isTodayRealized
                      ? isVi
                        ? "Chốt hôm nay"
                        : "Today"
                      : isVi
                        ? "Tổng đã chốt"
                        : "Realized"}
                    :{" "}
                    <strong className="font-mono text-foreground">
                      {fmtUsd(displayRealized, true)}
                    </strong>
                  </span>
                  <span className="hidden sm:inline font-mono shrink-0">
                    {totalClosedCount} {isVi ? "đã đóng" : "closed"}
                  </span>
                </>
              ) : (
                <>
                  <span className="whitespace-normal">
                    {isTodayRealized ? (
                      <>
                        {isVi ? "Tổng" : "Total"}:{" "}
                        <strong className="font-mono text-foreground">
                          {fmtUsd(totalRealized, true)}
                        </strong>
                      </>
                    ) : (
                      <>
                        {isVi ? "Hôm nay" : "Today"}:{" "}
                        <strong className="font-mono text-foreground">
                          {fmtUsd(todayClosedPnl)}
                        </strong>
                      </>
                    )}
                  </span>
                  <span className="hidden sm:inline font-mono shrink-0">
                    {totalClosedCount} {isVi ? "lệnh đóng" : "closed"}
                  </span>
                </>
              )}
            </Kpi.Footer>
          </Kpi>

          {/* Cell 3: Prop Runway */}
          <Kpi className="justify-between gap-2">
            <Kpi.Header className="flex-wrap gap-x-1.5 gap-y-1  [&>[data-kpi-title]]:flex-auto sm:[&>[data-kpi-title]]:flex-1">
              <Kpi.Title className="text-xs font-medium text-muted-foreground inline-flex items-center gap-1 whitespace-nowrap">
                {(vm.tone === "danger" || vm.tone === "warn") && (
                  <AlertTriangleIcon
                    className={cn(
                      "size-3 shrink-0",
                      vm.tone === "danger" ? "text-bear" : "text-warn",
                    )}
                  />
                )}
                <span>{isVi ? "Hạn mức Quỹ" : "Prop Runway"}</span>
              </Kpi.Title>
              <Kpi.Actions className="ms-0 sm:ms-auto">
                <Badge variant={propBadgeVariant} size="sm" className="font-mono">
                  {remainingR.toFixed(1)}R
                </Badge>
              </Kpi.Actions>
            </Kpi.Header>

            <div className="space-y-1.5">
              <Kpi.Content className="items-baseline justify-between gap-2">
                <Kpi.Value
                  className={cn(
                    "text-[15px] sm:text-xl xl:text-2xl font-mono font-semibold leading-none tracking-tight whitespace-nowrap",
                    vm.tone === "danger"
                      ? "text-bear"
                      : vm.tone === "warn"
                        ? "text-warn"
                        : "text-foreground",
                  )}
                >
                  <RollingNumber
                    value={vm.bindingMetric.bufferRemaining}
                    format={USD_CURRENCY}
                    duration={420}
                  />
                </Kpi.Value>
                <span className="hidden sm:inline text-micro text-muted-foreground whitespace-normal">
                  {propBindingLabel}
                </span>
              </Kpi.Content>

              {onOpenRules ? (
                <Button
                  type="button"
                  variant="ghost"
                  fullWidth
                  onClick={onOpenRules}
                  className="h-auto p-0 text-left font-normal rounded-sm hover:not-disabled:bg-muted/30"
                  title={isVi ? "Xem chi tiết luật quỹ" : "View prop firm rules"}
                >
                  {propProgressNode}
                </Button>
              ) : (
                propProgressNode
              )}
            </div>

            <Kpi.Footer className="flex-wrap justify-between text-micro pt-1.5 border-t border-border/50 dark:border-white/[0.07] tabular-nums gap-x-2 gap-y-1">
              <span className="whitespace-normal font-mono">
                {isVi ? "Sàn" : "Floor"} {fmtUsd(vm.bindingMetric.breachThresholdLevel)}
              </span>
              <span className="hidden sm:inline font-mono shrink-0">
                Reset {risk.resetInfo.countdownFormatted}
              </span>
            </Kpi.Footer>
          </Kpi>

          {/* Cell 4: System Edge */}
          <Kpi className="justify-between gap-2">
            <Kpi.Header className="flex-wrap gap-x-1.5 gap-y-1  [&>[data-kpi-title]]:flex-auto sm:[&>[data-kpi-title]]:flex-1">
              <Kpi.Title className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                {isVi ? "Lợi thế Hệ thống" : "System Edge"}
              </Kpi.Title>
              <Kpi.Actions className="ms-0 sm:ms-auto">
                <Badge variant={pfVariant} size="sm" className="font-mono">
                  PF {profitFactor.toFixed(2)}
                </Badge>
              </Kpi.Actions>
            </Kpi.Header>

            <div className="space-y-1.5">
              <Kpi.Content className="items-baseline gap-1">
                <Kpi.Value
                  className={cn(
                    "text-[15px] sm:text-xl xl:text-2xl font-mono font-semibold leading-none tracking-tight whitespace-nowrap",
                    expectancyUsd > 0
                      ? "text-bull"
                      : expectancyUsd < 0
                        ? "text-bear"
                        : "text-foreground",
                  )}
                >
                  <RollingNumber value={expectancyUsd} format={USD_SIGNED} duration={350} />
                </Kpi.Value>
                <span className="text-micro font-mono text-muted-foreground shrink-0">
                  {isVi ? "/lệnh" : "/trade"}
                </span>
              </Kpi.Content>

              <Progress
                size="xs"
                aria-label={isVi ? "Tỷ lệ thắng thua" : "Win loss ratio"}
                segments={
                  totalClosedCount > 0
                    ? [
                        {
                          value: (wins / outcomeTotal) * 100,
                          color: "success",
                          label: isVi ? "Thắng" : "Wins",
                        },
                        {
                          value: (bes / outcomeTotal) * 100,
                          color: "muted",
                          label: "BE",
                        },
                        {
                          value: (losses / outcomeTotal) * 100,
                          color: "destructive",
                          label: isVi ? "Thua" : "Losses",
                        },
                      ]
                    : [{ value: 0, color: "muted" }]
                }
              />
            </div>

            <Kpi.Footer className="flex-wrap justify-between text-micro pt-1.5 border-t border-border/50 dark:border-white/[0.07] tabular-nums gap-x-2 gap-y-1">
              <span className="font-mono whitespace-normal">
                {winRate.toFixed(1)}% WR ({wins}W/{losses}L)
              </span>
              <span className={cn("hidden sm:inline font-mono shrink-0", hasDrawdown && "text-bear")}>
                DD {hasDrawdown ? `-${Math.abs(maxDdPct).toFixed(1)}%` : "0.0%"}
              </span>
            </Kpi.Footer>
          </Kpi>
        </Kpi.Group>
      </Frame.Panel>
    </Frame>
  );
}

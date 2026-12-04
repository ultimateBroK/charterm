"use client";

import React from "react";
import { AlertTriangleIcon, ClockIcon, InfoIcon, ShieldCheckIcon } from "lucide-react";
import { getPresetDisplayName, type RiskGuardCalculation, type RiskMetricDetail, type RiskStatusLevel } from "@/lib/mt5/risk-calc";
import { formatCurrency } from "@/lib/mt5/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/panelui/button";
import { Kpi } from "@/components/panelui/kpi";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export type PropBufferBindingSource = "daily" | "max";

export interface PropBufferViewModel {
  hasDailyLimit: boolean;
  bindingSource: PropBufferBindingSource;
  bindingMetric: RiskMetricDetail;
  secondaryMetric: RiskMetricDetail | null;
  secondarySource: PropBufferBindingSource | null;
  isSoftPauseBinding: boolean;
  hasTarget: boolean;
  targetProgressPct: number;
  targetEquityFloor: number;
  runwayPositionPct: number;
  baselineMarkerPct: number | null;
  tone: "safe" | "warn" | "danger";
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

function resolveTone(
  status: RiskStatusLevel,
  isSoftPauseBinding: boolean,
  overallStatus: RiskStatusLevel
): "safe" | "warn" | "danger" {
  if (status === "breached" || status === "danger") {
    if (isSoftPauseBinding && overallStatus !== "breached" && overallStatus !== "danger") {
      return "warn";
    }
    return isSoftPauseBinding ? "warn" : "danger";
  }
  if (status === "warning") return "warn";
  return "safe";
}

/**
 * Computes the binding-constraint & unified equity runway view model from RiskGuardCalculation.
 * Always surfaces the tightest active loss limit as the primary actionable buffer.
 */
export function derivePropBufferViewModel(risk: RiskGuardCalculation): PropBufferViewModel {
  const hasDailyLimit = (risk.daily.limitAmount ?? 0) > 0 && (risk.daily.limitPercent ?? 0) > 0;
  const bindingSource: PropBufferBindingSource =
    hasDailyLimit && risk.daily.bufferRemaining <= risk.maxDrawdown.bufferRemaining
      ? "daily"
      : "max";

  const bindingMetric = bindingSource === "daily" ? risk.daily : risk.maxDrawdown;
  const secondarySource: PropBufferBindingSource | null =
    bindingSource === "daily" ? "max" : hasDailyLimit ? "daily" : null;
  const secondaryMetric =
    secondarySource === "max"
      ? risk.maxDrawdown
      : secondarySource === "daily"
        ? risk.daily
        : null;

  const isSoftPauseBinding = bindingSource === "daily" && Boolean(risk.daily.isSoftPause);

  const hasTarget = (risk.profitTarget.targetAmount ?? 0) > 0;
  const targetProgressPct = clampPct(risk.profitTarget.progressPercent ?? 0);
  const targetEquityFloor = risk.accountStartingCapital + (risk.profitTarget.targetAmount ?? 0);

  let runwayPositionPct: number;
  let baselineMarkerPct: number | null = null;

  if (hasTarget) {
    const floor = bindingMetric.breachThresholdLevel;
    const span = Math.max(1, targetEquityFloor - floor);
    runwayPositionPct = clampPct(((risk.currentEquity - floor) / span) * 100);
    const rawBaseline = ((risk.accountStartingCapital - floor) / span) * 100;
    if (
      rawBaseline > 6 &&
      rawBaseline < 94 &&
      Math.abs(rawBaseline - runwayPositionPct) > 4
    ) {
      baselineMarkerPct = rawBaseline;
    }
  } else {
    runwayPositionPct = clampPct(bindingMetric.bufferPercent ?? 100);
  }

  const tone = resolveTone(bindingMetric.status, isSoftPauseBinding, risk.overallStatus);

  return {
    hasDailyLimit,
    bindingSource,
    bindingMetric,
    secondaryMetric,
    secondarySource,
    isSoftPauseBinding,
    hasTarget,
    targetProgressPct,
    targetEquityFloor,
    runwayPositionPct,
    baselineMarkerPct,
    tone,
  };
}

function formatDrawdownLabel(risk: RiskGuardCalculation, isVi: boolean): string {
  const ddType = risk.config.drawdownType || risk.selectedModel?.drawdownType || "static";
  switch (ddType) {
    case "trailing_eod":
      return "Trailing EOD";
    case "trailing_equity":
      return "Trailing Equity";
    case "trailing_closed_balance":
      return isVi ? "Trailing Balance" : "Trailing Closed";
    case "daily_pause":
      return "Daily Pause";
    default:
      return "Static";
  }
}

export interface PropBufferCellProps {
  risk: RiskGuardCalculation;
  isVi: boolean;
  onOpenRules?: () => void;
}

export function PropBufferCell({ risk, isVi, onOpenRules }: PropBufferCellProps) {
  const vm = derivePropBufferViewModel(risk);
  const fmtUsd = (v: number, showSign = false) =>
    formatCurrency(v, { showSign, currencySymbol: "$" });

  const bindingTag =
    vm.bindingSource === "daily"
      ? vm.isSoftPauseBinding
        ? isVi
          ? "tạm dừng ngày"
          : "daily pause"
        : isVi
          ? "còn lại hôm nay"
          : "daily limit left"
      : isVi
        ? "còn lại tối đa"
        : "max drawdown left";

  const heroColorClass =
    vm.tone === "danger"
      ? "text-bear"
      : vm.tone === "warn"
        ? "text-warn"
        : "text-foreground";

  const runwayFillClass =
    vm.tone === "danger"
      ? "bg-bear"
      : vm.tone === "warn"
        ? "bg-warn"
        : "bg-bull/85";

  const markerRingClass =
    vm.tone === "danger"
      ? "bg-bear ring-card"
      : vm.tone === "warn"
        ? "bg-warn ring-card"
        : "bg-foreground ring-card";

  const remainingR = Math.max(0, vm.bindingMetric.remainingInR);
  const remainingRText = `${remainingR.toFixed(1)}R`;
  const ddTypeLabel = formatDrawdownLabel(risk, isVi);
  const resetText = risk.resetInfo.countdownFormatted;
  const resetParts = resetText.match(/(\d+)h\s*(\d+)m/i);
  const resetHours = resetParts ? Number(resetParts[1]) : null;
  const resetMins = resetParts ? Number(resetParts[2]) : null;

  const ariaSummary = isVi
    ? `Buffer khả dụng ${fmtUsd(vm.bindingMetric.bufferRemaining)} (${bindingTag}, ${remainingRText}), sàn ${fmtUsd(vm.bindingMetric.breachThresholdLevel)}; ${vm.secondaryMetric ? `${vm.secondarySource === "daily" ? "Daily" : "Max"} ${fmtUsd(vm.secondaryMetric.bufferRemaining)}; ` : ""}${vm.hasTarget ? `Target ${vm.targetProgressPct.toFixed(0)}% mục tiêu ${fmtUsd(vm.targetEquityFloor)}` : "Funded"}; reset ${resetText}`
    : `Effective buffer ${fmtUsd(vm.bindingMetric.bufferRemaining)} (${bindingTag}, ${remainingRText}), floor ${fmtUsd(vm.bindingMetric.breachThresholdLevel)}; ${vm.secondaryMetric ? `${vm.secondarySource === "daily" ? "Daily" : "Max"} ${fmtUsd(vm.secondaryMetric.bufferRemaining)}; ` : ""}${vm.hasTarget ? `Target ${vm.targetProgressPct.toFixed(0)}% goal ${fmtUsd(vm.targetEquityFloor)}` : "Funded"}; reset ${resetText}`;

  const iconTone = vm.tone === "danger" ? "bad" : vm.tone === "warn" ? "flat" : "good";

  return (
    <Kpi surface className="h-full rounded-xl p-2 sm:px-2.5 sm:py-1.5 gap-1 shadow-none min-w-0">
      {/* Row 1: Kpi Header matching AccountSummaryCards */}
      <Kpi.Header className="gap-1.5">
        <Kpi.Icon
          tone={iconTone}
          className={cn(
            "rounded-md size-5",
            vm.tone === "warn" && "bg-warn/15 text-warn"
          )}
        >
          {vm.tone === "danger" || vm.tone === "warn" ? <AlertTriangleIcon /> : <ShieldCheckIcon />}
        </Kpi.Icon>
        <Kpi.Title className="text-micro font-semibold uppercase tracking-wider">
          <span className="sm:hidden">{isVi ? "Quỹ" : "Buffer"}</span>
          <span className="hidden sm:inline">{isVi ? "Quỹ Prop" : "Prop Buffer"}</span>
        </Kpi.Title>
        <Kpi.Actions className="gap-1.5">
          {vm.isSoftPauseBinding && (
            <span className="hidden lg:inline px-1.5 py-0.5 rounded text-micro font-sans font-semibold uppercase bg-warn/15 text-warn border border-warn/30 leading-none shrink-0">
              Soft Pause
            </span>
          )}
          <span
            className="inline-flex items-center gap-1 text-micro font-mono text-muted-foreground tabular-nums whitespace-nowrap"
            title={
              isVi
                ? `Reset ngày lúc ${risk.resetInfo.resetTimeFormatted}`
                : `Daily reset at ${risk.resetInfo.resetTimeFormatted}`
            }
          >
            <ClockIcon className="size-3 shrink-0 opacity-75" />
            {resetHours !== null && resetMins !== null ? (
              <span className="inline-flex items-baseline">
                <span className="sr-only">{resetText}</span>
                <span aria-hidden="true" className="inline-flex items-baseline gap-0.5">
                  <span className="hidden 2xl:inline font-sans text-micro text-muted-foreground/90 mr-0.5">
                    {isVi ? "Reset sau" : "Reset in"}
                  </span>
                  <RollingNumber value={resetHours} format={{ useGrouping: false, maximumFractionDigits: 0 }} duration={320} />
                  <span>{isVi ? "g " : "h "}</span>
                  <RollingNumber value={resetMins} format={{ useGrouping: false, maximumFractionDigits: 0 }} duration={320} />
                  <span>{isVi ? "p" : "m"}</span>
                </span>
              </span>
            ) : (
              <span>{resetText}</span>
            )}
          </span>
          {onOpenRules && (
            <Button
              variant="ghost"
              size="xs"
              onClick={onOpenRules}
              className="h-5 px-1.5 text-micro text-muted-foreground hover:not-disabled:text-primary gap-1"
              title={isVi ? "Xem chi tiết luật quỹ" : "View prop firm rules"}
            >
              <ShieldCheckIcon className="size-3" />
              <span className="hidden sm:inline">{isVi ? "Luật quỹ" : "Rules"}</span>
            </Button>
          )}
        </Kpi.Actions>
      </Kpi.Header>

      {/* Row 2: Binding Constraint Hero + R-unit & Target Remaining Insight */}
      <Kpi.Content className="flex-1 items-end justify-between gap-2 min-w-0">
        <div className="flex items-baseline gap-1.5 min-w-0">
          <Kpi.Value className={cn("text-kpi-sub sm:text-kpi-hero font-mono font-bold leading-none", heroColorClass)}>
            <RollingNumber
              value={vm.bindingMetric.bufferRemaining}
              format={{ style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
              duration={420}
            />
          </Kpi.Value>
          <span className="text-micro text-muted-foreground shrink-0 whitespace-nowrap leading-tight">
            {bindingTag}
          </span>
        </div>

        <div className="hidden sm:flex items-baseline gap-1.5 text-micro font-mono text-muted-foreground shrink-0 tabular-nums">
          <span className="text-foreground/90 font-medium inline-flex items-baseline">
            <RollingNumber value={remainingR} format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }} duration={320} />
            R
          </span>
          {vm.hasTarget && risk.profitTarget.remainingAmount > 0 ? (
            <span className="hidden xl:inline-flex items-baseline gap-1 text-bull/90 font-sans">
              <span>· {isVi ? "cần" : "need"}</span>
              <span className="font-mono font-semibold">{fmtUsd(risk.profitTarget.remainingAmount)}</span>
            </span>
          ) : vm.secondaryMetric ? (
            <span className="hidden 2xl:inline-flex items-baseline gap-1 text-muted-foreground/85 font-sans">
              <span>· {vm.secondarySource === "max" ? "Max" : "Daily"}</span>
              <span className="font-mono">
                <RollingNumber
                  value={vm.secondaryMetric.bufferRemaining}
                  format={{ style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                  duration={420}
                />
              </span>
            </span>
          ) : null}
        </div>
      </Kpi.Content>

      {/* Row 3: Footer + Unified Equity Runway */}
      <div className="mt-auto flex flex-col gap-1">
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              fullWidth
              aria-label={ariaSummary}
              className="group h-auto flex-col items-stretch justify-start gap-1 rounded-md -mx-0.5 px-0.5 py-0 text-left font-normal hover:not-disabled:bg-muted/35"
            >
              {/* Runway anchors: Nearest Breach Floor <-> Target / Funded */}
              <div className="flex items-center justify-between gap-1.5 border-t border-border pt-1 text-micro font-sans leading-none text-muted-foreground tabular-nums">
                <span className="truncate">
                  <span className="sm:hidden font-mono">{fmtUsd(vm.bindingMetric.breachThresholdLevel)}</span>
                  <span className="hidden sm:inline">
                    {isVi ? "Ngưỡng sàn" : "Floor"}{" "}
                    <span className="font-mono text-foreground/85">{fmtUsd(vm.bindingMetric.breachThresholdLevel)}</span>
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 shrink-0 whitespace-nowrap group-hover:text-foreground transition-colors">
                  {vm.hasTarget ? (
                    <>
                      <span>
                        <span className="sm:hidden font-mono">{vm.targetProgressPct.toFixed(0)}%</span>
                        <span className="hidden sm:inline">
                          {isVi ? "Mục tiêu" : "Target"}{" "}
                          <span className="font-mono text-foreground/85">{vm.targetProgressPct.toFixed(0)}%</span>
                        </span>
                      </span>
                      <span className="hidden 2xl:inline font-mono text-muted-foreground/85">
                        ({fmtUsd(vm.targetEquityFloor)})
                      </span>
                    </>
                  ) : (
                    <span>Funded · <span className="font-mono">{vm.bindingMetric.bufferPercent.toFixed(0)}%</span></span>
                  )}
                  <InfoIcon className="size-3 opacity-65 group-hover:opacity-100" />
                </span>
              </div>

              {/* Runway track (matches Progress height xs) */}
              <div className="relative h-1 w-full rounded-full bg-foreground/[0.09]">
                <div
                  className={cn(
                    "h-full rounded-full transition-[width,background-color] duration-300",
                    runwayFillClass
                  )}
                  style={{ width: `${vm.runwayPositionPct}%` }}
                />
                {vm.baselineMarkerPct !== null && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-1 w-px bg-muted-foreground/45"
                    style={{ left: `${vm.baselineMarkerPct}%` }}
                  />
                )}
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-1/2 -translate-y-1/2 -translate-x-1/2 size-2 rounded-full ring-2 transition-[left] duration-300",
                    markerRingClass
                  )}
                  style={{ left: `${vm.runwayPositionPct}%` }}
                />
              </div>
            </Button>
          </PopoverTrigger>

        <PopoverContent
          side="bottom"
          align="start"
          sideOffset={6}
          className="w-80 p-3 font-sans text-caption space-y-2.5"
        >
          {/* Model & Rule Header */}
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-border/50">
            <span className="font-sans font-semibold text-caption text-foreground truncate">
              {getPresetDisplayName(risk, isVi ? "vi" : "en")}
            </span>
            <span className="px-1.5 py-0.5 rounded text-micro border border-border/60 bg-muted/40 text-muted-foreground shrink-0">
              {ddTypeLabel} · <span className="font-mono">{risk.safetyScore}%</span>
            </span>
          </div>

          {/* Drawdown & Target Breakdown */}
          <div className="space-y-1.5">
            {vm.hasDailyLimit ? (
              <div
                className={cn(
                  "flex items-center justify-between gap-2 rounded px-1.5 py-1",
                  vm.bindingSource === "daily" && "bg-muted/40"
                )}
              >
                <span className="text-muted-foreground">
                  {isVi ? "Ngày" : "Daily"} ({risk.daily.limitPercent}%)
                  {vm.bindingSource === "daily" ? " · *" : ""}
                </span>
                <span className="tabular-nums text-foreground">
                  {fmtUsd(risk.daily.bufferRemaining)} ({risk.daily.remainingInR.toFixed(1)}R) ·{" "}
                  {isVi ? "sàn" : "fl"} {fmtUsd(risk.daily.breachThresholdLevel)}
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 px-1.5 py-1 text-muted-foreground">
                <span>{isVi ? "Ngày" : "Daily"}</span>
                <span>{isVi ? "Không giới hạn ngày" : "No daily limit"}</span>
              </div>
            )}

            <div
              className={cn(
                "flex items-center justify-between gap-2 rounded px-1.5 py-1",
                vm.bindingSource === "max" && "bg-muted/40"
              )}
            >
              <span className="text-muted-foreground">
                Max DD ({risk.maxDrawdown.limitPercent}%)
                {vm.bindingSource === "max" ? " · *" : ""}
              </span>
              <span className="tabular-nums text-foreground">
                {fmtUsd(risk.maxDrawdown.bufferRemaining)} ({risk.maxDrawdown.remainingInR.toFixed(1)}R) ·{" "}
                {isVi ? "sàn" : "fl"} {fmtUsd(risk.maxDrawdown.breachThresholdLevel)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 px-1.5 py-1">
              <span className="text-muted-foreground">
                {vm.hasTarget
                  ? `${isVi ? "Mục tiêu" : "Target"} (${risk.profitTarget.targetPercent.toFixed(0)}%)`
                  : "Funded"}
              </span>
              <span className="tabular-nums text-foreground">
                {vm.hasTarget
                  ? `${vm.targetProgressPct.toFixed(0)}% · ${fmtUsd(vm.targetEquityFloor)} (${isVi ? "còn" : "left"} ${fmtUsd(risk.profitTarget.remainingAmount)})`
                  : isVi
                    ? "Không áp target"
                    : "No target"}
              </span>
            </div>
          </div>

          {vm.isSoftPauseBinding && (
            <div className="rounded-md border border-warn/30 bg-warn/10 px-2 py-1.5 text-micro font-sans text-warn leading-snug">
              {isVi ? risk.daily.softPauseExplanationVi : risk.daily.softPauseExplanationEn}
            </div>
          )}

          {/* Trading Days & Reset Footer */}
          <div className="pt-1.5 border-t border-border/50 flex items-center justify-between gap-2 text-muted-foreground">
            <span>
              {risk.tradingDays.minRequiredDays > 0
                ? `${isVi ? "Ngày gd" : "Days"}: ${risk.tradingDays.currentDays}/${risk.tradingDays.minRequiredDays}`
                : isVi
                  ? "Reset ngày"
                  : "Daily reset"}
            </span>
            <span className="tabular-nums text-foreground">
              {resetText} ({risk.resetInfo.resetTimeFormatted})
            </span>
          </div>
        </PopoverContent>
      </Popover>
      </div>
    </Kpi>
  );
}

"use client";

import React, { useMemo, useState } from "react";
import {
  ShieldCheckIcon,
  ShieldAlertIcon,
  AlertTriangleIcon,
  ArrowRightIcon,
  TargetIcon,
} from "lucide-react";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import { calculateRiskGuard, type RiskStatusLevel } from "@/lib/mt5/risk-calc";
import { useRiskGuardConfig } from "@/hooks/use-risk-guard-config";
import { useI18n } from "@/lib/i18n";
import { formatCurrency } from "@/lib/mt5/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Progress, type ProgressColor } from "@/components/panelui/progress";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { CollapsibleContent, ToggleChevron } from "@/components/ui/collapsible-motion";
import { RiskGuardCard } from "./risk-guard-card";

interface RiskGuardSummaryBarProps {
  account: Mt5AccountSummary;
  history?: Mt5HistoryTrade[];
  positions?: Mt5Position[];
  onNavigateToRules?: () => void;
  className?: string;
}

export function RiskGuardSummaryBar({
  account,
  history = [],
  positions = [],
  onNavigateToRules,
  className,
}: RiskGuardSummaryBarProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const { config } = useRiskGuardConfig(account);
  const [isExpanded, setIsExpanded] = useState(false);

  const risk = useMemo(
    () => calculateRiskGuard(account, history, positions, config, isVi ? "vi" : "en"),
    [account, history, positions, config, isVi]
  );

  const getStatusBadge = (status: RiskStatusLevel) => {
    switch (status) {
      case "safe":
        return {
          variant: "success" as const,
          pill: "",
          color: "success" as ProgressColor,
          label: isVi ? "An Toàn" : "Safe",
        };
      case "warning":
        return {
          variant: "warning" as const,
          pill: "",
          color: "warning" as ProgressColor,
          label: isVi ? "Cảnh Báo" : "Warning",
        };
      case "danger":
        return {
          variant: "warning" as const,
          pill: "bg-orange-500/15 text-orange-500 border-orange-500/30",
          color: "warning" as ProgressColor,
          barClass: "bg-orange-500",
          label: isVi ? "Nguy Hiểm" : "Danger",
        };
      case "breached":
        return {
          variant: "destructive" as const,
          pill: "",
          color: "destructive" as ProgressColor,
          label: isVi ? "Vi Phạm" : "Breached",
        };
    }
  };

  const dailyStatus = getStatusBadge(risk.daily.status);
  const maxDdStatus = getStatusBadge(risk.maxDrawdown.status);
  const overallStatus = getStatusBadge(risk.overallStatus);

  // Daily drawdown usage %
  const dailyUsedPercent = Math.min(100, Math.max(0, 100 - (risk.daily.bufferPercent ?? 100)));
  // Max drawdown usage %
  const maxDdUsedPercent = Math.min(100, Math.max(0, 100 - (risk.maxDrawdown.bufferPercent ?? 100)));
  // Profit target progress %
  const targetProgress = Math.min(100, Math.max(0, risk.profitTarget.progressPercent ?? 0));
  const hasTarget = (risk.profitTarget.targetAmount ?? 0) > 0;

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="bg-card border border-border rounded-xl p-2 sm:px-2.5 sm:py-1.5 shadow-xs transition-all hover:ring-1 hover:ring-primary/35">
        <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-2">
          {/* 1. Prop Model Badge & Safety Status */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              className={cn(
                "size-8 rounded-lg flex items-center justify-center shrink-0 border transition-transform shadow-xs",
                risk.overallStatus === "safe"
                  ? "bg-bull/10 text-bull border-bull/25"
                  : risk.overallStatus === "breached"
                  ? "bg-bear/10 text-bear border-bear/25"
                  : "bg-warn/10 text-warn border-warn/25"
              )}
            >
              {risk.overallStatus === "safe" ? (
                <ShieldCheckIcon className="size-4" />
              ) : risk.overallStatus === "breached" ? (
                <ShieldAlertIcon className="size-4" />
              ) : (
                <AlertTriangleIcon className="size-4" />
              )}
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-xs sm:text-[13px] text-foreground tracking-tight">
                  {risk.config.presetName || `${risk.brandTheme.firmName} · Rules`}
                </span>
                <Badge
                  variant={overallStatus.variant}
                  size="sm"
                  dot={risk.overallStatus === "breached" ? "pulse" : true}
                  className={cn("font-mono font-bold uppercase tracking-wider", overallStatus.pill)}
                >
                  {overallStatus.label}
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1.5 font-sans">
                <span>{isVi ? "Điểm an toàn:" : "Safety score:"}</span>
                <span className="font-semibold text-foreground tabular-nums">
                  <RollingNumber
                    value={Math.round(risk.safetyScore) / 100}
                    format={{ style: "percent", maximumFractionDigits: 0 }}
                  />
                </span>
                <span className="text-muted-foreground/60">·</span>
                <span>{risk.selectedModel?.drawdownTypeNameVi || risk.config.drawdownType || "Trailing"}</span>
              </p>
            </div>
          </div>

          {/* 2. Key Drawdown Progress Bars (Daily DD, Max DD, Target) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 flex-1">
            {/* Daily Drawdown */}
            <div className="bg-muted/50 border border-border rounded-lg px-2 py-1 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11px] mb-0.5">
                <span className="text-muted-foreground font-medium">
                  {isVi ? "Lỗ trong ngày" : "Daily Drawdown"}
                </span>
                <span className="font-mono text-xs tabular-nums text-foreground font-semibold">
                  {risk.daily.todayPnl < 0 ? `-${formatCurrency(Math.abs(risk.daily.todayPnl))}` : "+$0"}
                  <span className="text-muted-foreground font-normal text-[11px]"> / {formatCurrency(risk.daily.limitAmount)}</span>
                </span>
              </div>
              <Progress
                value={dailyUsedPercent}
                size="xs"
                color={dailyStatus.color}
                indicatorClassName={dailyStatus.barClass}
              />
              <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground mt-0.5">
                <span>{isVi ? "Buffer còn:" : "Buffer:"} <strong className="text-foreground">{formatCurrency(risk.daily.bufferRemaining)}</strong></span>
                <span>{dailyUsedPercent.toFixed(0)}% {isVi ? "chạm" : "used"}</span>
              </div>
            </div>

            {/* Max / Overall Drawdown */}
            <div className="bg-muted/50 border border-border rounded-lg px-2 py-1 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11px] mb-0.5">
                <span className="text-muted-foreground font-medium">
                  {isVi ? "Lỗ tối đa (Max DD)" : "Max Drawdown"}
                </span>
                <span className="font-mono text-xs tabular-nums text-foreground font-semibold">
                  {formatCurrency(risk.maxDrawdown.limitAmount - risk.maxDrawdown.bufferRemaining)}
                  <span className="text-muted-foreground font-normal text-[11px]"> / {formatCurrency(risk.maxDrawdown.limitAmount)}</span>
                </span>
              </div>
              <Progress
                value={maxDdUsedPercent}
                size="xs"
                color={maxDdStatus.color}
                indicatorClassName={maxDdStatus.barClass}
              />
              <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground mt-0.5">
                <span>{isVi ? "Khoảng cách:" : "Distance:"} <strong className="text-foreground">{formatCurrency(risk.maxDrawdown.bufferRemaining)}</strong></span>
                <span>{maxDdUsedPercent.toFixed(0)}% {isVi ? "chạm" : "used"}</span>
              </div>
            </div>

            {/* Profit Target (or Trading Days if funded/no target) */}
            <div className="bg-muted/50 border border-border rounded-lg px-2 py-1 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11px] mb-0.5">
                <span className="text-muted-foreground font-medium flex items-center gap-1">
                  <TargetIcon className="size-3 text-primary" />
                  {isVi ? "Mục tiêu lãi" : "Profit Target"}
                </span>
                <span className="font-mono text-xs tabular-nums text-foreground font-semibold">
                  {hasTarget
                    ? `${formatCurrency(Math.max(0, risk.profitTarget.currentProfit))} / ${formatCurrency(risk.profitTarget.targetAmount)}`
                    : (isVi ? "Tài khoản Funded" : "Funded Account")}
                </span>
              </div>
              <Progress
                value={hasTarget ? targetProgress : 100}
                size="xs"
                color={risk.profitTarget.isAchieved ? "success" : "primary"}
              />
              <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground mt-0.5">
                <span>
                  {hasTarget
                    ? (isVi ? `Còn thiếu: ${formatCurrency(risk.profitTarget.remainingAmount)}` : `Remaining: ${formatCurrency(risk.profitTarget.remainingAmount)}`)
                    : (isVi ? "Không giới hạn ngày" : "No day limit")}
                </span>
                <span className="font-bold text-foreground font-sans tabular-nums">
                  {hasTarget ? (
                    <RollingNumber
                      value={targetProgress / 100}
                      format={{ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
                    />
                  ) : (
                    "100%"
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* 3. Action CTAs */}
          <div className="flex items-center gap-1.5 shrink-0 self-end xl:self-center">
            {/* Inline expand/collapse accordion toggle */}
            <Button
              variant="ghost"
              size="xs"
              aria-expanded={isExpanded}
              onClick={() => setIsExpanded((prev) => !prev)}
              className="px-2 text-muted-foreground gap-1 active:scale-[0.98] transition-[color,background-color,transform] duration-150"
              title={isVi ? (isExpanded ? "Thu gọn bảng luật" : "Mở rộng nhanh luật quỹ") : (isExpanded ? "Collapse rules" : "Expand rules")}
            >
              <span className="hidden sm:inline">{isExpanded ? (isVi ? "Thu gọn" : "Collapse") : (isVi ? "Mở rộng" : "Expand")}</span>
              <ToggleChevron open={isExpanded} className="size-3.5" />
            </Button>

            {/* Jump to dedicated Rules Tab */}
            {onNavigateToRules && (
              <Button
                variant="outline"
                size="xs"
                onClick={onNavigateToRules}
                className="font-semibold gap-1.5 group"
              >
                <span>{isVi ? "Chi tiết luật quỹ & Drawdown" : "Rules & Risk Details"}</span>
                <ArrowRightIcon className="size-3 text-primary transition-transform group-hover:translate-x-0.5" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Contingency Inline View: expanded on demand right in overview */}
      <CollapsibleContent open={isExpanded}>
        <RiskGuardCard account={account} history={history} positions={positions} isFullView={true} />
      </CollapsibleContent>
    </div>
  );
}

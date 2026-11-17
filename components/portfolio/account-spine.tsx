"use client";

import React, { useMemo } from "react";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import { calculateAccountAgeFromTrades } from "@/lib/mt5/risk-calc";
import type { BehavioralAuditReport } from "@/lib/desk/behavioral-bias-engine";
import { calculateTradingOverview } from "@/lib/mt5/analytics";
import { formatCurrency } from "@/lib/mt5/format";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { RollingNumber } from "@/components/panelui/rolling-number";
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
  className?: string;
}

function buildSparklinePath(values: number[], width = 64, height = 18): string {
  if (!values.length) return "";
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const pad = 2;
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;

  return values
    .map((val, idx) => {
      const x = values.length === 1 ? width / 2 : pad + (idx / (values.length - 1)) * innerW;
      const y = pad + (1 - (val - min) / range) * innerH;
      return `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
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
  className,
}: AccountSpineProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const equity = Number(account.equity) || 0;
  const balance = Number(account.balance) || 0;
  const freeMargin = Number(account.freeMargin) || 0;
  const margin = Number(account.margin) || 0;
  const floatingProfit = Number(account.floatingProfit) || 0;
  const isBalanceSameAsEquity = Math.abs(balance - equity) < 0.01;
  const isFreeSameAsEquity = Math.abs(freeMargin - equity) < 0.01;

  const isMock = source === "demo" || (!isLiveConnected && account.login === 88492015);
  const accountAge = useMemo(() => calculateAccountAgeFromTrades(history, positions), [history, positions]);

  const sparklinePath = useMemo(() => {
    const overview = calculateTradingOverview(history, positions, account, 3, isMock);
    const pts = overview.sparklineData.map((p) => p.value);
    return buildSparklinePath(pts.length > 1 ? pts : [0, 0]);
  }, [history, positions, account, isMock]);

  const propBufferVm = useMemo(() => derivePropBufferViewModel(risk), [risk]);

  // Today realized vs total realized (prefer closed today; fallback to total only if today is 0)
  const todayClosedPnl = risk.daily.closedPnlToday ?? 0;
  const totalRealized =
    account.totalRealizedProfit ??
    (account.initialBalance ? balance - account.initialBalance : 0);
  const displayRealized = Math.abs(todayClosedPnl) > 0.005 ? todayClosedPnl : totalRealized;
  const isTodayRealized = Math.abs(todayClosedPnl) > 0.005;

  const hasPositions = positions.length > 0;
  const totalBiasTrades = biasReport.summary.totalTrades;
  const disciplineScore = biasReport.biasMetrics.overallDisciplineScore;
  const disciplineRate = biasReport.summary.disciplineRate;
  const violationCount = biasReport.summary.violationCount;

  const fmtUsd = (v: number, showSign = false) =>
    formatCurrency(v, { showSign, currencySymbol: "$" });

  const flatLabel = isVi ? "phẳng" : "flat";
  const floatingMobileText = hasPositions
    ? fmtUsd(floatingProfit, true)
    : flatLabel;

  return (
    <section
      aria-label={isVi ? "Tổng quan tài khoản" : "Account Spine"}
      className={cn("w-full min-w-0", className)}
    >
      {/* 4-cell grid on md+ (folds to 2 cells on mobile < 768px) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-border border border-border rounded-xl overflow-hidden">
        {/* Cell 1: Equity */}
        <div className="bg-card/85 px-3.5 py-2.5 flex flex-col justify-between gap-1.5 min-w-0">
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground truncate">
              {isVi ? "Vốn · Equity" : "Equity"}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {account.login ? (
                <span className="hidden sm:inline text-[11px] font-mono text-muted-foreground/75 tabular-nums">
                  #{account.login}
                </span>
              ) : null}
              {!isLiveConnected && (
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded text-[11px] font-mono font-semibold uppercase border",
                    source === "disconnected"
                      ? "bg-bear/10 text-bear border-bear/30"
                      : "bg-muted text-muted-foreground border-border/50"
                  )}
                >
                  {source === "disconnected" ? "OFFLINE" : "DEMO"}
                </span>
              )}
              {accountAge.accountAgeDays > 0 && (
                <span className="hidden sm:inline text-[11px] font-mono text-muted-foreground/80">
                  · {accountAge.accountAgeDays}{isVi ? "n" : "d"}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <span className="font-mono text-[22px] sm:text-[26px] font-bold tracking-tight leading-none tabular-nums text-foreground truncate">
              <RollingNumber
                value={equity}
                format={{ style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                duration={420}
              />
            </span>
          </div>

          <div className="hidden md:flex items-center justify-between gap-2 text-[11px] text-muted-foreground min-w-0">
            <span className="truncate font-mono inline-flex items-baseline gap-1">
              {isBalanceSameAsEquity ? (
                "Bal = Equity"
              ) : (
                <span className="inline-flex items-baseline gap-1">
                  <span className="sr-only">{`Bal ${fmtUsd(balance)}`}</span>
                  <span aria-hidden="true">Bal</span>
                  <span aria-hidden="true">
                    <RollingNumber
                      value={balance}
                      format={{ style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                      duration={420}
                    />
                  </span>
                </span>
              )}
              {margin === 0 && isFreeSameAsEquity ? " · free = eq" : ""}
            </span>
            {sparklinePath && (
              <svg
                className="w-16 h-4.5 shrink-0 text-primary"
                viewBox="0 0 64 18"
                aria-hidden="true"
              >
                <path
                  d={sparklinePath}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </div>
        </div>

        {/* Cell 2: Today / Floating (hidden as grid cell on mobile < md, folded into mobile summary strip) */}
        <div className="hidden md:flex bg-card/85 px-3.5 py-2.5 flex-col justify-between gap-1.5 min-w-0">
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground truncate">
              {isVi ? "Hôm nay · Floating" : "Today · Floating"}
            </span>
          </div>

          <div className="flex items-baseline gap-2 min-w-0">
            {hasPositions ? (
              <span
                className={cn(
                  "font-mono text-[26px] font-bold tracking-tight leading-none tabular-nums",
                  floatingProfit >= 0 ? "text-bull" : "text-bear"
                )}
              >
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
              </span>
            ) : (
              <span className="font-mono text-lg font-medium tracking-tight leading-none text-muted-foreground/85">
                {flatLabel}
              </span>
            )}
          </div>

          <div className="text-[11px] text-muted-foreground font-mono truncate inline-flex items-baseline gap-1">
            <RollingNumber value={positions.length} format={{ maximumFractionDigits: 0 }} duration={250} />
            <span>{isVi ? "vị thế" : "pos"} ·</span>
            <span>
              {isTodayRealized
                ? isVi
                  ? "realized hôm nay"
                  : "today"
                : "realized"}
            </span>
            <span className={cn(displayRealized > 0 ? "text-bull" : displayRealized < 0 ? "text-bear" : "text-muted-foreground")}>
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
            </span>
          </div>
        </div>

        {/* Cell 3: Prop Fund Buffer */}
        <PropBufferCell risk={risk} isVi={isVi} onOpenRules={onOpenRules} />

        {/* Cell 4: Discipline (hidden as grid cell on mobile < md) */}
        <div className="hidden md:flex bg-card/85 px-3.5 py-2.5 flex-col justify-between gap-1.5 min-w-0">
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground truncate">
              {isVi ? "Kỷ luật" : "Discipline"}
            </span>
          </div>

          <div className="flex items-baseline gap-1 min-w-0">
            <span className="font-mono text-[26px] font-bold tracking-tight leading-none tabular-nums text-foreground">
              {totalBiasTrades > 0 ? (
                <RollingNumber value={disciplineScore} format={{ maximumFractionDigits: 0 }} duration={350} />
              ) : (
                "—"
              )}
            </span>
            {totalBiasTrades > 0 && (
              <span className="text-[11px] font-mono text-muted-foreground">/100</span>
            )}
          </div>

          <div className="text-[11px] text-muted-foreground font-mono truncate">
            {totalBiasTrades > 0 ? (
              <span className="inline-flex items-baseline gap-1">
                <RollingNumber value={disciplineRate / 100} format={{ style: "percent", maximumFractionDigits: 0 }} duration={320} />
                <span>{isVi ? "chuẩn ·" : "clean ·"}</span>
                <RollingNumber value={violationCount} format={{ maximumFractionDigits: 0 }} duration={280} />
                <span>/{totalBiasTrades} {isVi ? "vi phạm" : "violations"}</span>
              </span>
            ) : isVi ? (
              "chưa đủ dữ liệu (0 lệnh)"
            ) : (
              "insufficient data (0 trades)"
            )}
          </div>
        </div>
      </div>

      {/* Mobile folded sub-line (< 768px) */}
      <div className="md:hidden mt-1.5 px-1 text-[11px] font-mono text-muted-foreground truncate">
        {floatingMobileText} · {positions.length} {isVi ? "vị thế" : "pos"} ·{" "}
        {isVi ? "kỷ luật" : "disc"} {totalBiasTrades > 0 ? disciplineScore : "—"}
        {propBufferVm.secondaryMetric
          ? ` · ${propBufferVm.secondarySource === "max" ? "Max" : "Daily"} ${fmtUsd(propBufferVm.secondaryMetric.bufferRemaining)}`
          : ""}
      </div>
    </section>
  );
}

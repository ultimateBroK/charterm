"use client";

import { ScanLine } from "lucide-react";
import type { BehavioralAuditReport } from "@/lib/desk/behavioral-bias-engine";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Frame } from "@/components/panelui/frame";
import { Kpi } from "@/components/panelui/kpi";
import { Micro } from "@/components/panelui/micro";
import { Progress } from "@/components/panelui/progress";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/common/formatting";
import { formatSignedUsd, type RankedBiasRow, type ViolationFilter } from "./shared";

const USD_SIGNED = {
  style: "currency",
  currency: "USD",
  signDisplay: "exceptZero",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
} as const;

export interface ShadowPulseBandProps {
  report: BehavioralAuditReport;
  topBias: RankedBiasRow | null;
  unverifiedCount: number;
  isVerifyingCandles: boolean;
  isVi: boolean;
  onFilterBias?: (filter: ViolationFilter) => void;
  onVerifyCandles?: () => void;
  className?: string;
}

/**
 * 4-cell AMOLED KPI pulse band summarizing Discipline Score, Shadow Delta,
 * Dominant Bias, and Replay Verification coverage.
 */
export function ShadowPulseBand({
  report,
  topBias,
  unverifiedCount,
  isVerifyingCandles,
  isVi,
  onFilterBias,
  onVerifyCandles,
  className,
}: ShadowPulseBandProps) {
  const { summary, biasMetrics } = report;
  const totalTrades = summary.totalTrades;
  const score = biasMetrics.overallDisciplineScore;
  const delta = summary.deltaTotalPnl;
  const cleanCount = Math.max(0, totalTrades - summary.violationCount);
  const cleanPct = totalTrades > 0 ? (cleanCount / totalTrades) * 100 : 100;
  const violationPct = totalTrades > 0 ? (summary.violationCount / totalTrades) * 100 : 0;

  const scoreTone =
    score >= 85 ? "text-bull" : score >= 65 ? "text-warn" : "text-bear";
  const scoreBadgeVariant =
    totalTrades === 0
      ? "secondary"
      : score >= 85
        ? "success"
        : score >= 65
          ? "warning"
          : "destructive";

  const deltaTone =
    Math.abs(delta) < 0.05
      ? "text-foreground"
      : delta > 0
        ? "text-warn"
        : "text-bull";
  const deltaBadgeVariant =
    Math.abs(delta) < 0.05
      ? "secondary"
      : delta > 0
        ? "warning"
        : "success";

  const verifiedCount = summary.replayVerifiedCount;
  const verifiedPct = totalTrades > 0 ? (verifiedCount / totalTrades) * 100 : 0;
  const isAllVerified = totalTrades > 0 && verifiedCount >= totalTrades;

  return (
    <Frame variant="band" className={cn("min-w-0 rounded-2xl border border-foreground/[0.14] dark:border-white/[0.16] bg-card dark:bg-black shadow-none", className)}>
      <Frame.Panel className="p-0 overflow-hidden">
        <Kpi.Group
          orientation="horizontal"
          className={cn(
            "grid grid-cols-2 lg:grid-cols-4 gap-0",
            "lg:divide-x divide-border/60",
            "[&>*:nth-child(odd)]:border-r [&>*:nth-child(n+3)]:border-t",
            "lg:[&>*:nth-child(odd)]:border-r-0 lg:[&>*:nth-child(n+3)]:border-t-0",
            "*:px-2.5 *:py-2 sm:*:px-3.5 sm:*:py-2.5 *:first:ps-2.5 sm:*:first:ps-3.5 *:last:pe-2.5 sm:*:last:pe-3.5",
          )}
        >
          {/* Cell 1: Discipline Score */}
          <Kpi className="justify-between gap-1.5">
            <Kpi.Header className="flex-wrap gap-x-1.5 gap-y-1 [&>[data-kpi-title]]:flex-auto sm:[&>[data-kpi-title]]:flex-1">
              <Kpi.Title className="text-xs font-medium text-muted-foreground whitespace-normal">
                {isVi ? "Điểm kỷ luật" : "Discipline Score"}
              </Kpi.Title>
              <Kpi.Actions className="ms-0 sm:ms-auto shrink-0">
                <Badge variant={scoreBadgeVariant} size="sm" className="font-mono whitespace-nowrap">
                  {summary.disciplineRate}%<span className="hidden sm:inline"> {isVi ? "chuẩn" : "clean"}</span>
                </Badge>
              </Kpi.Actions>
            </Kpi.Header>

            <div className="space-y-1.5">
              <Kpi.Content className="items-baseline gap-1">
                <Kpi.Value
                  className={cn(
                    "text-[15px] sm:text-xl xl:text-2xl font-mono font-semibold leading-none tracking-tight whitespace-nowrap",
                    totalTrades > 0 ? scoreTone : "text-muted-foreground",
                  )}
                >
                  {totalTrades > 0 ? (
                    <RollingNumber value={score} format={{ maximumFractionDigits: 0 }} duration={360} />
                  ) : (
                    "—"
                  )}
                </Kpi.Value>
                {totalTrades > 0 && (
                  <span className="text-micro font-mono text-muted-foreground">/100</span>
                )}
              </Kpi.Content>

              <Progress
                size="xs"
                aria-label={isVi ? "Tỷ lệ lệnh chuẩn và vi phạm" : "Clean vs violation rate"}
                segments={
                  totalTrades > 0
                    ? [
                        { value: cleanPct, color: "success", label: isVi ? "Chuẩn" : "Clean" },
                        { value: violationPct, color: "destructive", label: isVi ? "Vi phạm" : "Violations" },
                      ]
                    : [{ value: 0, color: "muted" }]
                }
              />
            </div>

            <Kpi.Footer className="flex-wrap justify-between text-micro pt-1.5 border-t border-border/50 tabular-nums gap-1.5">
              <span className="font-mono whitespace-normal">
                {cleanCount} {isVi ? "đúng chuẩn" : "clean"}
              </span>
              <span
                className={cn(
                  "font-mono shrink-0 whitespace-nowrap",
                  summary.violationCount > 0 ? "text-bear" : "text-muted-foreground",
                )}
              >
                {summary.violationCount}{" "}
                {isVi ? "lệch" : summary.violationCount === 1 ? "violation" : "violations"}
              </span>
            </Kpi.Footer>
          </Kpi>

          {/* Cell 2: Discipline Leakage / Shadow Delta */}
          <Kpi className="justify-between gap-1.5">
            <Kpi.Header className="flex-wrap gap-x-1.5 gap-y-1 [&>[data-kpi-title]]:flex-auto sm:[&>[data-kpi-title]]:flex-1">
              <Kpi.Title className="text-xs font-medium text-muted-foreground whitespace-normal">
                {isVi ? "Chênh lệch Shadow" : "Shadow Difference"}
              </Kpi.Title>
              <Kpi.Actions className="ms-0 sm:ms-auto shrink-0">
                <Badge variant={deltaBadgeVariant} size="sm" className="font-mono whitespace-nowrap">
                  {Math.abs(delta) < 0.05
                    ? isVi ? "Cân bằng" : "Neutral"
                    : delta > 0
                      ? isVi ? "Thất thoát" : "Leakage"
                      : isVi ? "Vượt chuẩn" : "Outperformed"}
                </Badge>
              </Kpi.Actions>
            </Kpi.Header>

            <Kpi.Content className="items-baseline gap-1.5">
              <Kpi.Value
                className={cn(
                  "text-[15px] sm:text-xl xl:text-2xl font-mono font-semibold leading-none tracking-tight whitespace-nowrap",
                  deltaTone,
                )}
              >
                <RollingNumber value={delta} format={USD_SIGNED} duration={380} />
              </Kpi.Value>
            </Kpi.Content>

            <Kpi.Footer className="flex-wrap justify-between text-micro pt-1.5 border-t border-border/50 tabular-nums gap-x-2 gap-y-0.5">
              <span className="font-mono whitespace-nowrap">
                {isVi ? "Thực tế" : "Actual"}{" "}
                <Micro.Mono
                  className={cn(
                    "font-semibold",
                    summary.actualTotalPnl >= 0 ? "text-bull" : "text-bear",
                  )}
                >
                  {formatCurrency(summary.actualTotalPnl)}
                </Micro.Mono>
              </span>
              <span className="font-mono whitespace-nowrap">
                Shadow{" "}
                <Micro.Mono
                  className={cn(
                    "font-semibold",
                    summary.shadowTotalPnl >= 0 ? "text-bull" : "text-bear",
                  )}
                >
                  {formatCurrency(summary.shadowTotalPnl)}
                </Micro.Mono>
              </span>
            </Kpi.Footer>
          </Kpi>

          {/* Cell 3: Dominant Bias */}
          <Kpi className="justify-between gap-1.5">
            <Kpi.Header className="flex-wrap gap-x-1.5 gap-y-1 [&>[data-kpi-title]]:flex-auto sm:[&>[data-kpi-title]]:flex-1">
              <Kpi.Title className="text-xs font-medium text-muted-foreground whitespace-normal">
                {isVi ? "Bias ảnh hưởng nhất" : "Dominant Bias"}
              </Kpi.Title>
              <Kpi.Actions className="ms-0 sm:ms-auto shrink-0">
                {topBias ? (
                  <Badge
                    variant={topBias.isViolationTone ? "warning" : "info"}
                    size="sm"
                    className="font-mono whitespace-nowrap"
                  >
                    {topBias.count}{" "}
                    {isVi ? "lệnh" : topBias.count === 1 ? "trade" : "trades"}
                  </Badge>
                ) : (
                  <span className="font-mono text-caption text-muted-foreground tabular-nums">
                    0
                  </span>
                )}
              </Kpi.Actions>
            </Kpi.Header>

            <Kpi.Content className="items-baseline justify-between gap-2 min-w-0">
              {topBias && onFilterBias ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => onFilterBias(topBias.key)}
                  className="h-auto p-0 text-left font-semibold text-sm sm:text-lg leading-tight text-foreground hover:not-disabled:text-foreground/80 hover:not-disabled:bg-transparent whitespace-normal max-w-full"
                  title={isVi ? "Nhấn để lọc các lệnh thuộc bias này" : "Filter table by this bias"}
                >
                  {isVi ? topBias.labelVi : topBias.labelEn}
                </Button>
              ) : (
                <span className="text-sm sm:text-lg font-semibold leading-tight text-foreground whitespace-normal">
                  {topBias
                    ? isVi
                      ? topBias.labelVi
                      : topBias.labelEn
                    : isVi
                      ? "Không có vi phạm"
                      : "No Bias Detected"}
                </span>
              )}
            </Kpi.Content>

            <Kpi.Footer className="flex-wrap justify-between text-micro pt-1.5 border-t border-border/50 tabular-nums gap-1.5">
              <span className="whitespace-normal">
                {topBias
                  ? isVi
                    ? "Tác động"
                    : "Impact"
                  : isVi
                    ? "Ổn định"
                    : "Steady"}
              </span>
              <span
                className={cn(
                  "font-mono font-semibold shrink-0 whitespace-nowrap",
                  topBias
                    ? topBias.isViolationTone
                      ? "text-warn"
                      : "text-info"
                    : "text-bull",
                )}
              >
                {topBias ? formatSignedUsd(topBias.signedDeltaUsd) : "$0.00"}
              </span>
            </Kpi.Footer>
          </Kpi>

          {/* Cell 4: Candle Replay Verification */}
          <Kpi className="justify-between gap-1.5">
            <Kpi.Header className="flex-wrap gap-x-1.5 gap-y-1 [&>[data-kpi-title]]:flex-auto sm:[&>[data-kpi-title]]:flex-1">
              <Kpi.Title className="text-xs font-medium text-muted-foreground whitespace-normal">
                {isVi ? "Kiểm chứng nến" : "Replay Coverage"}
              </Kpi.Title>
              <Kpi.Actions className="ms-0 sm:ms-auto shrink-0">
                <Badge
                  variant={isAllVerified ? "success" : verifiedCount > 0 ? "info" : "secondary"}
                  size="sm"
                  className="font-mono whitespace-nowrap"
                >
                  {totalTrades > 0 ? `${Math.round(verifiedPct)}%` : "0%"}
                </Badge>
              </Kpi.Actions>
            </Kpi.Header>

            <div className="space-y-1.5">
              <Kpi.Content className="items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-1">
                  <Kpi.Value className="text-[15px] sm:text-xl xl:text-2xl font-mono font-semibold leading-none tracking-tight whitespace-nowrap">
                    <RollingNumber value={verifiedCount} format={{ maximumFractionDigits: 0 }} duration={300} />
                  </Kpi.Value>
                  <span className="text-xs font-mono text-muted-foreground">/{totalTrades}</span>
                </div>
                <span className="text-micro font-mono text-muted-foreground">
                  {isVi ? "30 phút" : "30-min"}
                </span>
              </Kpi.Content>

              <Progress
                size="xs"
                value={verifiedPct}
                color={isAllVerified ? "success" : "info"}
                aria-label={isVi ? "Độ phủ kiểm chứng nến" : "Replay audit coverage"}
              />
            </div>

            <Kpi.Footer className="flex-wrap justify-between text-micro pt-1.5 border-t border-border/50 tabular-nums gap-1.5">
              <span className="whitespace-normal font-mono">
                {isAllVerified
                  ? isVi
                    ? "Đã khớp nến 30 phút"
                    : "All verified"
                  : isVi
                    ? `${unverifiedCount} chưa quét`
                    : `${unverifiedCount} pending`}
              </span>
              {onVerifyCandles && unverifiedCount > 0 && (
                <button
                  type="button"
                  onClick={onVerifyCandles}
                  disabled={isVerifyingCandles}
                  className="inline-flex items-center gap-1 font-mono text-bull hover:underline cursor-pointer shrink-0 disabled:opacity-50"
                >
                  <ScanLine className="size-3" aria-hidden />
                  <span>{isVerifyingCandles ? "..." : isVi ? "Quét" : "Verify"}</span>
                </button>
              )}
            </Kpi.Footer>
          </Kpi>
        </Kpi.Group>
      </Frame.Panel>
    </Frame>
  );
}

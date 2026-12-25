"use client";

import { useState } from "react";
import { CheckCircle2, Lightbulb } from "lucide-react";
import type { BehavioralAuditReport } from "@/lib/desk/behavioral-bias-engine";
import { AreaChart } from "@/components/panelui/area-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import { Frame } from "@/components/panelui/frame";
import { Progress } from "@/components/panelui/progress";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { formatCurrency } from "@/lib/common/formatting";
import { cn } from "@/lib/utils";
import { formatSignedUsd, type RankedBiasRow, type ViolationFilter } from "./shared";

export interface ShadowTacticalRailProps {
  report: BehavioralAuditReport;
  counterfactualCurve: Array<{ label: string; actual: number; shadow: number }>;
  activeBiases: RankedBiasRow[];
  zeroBiases: RankedBiasRow[];
  violationFilter: ViolationFilter;
  onSelectBias: (filter: ViolationFilter) => void;
  unverifiedEarlyExitCount: number;
  isVi: boolean;
  className?: string;
}

/**
 * Right tactical rail using PanelUI Frame panels (mirroring Live Account's OverviewTacticalRail):
 * 1) Actual vs Shadow counterfactual curve
 * 2) Biases Ranked by $ impact with inline share meter & compact clean-bias footer
 * 3) Priority Behavioral Prescription with severity badge & expandable checklist
 */
export function ShadowTacticalRail({
  report,
  counterfactualCurve,
  activeBiases,
  zeroBiases,
  violationFilter,
  onSelectBias,
  unverifiedEarlyExitCount,
  isVi,
  className,
}: ShadowTacticalRailProps) {
  const [showCoachDetail, setShowCoachDetail] = useState(false);
  const primaryRecommendation = report.recommendations[0] ?? null;
  const maxAbsBiasUsd = Math.max(
    1,
    ...activeBiases.map((b) => Math.max(0.01, b.absImpactUsd)),
  );

  return (
    <aside
      className={cn(
        "flex flex-col gap-3 min-w-0 lg:h-full lg:min-h-0 lg:overflow-y-auto scrollbar-thin",
        className,
      )}
    >
      {/* Panel 1: Counterfactual Equity Curve */}
      <Frame variant="band" className="shrink-0">
        <Frame.Header className="px-3 py-2 flex flex-wrap justify-between gap-2">
          <Frame.Title className="text-xs font-semibold text-foreground">
            {isVi ? "Thực tế vs Shadow" : "Actual vs Shadow"}
          </Frame.Title>
          <Frame.Action className="flex items-center gap-2.5 text-micro font-mono tabular-nums">
            <span className="inline-flex items-center gap-1 text-info">
              <span className="size-1.5 rounded-full bg-info" />
              <span className="text-muted-foreground">{isVi ? "Thực" : "Actual"}</span>
              <RollingNumber
                value={report.summary.actualTotalPnl}
                format={{
                  style: "currency",
                  currency: "USD",
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                }}
                duration={360}
              />
            </span>
            <span className="inline-flex items-center gap-1 text-bull">
              <span className="size-1.5 rounded-full bg-bull" />
              <span className="text-muted-foreground">Shadow</span>
              <RollingNumber
                value={report.summary.shadowTotalPnl}
                format={{
                  style: "currency",
                  currency: "USD",
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                }}
                duration={360}
              />
            </span>
          </Frame.Action>
        </Frame.Header>

        <Frame.Panel className="p-3">
          {counterfactualCurve.length === 0 ? (
            <div className="h-36 flex items-center justify-center text-xs text-muted-foreground">
              {isVi ? "Chưa có dữ liệu đường cong." : "No equity curve data."}
            </div>
          ) : (
            <AreaChart
              data={counterfactualCurve}
              xDataKey="label"
              aspectRatio={3.0}
              curve="monotone"
            >
              <AreaChart.Grid />
              <AreaChart.ReferenceLine y={0} color="muted-foreground" dashArray="3 4" />
              <AreaChart.Area dataKey="actual" color="info" />
              <AreaChart.Area dataKey="shadow" color="success" fillOpacity={0.14} />
              <AreaChart.XAxis ticks={3} />
              <AreaChart.YAxis
                ticks={4}
                format={(value) => {
                  const rounded = Math.round(value);
                  return rounded < 0 ? `-$${Math.abs(rounded)}` : `$${rounded}`;
                }}
              />
              <AreaChart.Tooltip
                labels={{
                  actual: isVi ? "Thực tế" : "Actual",
                  shadow: isVi ? "Shadow kỷ luật" : "Shadow",
                }}
                formatValue={(value) => formatCurrency(value)}
              />
            </AreaChart>
          )}
        </Frame.Panel>
      </Frame>

      {/* Panel 2: Biases Ranked by $ */}
      <Frame className="flex flex-col shrink-0">
        <Frame.Header>
          <Frame.Title>{isVi ? "Xếp hạng bias theo $" : "Biases Ranked by $"}</Frame.Title>
          <Frame.Action>
            <Badge
              variant={
                report.biasMetrics.overallDisciplineScore >= 85
                  ? "success"
                  : report.biasMetrics.overallDisciplineScore >= 65
                    ? "warning"
                    : "destructive"
              }
              size="sm"
              className="font-mono"
            >
              {report.biasMetrics.overallDisciplineScore}/100
            </Badge>
          </Frame.Action>
        </Frame.Header>

        <Frame.Panel className="shrink-0">
          {activeBiases.length > 0 ? (
            activeBiases.map((bias) => {
              const isActiveFilter = violationFilter === bias.key;
              const hasMixedSigns = bias.savedUsd > 0.01 && bias.missedUsd < -0.01;
              const impactSharePct = Math.min(100, Math.max(8, (bias.absImpactUsd / maxAbsBiasUsd) * 100));

              return (
                <Frame.Row
                  key={bias.key}
                  onClick={() => onSelectBias(isActiveFilter ? "all" : bias.key)}
                  className={cn(
                    "py-1.5",
                    isActiveFilter && "bg-primary/[0.08] shadow-[inset_2px_0_0_var(--primary)]",
                  )}
                >
                  <Frame.Media
                    className={cn(
                      "size-8 rounded-lg font-mono text-micro font-bold",
                      bias.isViolationTone
                        ? "bg-warn/12 text-warn"
                        : "bg-info/12 text-info",
                    )}
                  >
                    {bias.code}
                  </Frame.Media>

                  <Frame.Content className="gap-1">
                    <Frame.Title as="p" className="flex items-center gap-1.5 text-caption">
                      <span className="whitespace-normal">{isVi ? bias.labelVi : bias.labelEn}</span>
                      {bias.metricTag && (
                        <Badge variant="secondary" size="sm" className="font-mono">
                          {bias.metricTag}
                        </Badge>
                      )}
                    </Frame.Title>

                    <Frame.Description className="text-micro font-mono tabular-nums">
                      {hasMixedSigns ? (
                        isVi ? (
                          <>
                            {bias.count} lệnh · +${bias.savedUsd.toFixed(0)} / -${Math.abs(bias.missedUsd).toFixed(0)}
                          </>
                        ) : (
                          <>
                            {bias.count} trades · +${bias.savedUsd.toFixed(0)} / -${Math.abs(bias.missedUsd).toFixed(0)}
                          </>
                        )
                      ) : isVi ? (
                        <>
                          {bias.count} lệnh
                          {bias.key === "EarlyExit" && unverifiedEarlyExitCount > 0
                            ? " · ước tính"
                            : ""}
                        </>
                      ) : (
                        <>
                          {bias.count} {bias.count === 1 ? "trade" : "trades"}
                          {bias.key === "EarlyExit" && unverifiedEarlyExitCount > 0
                            ? " · heuristic"
                            : ""}
                        </>
                      )}
                    </Frame.Description>

                    <Progress
                      size="xs"
                      value={impactSharePct}
                      color={bias.isViolationTone ? "warning" : "info"}
                      aria-label={isVi ? bias.labelVi : bias.labelEn}
                    />
                  </Frame.Content>

                  <Frame.Actions className="flex-col items-end gap-0.5 font-mono tabular-nums">
                    <span
                      className={cn(
                        "text-caption font-semibold leading-none",
                        bias.isViolationTone ? "text-warn" : "text-info",
                      )}
                    >
                      {formatSignedUsd(bias.signedDeltaUsd)}
                    </span>
                    <span className="text-micro text-muted-foreground leading-none">
                      {isActiveFilter ? (isVi ? "Đang lọc" : "Filtered") : isVi ? "Lọc" : "Filter"}
                    </span>
                  </Frame.Actions>
                </Frame.Row>
              );
            })
          ) : (
            <div className="px-3.5 py-5 flex items-center gap-2.5 text-xs text-muted-foreground">
              <CheckCircle2 className="size-4 text-bull shrink-0" />
              <span>
                {isVi
                  ? "Chưa ghi nhận lỗi tâm lý nào trong tập lệnh hiện tại."
                  : "No behavioral breaches detected in this sample."}
              </span>
            </div>
          )}
        </Frame.Panel>

        {zeroBiases.length > 0 && (
          <Frame.Footer className="flex-col items-stretch gap-1.5 border-t border-border/60 py-2.5 px-3">
            <div className="flex items-center justify-between text-micro font-mono text-muted-foreground">
              <span>{isVi ? "Không phát hiện" : "Clear checks"}</span>
              <span>{zeroBiases.length}/6</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {zeroBiases.map((bias) => {
                const subText =
                  report.summary.totalTrades === 0
                    ? isVi
                      ? "0 lệnh"
                      : "0 trades"
                    : bias.key === "ProtectiveExit" && report.summary.replayVerifiedCount === 0
                      ? isVi
                        ? "cần quét nến"
                        : "needs replay"
                      : isVi
                        ? "0 phát hiện"
                        : "0 detected";
                return (
                  <span
                    key={bias.key}
                    title={`${isVi ? bias.labelVi : bias.labelEn}: ${subText}`}
                    className="inline-flex items-center gap-1 rounded-md border border-border/50 px-1.5 py-0.5 text-micro text-muted-foreground/85"
                  >
                    <span className="size-1 rounded-full bg-bull/70 shrink-0" />
                    <span className="truncate max-w-[115px]">
                      {isVi ? bias.labelVi : bias.labelEn}
                    </span>
                    <span className="font-mono text-muted-foreground/55">· {subText}</span>
                  </span>
                );
              })}
            </div>
          </Frame.Footer>
        )}
      </Frame>

      {/* Panel 3: Priority Behavioral Prescription */}
      {primaryRecommendation && (
        <Frame className="shrink-0">
          <Frame.Header>
            <Frame.Title className="inline-flex items-center gap-1.5">
              <Lightbulb className="size-3.5 text-warn shrink-0" />
              <span>{isVi ? "Gợi ý xem lại" : "Review notes"}</span>
            </Frame.Title>
            <Frame.Action>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                aria-expanded={showCoachDetail}
                onClick={() => setShowCoachDetail((v) => !v)}
                className="h-6 px-1.5 gap-0.5 text-micro font-medium text-muted-foreground hover:not-disabled:text-foreground"
              >
                <span>{showCoachDetail ? (isVi ? "Thu gọn" : "Hide") : isVi ? "Chi tiết" : "Details"}</span>
                <ToggleChevron open={showCoachDetail} className="size-3" />
              </Button>
            </Frame.Action>
          </Frame.Header>

          <Frame.Panel className="p-3 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs text-foreground font-semibold leading-snug">
                {isVi ? primaryRecommendation.titleVi : primaryRecommendation.titleEn}
              </p>
              <Badge
                variant={
                  primaryRecommendation.severity === "danger"
                    ? "destructive"
                    : primaryRecommendation.severity === "warning"
                      ? "warning"
                      : "info"
                }
                size="sm"
                className="font-mono capitalize shrink-0"
              >
                {primaryRecommendation.severity}
              </Badge>
            </div>
            <p
              className={cn(
                "text-micro text-muted-foreground leading-relaxed",
                !showCoachDetail && "line-clamp-2",
              )}
            >
              {isVi ? primaryRecommendation.descVi : primaryRecommendation.descEn}
            </p>

            {report.recommendations.length > 1 && (
              <CollapsibleContent
                open={showCoachDetail}
                innerClassName="space-y-2 pt-2 border-t border-border/50"
              >
                {report.recommendations.slice(1).map((rec) => (
                <div key={rec.id} className="space-y-0.5 text-micro">
                  <div className="font-semibold text-foreground flex items-center gap-1.5">
                    <span
                      className={cn(
                        "size-1.5 rounded-full shrink-0",
                        rec.severity === "danger"
                          ? "bg-bear"
                          : rec.severity === "warning"
                            ? "bg-warn"
                            : "bg-info",
                      )}
                    />
                    <span>{isVi ? rec.titleVi : rec.titleEn}</span>
                  </div>
                  <p className="text-muted-foreground leading-relaxed pl-3">
                    {isVi ? rec.descVi : rec.descEn}
                  </p>
                </div>
              ))}
              </CollapsibleContent>
            )}
          </Frame.Panel>
        </Frame>
      )}
    </aside>
  );
}

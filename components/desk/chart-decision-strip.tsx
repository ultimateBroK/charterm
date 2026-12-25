"use client";

import { memo } from "react";
import { cn } from "@/lib/utils";
import {
  formatLevelDelta,
  type ChartDecisionSummary,
} from "@/lib/desk/chart-calm-mode";

export interface ChartDecisionStripProps {
  summary: ChartDecisionSummary | null;
  isVi: boolean;
  drawingRailOffset?: boolean;
  /** Extra vertical clearance above the 24px timeline marks lane ([S], [3], [R]). */
  hasTimelineMarks?: boolean;
  /** Hide EMA readout (e.g. when already visible on canvas in compact split mode). */
  hideEma?: boolean;
  className?: string;
}

export const ChartDecisionStrip = memo(function ChartDecisionStrip({
  summary,
  isVi,
  drawingRailOffset = false,
  hasTimelineMarks = false,
  hideEma = false,
  className,
}: ChartDecisionStripProps) {
  if (!summary) return null;

  const showEma = !hideEma && summary.emaValue !== undefined;
  const hasAnyRef =
    showEma ||
    summary.nearestSupport !== null ||
    summary.nearestResistance !== null ||
    summary.mtfTotalCount !== undefined;

  if (!hasAnyRef) return null;

  const priceDigits = summary.decimals >= 4 ? summary.decimals : Math.min(summary.decimals, 2);

  return (
    <div
      data-testid="chart-decision-strip"
      className={cn(
        "pointer-events-none absolute left-1.5 z-[14] hidden max-w-[calc(100%-10rem)] items-center gap-x-2.5 overflow-hidden whitespace-nowrap rounded-lg border border-border-strong/70 bg-background/95 px-2.5 py-1.5 font-mono text-[10.5px] leading-none text-foreground tabular-nums shadow-none transition-[left,bottom,max-width] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:inline-flex dark:border-white/[0.14] dark:bg-[#0d1117]/95",
        hasTimelineMarks
          ? "bottom-[calc(var(--aurora-time-scale-height,22px)+28px)]"
          : "bottom-[calc(var(--aurora-time-scale-height,22px)+6px)]",
        drawingRailOffset && "sm:left-[50px] sm:max-w-[calc(100%-12.5rem)]",
        className,
      )}
    >
      {showEma && summary.emaValue !== undefined && (
        <span className="inline-flex shrink-0 items-center gap-1.5 text-foreground">
          <span
            className={cn(
              "size-1.5 rounded-full shrink-0",
              summary.aboveEma ? "bg-success" : "bg-destructive",
            )}
            aria-hidden="true"
          />
          <span className="text-muted-foreground font-medium">
            {summary.aboveEma ? ">" : "<"} EMA{summary.emaPeriod ?? 89}
          </span>
          <span className="font-semibold text-foreground">{summary.emaValue.toFixed(priceDigits)}</span>
        </span>
      )}

      {summary.nearestSupport && (
        <span className={cn("inline-flex shrink-0 items-center gap-1", showEma && "border-l border-border/70 pl-2.5")}>
          <span className="text-muted-foreground font-medium">{isVi ? "Dưới" : "Sup"}</span>
          <span className="font-semibold text-foreground">{summary.nearestSupport.label}</span>
          <span className="text-foreground/85">
            {summary.nearestSupport.price.toFixed(priceDigits)}{" "}
            <span className="text-muted-foreground">
              ({formatLevelDelta(summary.nearestSupport.distance, summary.decimals)})
            </span>
          </span>
        </span>
      )}

      {summary.nearestResistance && (
        <span className={cn("inline-flex shrink-0 items-center gap-1", (showEma || summary.nearestSupport) && "border-l border-border/70 pl-2.5")}>
          <span className="text-muted-foreground font-medium">{isVi ? "Trên" : "Res"}</span>
          <span className="font-semibold text-foreground">{summary.nearestResistance.label}</span>
          <span className="text-foreground/85">
            {summary.nearestResistance.price.toFixed(priceDigits)}{" "}
            <span className="text-muted-foreground">
              ({formatLevelDelta(summary.nearestResistance.distance, summary.decimals)})
            </span>
          </span>
        </span>
      )}

      {summary.mtfTotalCount !== undefined && summary.mtfBullCount !== undefined && (
        <span className={cn("inline-flex shrink-0 items-center gap-1 text-muted-foreground font-medium", (showEma || summary.nearestSupport || summary.nearestResistance) && "border-l border-border/70 pl-2.5")}>
          MTF
          <span className="font-semibold text-foreground">
            {summary.mtfBullCount}/{summary.mtfTotalCount}
          </span>
        </span>
      )}
    </div>
  );
});

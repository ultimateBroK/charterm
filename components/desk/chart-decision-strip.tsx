"use client";

import { memo, useRef } from "react";
import { cn } from "@/lib/utils";
import { useIndicatorPresence } from "@/components/desk/hud-position";
import {
  formatLevelDelta,
  type ChartDecisionSummary,
} from "@/lib/desk/chart-calm-mode";

export interface ChartDecisionStripProps {
  summary: ChartDecisionSummary | null;
  visible?: boolean;
  isVi: boolean;
  drawingRailOffset?: boolean;
  /** Extra vertical clearance above the 24px timeline marks lane ([S], [3], [R]). */
  hasTimelineMarks?: boolean;
  /** Hide EMA readout (e.g. when already visible on canvas in compact split mode). */
  hideEma?: boolean;
  /** Hide trailing MTF readout when the interactive MtfHud card is already visible. */
  hideMtf?: boolean;
  /** Collapse secondary Resistance label on narrow split panes to clear bottom-right HUD. */
  avoidRightHud?: boolean;
  className?: string;
}

export function isChartDecisionStripVisible(
  summary: ChartDecisionSummary | null,
  opts: { hideEma?: boolean; hideMtf?: boolean } = {},
): boolean {
  if (!summary) return false;
  const showEma = !opts.hideEma && summary.emaValue !== undefined;
  const showMtf =
    !opts.hideMtf &&
    summary.mtfTotalCount !== undefined &&
    summary.mtfBullCount !== undefined;
  return Boolean(
    showEma ||
      summary.nearestSupport !== null ||
      summary.nearestResistance !== null ||
      showMtf,
  );
}

export const ChartDecisionStrip = memo(function ChartDecisionStrip({
  summary,
  visible,
  isVi,
  drawingRailOffset = false,
  hasTimelineMarks = false,
  hideEma = false,
  hideMtf = false,
  avoidRightHud = false,
  className,
}: ChartDecisionStripProps) {
  const canShow =
    (visible ?? true) && isChartDecisionStripVisible(summary, { hideEma, hideMtf });
  const lastSummaryRef = useRef<ChartDecisionSummary | null>(canShow ? summary : null);
  if (canShow && summary) {
    lastSummaryRef.current = summary;
  }
  const { rendered, shown } = useIndicatorPresence(canShow, 180);
  const activeSummary = canShow ? summary : lastSummaryRef.current;

  if (!rendered || !activeSummary) {
    return null;
  }

  const showEma = !hideEma && activeSummary.emaValue !== undefined;
  const showMtf =
    !hideMtf &&
    activeSummary.mtfTotalCount !== undefined &&
    activeSummary.mtfBullCount !== undefined;
  const priceDigits =
    activeSummary.decimals >= 4 ? activeSummary.decimals : Math.min(activeSummary.decimals, 2);

  return (
    <div
      data-testid="chart-decision-strip"
      aria-hidden={!shown || undefined}
      className={cn(
        "pointer-events-none absolute left-1.5 z-[14] hidden max-w-[calc(100%-5rem)] items-center gap-x-2.5 overflow-hidden whitespace-nowrap rounded-lg border border-border-strong/70 bg-background/95 px-2.5 py-1.5 font-mono text-[10.5px] leading-none text-foreground tabular-nums shadow-none transition-[left,bottom,max-width,opacity,translate] duration-[200ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:inline-flex dark:border-white/[0.14] dark:bg-[#0d1117]/95",
        shown ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1.5",
        hasTimelineMarks
          ? "bottom-[calc(var(--aurora-time-scale-height,22px)+28px)]"
          : "bottom-[calc(var(--aurora-time-scale-height,22px)+6px)]",
        drawingRailOffset && "sm:left-[50px] sm:max-w-[calc(100%-12.5rem)]",
        className,
      )}
    >
      {showEma && activeSummary.emaValue !== undefined && (
        <span className="inline-flex shrink-0 items-center gap-1.5 text-foreground">
          <span
            className={cn(
              "size-1.5 rounded-full shrink-0",
              activeSummary.aboveEma ? "bg-success" : "bg-destructive",
            )}
            aria-hidden="true"
          />
          <span className="text-muted-foreground font-medium">
            {activeSummary.aboveEma ? ">" : "<"} EMA{activeSummary.emaPeriod ?? 89}
          </span>
          <span className="font-semibold text-foreground">{activeSummary.emaValue.toFixed(priceDigits)}</span>
        </span>
      )}

      {activeSummary.nearestSupport && (
        <span className={cn("inline-flex shrink-0 items-center gap-1", showEma && "border-l border-border/70 pl-2.5")}>
          <span className="text-muted-foreground font-medium">{isVi ? "Dưới" : "Sup"}</span>
          <span className="font-semibold text-foreground">{activeSummary.nearestSupport.label}</span>
          <span className="text-foreground/85">
            {activeSummary.nearestSupport.price.toFixed(priceDigits)}{" "}
            <span className="text-muted-foreground">
              ({formatLevelDelta(activeSummary.nearestSupport.distance, activeSummary.decimals)})
            </span>
          </span>
        </span>
      )}

      {activeSummary.nearestResistance && (
        <span
          className={cn(
            "shrink-0 items-center gap-1",
            avoidRightHud && activeSummary.nearestSupport
              ? "hidden @[680px]/pane:inline-flex"
              : "inline-flex",
            (showEma || activeSummary.nearestSupport) && "border-l border-border/70 pl-2.5",
          )}
        >
          <span className="text-muted-foreground font-medium">{isVi ? "Trên" : "Res"}</span>
          <span className="font-semibold text-foreground">{activeSummary.nearestResistance.label}</span>
          <span className="text-foreground/85">
            {activeSummary.nearestResistance.price.toFixed(priceDigits)}{" "}
            <span className="text-muted-foreground">
              ({formatLevelDelta(activeSummary.nearestResistance.distance, activeSummary.decimals)})
            </span>
          </span>
        </span>
      )}

      {showMtf && (
        <span className={cn("inline-flex shrink-0 items-center gap-1 text-muted-foreground font-medium", (showEma || activeSummary.nearestSupport || activeSummary.nearestResistance) && "border-l border-border/70 pl-2.5")}>
          MTF
          <span className="font-semibold text-foreground">
            {activeSummary.mtfBullCount}/{activeSummary.mtfTotalCount}
          </span>
        </span>
      )}
    </div>
  );
});

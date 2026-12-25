"use client";

import type { ReactNode } from "react";
import { Frame } from "@/components/panelui/frame";
import { RangeMeter, type RangeMeterColor } from "@/components/panelui/range-meter";
import { Stat } from "@/components/panelui/stat";
import { cn } from "@/lib/utils";

export interface StatBandCardMeterProps {
  /** Current reading rendered along the tick ruler. */
  value: number;
  /** Lower bound of the ruler. Defaults to 0. */
  min?: number;
  /** Upper bound of the ruler. Defaults to 100. */
  max?: number;
  /** Optional target/threshold diamond marker beneath the ruler. */
  marker?: number;
  /** Number of ticks on the ruler. */
  ticks?: number;
  /** Semantic color role for lit ticks and the floating value pill. */
  color?: RangeMeterColor;
  /** Formatter for the floating pill tag above the crest. */
  formatValue?: (value: number) => ReactNode;
  /** Screen-reader name for the meter. */
  label?: string;
  /** Screen-reader reading with unit. */
  valueText?: string;
  /** Start label under the left end of the ruler. */
  scaleStart?: ReactNode;
  /** End label under the right end of the ruler. */
  scaleEnd?: ReactNode;
  /** Optional interactive change handler. */
  onValueChange?: (value: number) => void;
  /** Step size when interactive. */
  step?: number;
}

export interface StatBandCardProps {
  /** Header title on the left of the outer muted band. */
  title: ReactNode;
  /** Optional trailing metadata or control on the right of the band header. */
  action?: ReactNode;
  /** Quiet label above the primary stat value. Omit when providing custom body children (e.g. Kpi). */
  label?: ReactNode;
  /** Primary metric value. Omit when providing custom body children (e.g. Kpi). */
  value?: ReactNode;
  /** Optional unit inline after the value. */
  unit?: ReactNode;
  /** Optional muted note under the stat value. */
  description?: ReactNode;
  /** Optional pill badge on the trailing side of the Stat row. */
  badge?: ReactNode;
  /** Optional semantic color class for the value. */
  valueClassName?: string;
  /** Optional className for the trailing Stat.Badge. */
  badgeClassName?: string;
  /** Optional RangeMeter ruler + scale beneath the stat row (use only for bounded readings with a threshold/scale). */
  meter?: StatBandCardMeterProps;
  /** Optional wrapper around the meter block (e.g. a PopoverTrigger). */
  wrapMeter?: (meterNode: ReactNode) => ReactNode;
  /** Body content inside Frame.Panel (e.g. Kpi, Kpi.Chart, Progress, Kpi.Group). */
  children?: ReactNode;
  /** Optional quiet footer row at the bottom of Frame.Panel. */
  footer?: ReactNode;
  /** Compact density for 4-column Bento dashboard rows. */
  compact?: boolean;
  /** Root Frame className. */
  className?: string;
  /** Inner Frame.Panel className. */
  panelClassName?: string;
  /** Aria-live region behavior on Stat. */
  "aria-live"?: "off" | "polite" | "assertive";
}

/**
 * Framed band stats card: outer muted tray (`Frame variant="band"`) with
 * header title/action around a bordered inner panel (`Frame.Panel`) that hosts
 * either a `Stat` + optional `RangeMeter`, or custom PanelUI `Kpi`/`Progress`/`Kpi.Group` bodies.
 */
export function StatBandCard({
  title,
  action,
  label,
  value,
  unit,
  description,
  badge,
  valueClassName,
  badgeClassName,
  meter,
  wrapMeter,
  children,
  footer,
  compact = false,
  className,
  panelClassName,
  "aria-live": ariaLive,
}: StatBandCardProps) {
  const safeMin = meter?.min ?? 0;
  const rawMax = meter?.max ?? 100;
  const safeMax = Number.isFinite(rawMax) && rawMax > safeMin ? rawMax : safeMin + 100;
  const safeValue = Number.isFinite(meter?.value) ? (meter?.value as number) : safeMin;

  const hasStatRow = value !== undefined || label !== undefined;

  const meterBlock = meter ? (
    <div className={cn("mt-auto flex flex-col", compact ? "gap-1" : "gap-2")}>
      <RangeMeter
        min={safeMin}
        max={safeMax}
        value={safeValue}
        onValueChange={meter.onValueChange}
        step={meter.step}
        marker={meter.marker}
        ticks={meter.ticks ?? (compact ? 29 : 41)}
        color={meter.color ?? "primary"}
        size={compact ? "compact" : "default"}
        formatValue={meter.formatValue}
        label={meter.label}
        valueText={meter.valueText}
      />
      {meter.scaleStart !== undefined || meter.scaleEnd !== undefined ? (
        <RangeMeter.Scale
          start={meter.scaleStart ?? ""}
          end={meter.scaleEnd ?? ""}
          className={cn("font-mono tabular-nums", compact ? "text-[11px]" : "text-xs")}
        />
      ) : null}
    </div>
  ) : null;

  return (
    <Frame variant="band" className={cn("h-full min-w-0 flex flex-col", className)}>
      <Frame.Header className={cn("gap-2 shrink-0", compact ? "px-2.5 py-1" : "px-3 py-2")}>
        <Frame.Title className={cn("truncate", compact ? "text-xs font-medium" : "text-sm font-medium")}>
          {title}
        </Frame.Title>
        {action !== undefined && action !== null ? (
          <Frame.Action className={cn("shrink-0 truncate", compact ? "text-[11px]" : "text-sm")}>
            {action}
          </Frame.Action>
        ) : null}
      </Frame.Header>

      <Frame.Panel
        className={cn(
          "flex-1 min-w-0 flex flex-col justify-between",
          compact ? "p-2 sm:px-2.5 sm:py-2 gap-1.5" : "p-4 sm:p-5 gap-3.5",
          panelClassName,
        )}
      >
        {hasStatRow ? (
          <Stat aria-live={ariaLive} className="flex-wrap items-end gap-x-2 gap-y-1.5 min-w-0">
            <Stat.Content className="min-w-0 flex-1 gap-0.5">
              {label !== undefined ? (
                <Stat.Label className={cn("truncate", compact ? "text-xs" : "text-sm")}>
                  {label}
                </Stat.Label>
              ) : null}
              {value !== undefined ? (
                <Stat.Value
                  size={compact ? "sm" : "lg"}
                  className={cn(
                    "font-mono tabular-nums tracking-tight",
                    compact && "text-xl sm:text-2xl",
                    valueClassName,
                  )}
                >
                  {value}
                  {unit !== undefined && unit !== null ? <Stat.Unit>{unit}</Stat.Unit> : null}
                </Stat.Value>
              ) : null}
              {description ? (
                <div className="text-[11px] text-muted-foreground leading-snug truncate pt-0.5">
                  {description}
                </div>
              ) : null}
            </Stat.Content>

            {badge !== undefined && badge !== null ? (
              <Stat.Badge
                className={cn(
                  "shrink-0 max-w-full truncate",
                  compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs",
                  badgeClassName,
                )}
              >
                {badge}
              </Stat.Badge>
            ) : null}
          </Stat>
        ) : null}

        {meterBlock ? (wrapMeter ? wrapMeter(meterBlock) : meterBlock) : null}

        {children}

        {footer ? (
          <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-border/50 pt-1 text-[11px] text-muted-foreground tabular-nums">
            {footer}
          </div>
        ) : null}
      </Frame.Panel>
    </Frame>
  );
}

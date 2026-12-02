import type * as React from "react";
import {
  BoxesIcon,
  TrendingUpIcon,
  TargetIcon,
  WavesIcon,
  CircleSlashIcon,
  LayersIcon,
  SlidersHorizontalIcon,
  ClockIcon,
  ActivityIcon,
  CalendarOffIcon,
  CrosshairIcon,
  CompassIcon,
  MagnetIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { IndicatorPresetId, IndicatorKey } from "@/lib/desk/indicator-profiles";

export type IndicatorPreset = IndicatorPresetId | "custom";

export function renderPresetIcon(preset: IndicatorPreset | string, className = "size-3.5"): React.ReactNode {
  switch (preset) {
    case "trend_mtf":
      return <TrendingUpIcon className={cn(className, "text-warn")} />;
    case "trend_pullback":
      return <CrosshairIcon className={cn(className, "text-bull")} />;
    case "sweep_reversal":
      return <MagnetIcon className={cn(className, "text-bear")} />;
    case "range_reversion":
      return <WavesIcon className={cn(className, "text-info")} />;
    case "smc_pro":
      return <CompassIcon className={cn(className, "text-primary")} />;
    case "clean":
      return <CircleSlashIcon className={cn(className, "text-muted-foreground")} />;
    default:
      return <SlidersHorizontalIcon className={cn(className, "text-primary")} />;
  }
}

export function renderIndicatorIcon(key: IndicatorKey | string, className = "size-3.5"): React.ReactNode {
  switch (key) {
    case "ob":
      return <BoxesIcon className={className} />;
    case "liq":
      return <MagnetIcon className={className} />;
    case "htf":
      return <TargetIcon className={className} />;
    case "kz":
      return <ClockIcon className={className} />;
    case "ema":
      return <TrendingUpIcon className={className} />;
    case "mtf_dash":
      return <ActivityIcon className={className} />;
    case "vwap":
      return <WavesIcon className={className} />;
    case "breaks":
      return <CalendarOffIcon className={className} />;
    case "pp":
      return <CrosshairIcon className={className} />;
    default:
      return <LayersIcon className={className} />;
  }
}

export function PresetIconBadge({
  preset,
  isSelected = false,
  className,
}: {
  preset: IndicatorPreset | string;
  isSelected?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex size-6 items-center justify-center rounded-lg shadow-2xs shrink-0 transition-colors",
        isSelected
          ? "bg-primary/20 text-primary"
          : "bg-background/80 text-muted-foreground group-hover:text-foreground",
        className,
      )}
    >
      {renderPresetIcon(preset, "size-3.5")}
    </span>
  );
}

export function IndicatorIconBadge({
  indicatorKey,
  color,
  className,
}: {
  indicatorKey: IndicatorKey | string;
  color?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex size-7 items-center justify-center rounded-lg shrink-0 border shadow-2xs",
        className,
      )}
      style={
        color
          ? {
              backgroundColor: `${color}18`,
              borderColor: `${color}38`,
              color: color,
            }
          : undefined
      }
    >
      {renderIndicatorIcon(indicatorKey, "size-3.5")}
    </span>
  );
}

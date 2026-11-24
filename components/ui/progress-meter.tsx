import * as React from "react";
import { Progress, type ProgressColor } from "@/components/panelui/progress";
import { cn } from "@/lib/utils";

export type ProgressMeterTone =
  | "bull"
  | "bear"
  | "primary"
  | "warn"
  | "info"
  | "muted";

export interface ProgressSegment {
  value: number; // percentage (0-100)
  tone?: ProgressMeterTone;
  className?: string;
  label?: string;
}

export interface ProgressMeterProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "color"> {
  value?: number; // 0 to 100
  max?: number;
  tone?: ProgressMeterTone;
  segments?: ProgressSegment[];
  size?: "xs" | "sm" | "md";
  /** Kept for caller compatibility. PanelUI progress bars stay flat without neon glow. */
  showGlow?: boolean;
}

const TONE_TO_COLOR: Record<ProgressMeterTone, ProgressColor> = {
  bull: "success",
  bear: "destructive",
  primary: "primary",
  warn: "warning",
  info: "info",
  muted: "muted",
};

const TONE_CLASSES: Record<ProgressMeterTone, string> = {
  bull: "bg-bull",
  bear: "bg-bear",
  primary: "bg-primary",
  warn: "bg-warn",
  info: "bg-info",
  muted: "bg-muted-foreground/60",
};

/** Adapter bridging legacy `ProgressMeter` tone/segment callers onto PanelUI `Progress`. */
export function ProgressMeter({
  value,
  max = 100,
  tone = "primary",
  segments,
  size = "sm",
  showGlow: _showGlow,
  className,
  ...props
}: ProgressMeterProps) {
  if (segments && segments.length > 0) {
    return (
      <Progress
        size={size}
        color={TONE_TO_COLOR[tone]}
        className={className}
        segments={segments.map((seg) => {
          const segTone = seg.tone ?? "primary";
          return {
            value: seg.value,
            color: TONE_TO_COLOR[segTone],
            label: seg.label,
            className: cn(TONE_CLASSES[segTone], seg.className),
          };
        })}
        {...props}
      />
    );
  }

  return (
    <Progress
      value={value ?? 0}
      maxValue={max}
      size={size}
      color={TONE_TO_COLOR[tone]}
      className={className}
      indicatorClassName={TONE_CLASSES[tone]}
      {...props}
    />
  );
}

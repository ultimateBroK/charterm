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

const GLOW_CLASSES: Partial<Record<ProgressMeterTone, string>> = {
  bull: "shadow-[0_0_6px_rgba(16,185,129,0.5)]",
  bear: "shadow-[0_0_6px_rgba(244,63,94,0.5)]",
  primary: "shadow-[0_0_6px_rgba(59,130,246,0.5)]",
  info: "shadow-[0_0_6px_rgba(6,182,212,0.5)]",
  warn: "shadow-[0_0_6px_rgba(245,158,11,0.5)]",
};

/** Adapter bridging legacy `ProgressMeter` tone/segment callers onto PanelUI `Progress`. */
export function ProgressMeter({
  value,
  max = 100,
  tone = "primary",
  segments,
  size = "sm",
  showGlow = false,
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
            className: cn(
              TONE_CLASSES[segTone],
              showGlow && GLOW_CLASSES[segTone],
              seg.className,
            ),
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
      indicatorClassName={cn(
        TONE_CLASSES[tone],
        showGlow && GLOW_CLASSES[tone],
      )}
      {...props}
    />
  );
}

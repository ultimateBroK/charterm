import * as React from "react";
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

export interface ProgressMeterProps extends React.HTMLAttributes<HTMLDivElement> {
  value?: number; // 0 to 100
  max?: number;
  tone?: ProgressMeterTone;
  segments?: ProgressSegment[];
  size?: "xs" | "sm" | "md";
  showGlow?: boolean;
}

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
  const heightClass = {
    xs: "h-1",
    sm: "h-1.5",
    md: "h-2",
  }[size];

  if (segments && segments.length > 0) {
    return (
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        className={cn(
          "w-full bg-secondary/50 rounded-full overflow-hidden flex border border-border/25",
          heightClass,
          className,
        )}
        {...props}
      >
        {segments.map((seg, idx) => {
          const segTone = seg.tone ?? "primary";
          const widthPct = Math.max(0, Math.min(seg.value, 100));
          if (widthPct <= 0) return null;

          return (
            <div
              key={idx}
              title={seg.label}
              className={cn(
                "h-full transition-all duration-300",
                TONE_CLASSES[segTone],
                showGlow && GLOW_CLASSES[segTone],
                seg.className,
              )}
              style={{ width: `${widthPct}%` }}
            />
          );
        })}
      </div>
    );
  }

  const normalizedPct =
    value != null ? Math.max(0, Math.min((value / max) * 100, 100)) : 0;

  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(normalizedPct)}
      aria-valuemin={0}
      aria-valuemax={max}
      className={cn(
        "w-full bg-secondary/50 rounded-full overflow-hidden border border-border/25",
        heightClass,
        className,
      )}
      {...props}
    >
      <div
        className={cn(
          "h-full rounded-full transition-all duration-300",
          TONE_CLASSES[tone],
          showGlow && GLOW_CLASSES[tone],
        )}
        style={{ width: `${normalizedPct}%` }}
      />
    </div>
  );
}

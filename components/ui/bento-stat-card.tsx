import * as React from "react";
import { cn } from "@/lib/utils";

export type BentoTone = "bull" | "bear" | "primary" | "warn" | "info" | "neutral";

export interface BentoDelta {
  value: number;
  isPercent?: boolean;
  unit?: string;
  label?: string;
}

export interface BentoStatCardProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  title: React.ReactNode;
  value: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  badge?: React.ReactNode;
  delta?: BentoDelta;
  sparkline?: React.ReactNode;
  subValue?: React.ReactNode;
  progress?: React.ReactNode;
  footer?: React.ReactNode;
  tone?: BentoTone;
  variant?: "glass" | "solid" | "compact";
}

const TONE_CONTAINER_CLASSES: Record<BentoTone, string> = {
  bull: "border-bull/40 bg-gradient-to-br from-bull/[0.08] to-transparent hover:border-bull/60",
  bear: "border-bear/40 bg-gradient-to-br from-bear/[0.08] to-transparent hover:border-bear/60",
  primary: "border-border hover:border-primary/45",
  info: "border-border hover:border-info/45",
  warn: "border-border hover:border-warn/45",
  neutral: "border-border hover:border-foreground/25",
};

const TONE_ICON_CLASSES: Record<BentoTone, string> = {
  bull: "bg-bull/15 text-bull",
  bear: "bg-bear/15 text-bear",
  primary: "bg-primary/15 text-primary",
  info: "bg-info/15 text-info",
  warn: "bg-warn/15 text-warn",
  neutral: "bg-muted text-muted-foreground",
};

export function BentoStatCard({
  title,
  value,
  icon: Icon,
  badge,
  delta,
  sparkline,
  subValue,
  progress,
  footer,
  tone = "neutral",
  variant = "glass",
  className,
  children,
  ...props
}: BentoStatCardProps) {
  const isCompact = variant === "compact";

  return (
    <div
      data-slot="bento-stat-card"
      className={cn(
        "glass-surface relative overflow-hidden rounded-xl border p-3 sm:p-3.5 shadow-[var(--glass-hairline-specular)] transition-all duration-200 flex flex-col justify-between group",
        TONE_CONTAINER_CLASSES[tone],
        isCompact && "p-2.5 sm:p-3",
        className,
      )}
      {...props}
    >
      {/* 1. Header (Icon, Title, Badge / Delta) */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <div className="flex items-center gap-2 min-w-0">
          {Icon && (
            <div
              className={cn(
                "size-6 rounded-md flex items-center justify-center shrink-0",
                TONE_ICON_CLASSES[tone],
              )}
            >
              <Icon className="size-3.5" />
            </div>
          )}
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground sm:truncate">
            {title}
          </span>
        </div>

        {badge ? (
          badge
        ) : delta ? (
          <span
            className={cn(
              "text-xs font-sans tabular-nums font-semibold px-2 py-0.5 rounded shrink-0",
              delta.value >= 0 ? "bg-bull/15 text-bull" : "bg-bear/15 text-bear",
            )}
          >
            {`${delta.value >= 0 ? "+" : ""}${delta.value.toFixed(delta.isPercent ? 1 : 2)}${delta.unit ? delta.unit : delta.isPercent ? "%" : ""}${delta.label ? ` ${delta.label}` : ""}`}
          </span>
        ) : null}
      </div>
      {/* 2. Main Value & Right-side content (Sparkline / SubValue) */}
      <div className={cn("mt-2 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1", isCompact && "mt-1.5")}>
        <div
          className={cn(
            "text-2xl sm:text-3xl font-semibold sm:font-bold font-sans tracking-tight tabular-nums leading-tight sm:truncate",
            isCompact && "text-lg sm:text-2xl",
          )}
        >
          {value}
        </div>
        {sparkline ? (
          <div className={cn("h-8 w-24 shrink-0 overflow-hidden opacity-85 group-hover:opacity-100 transition-opacity", isCompact && "h-6 w-20")}>
            {sparkline}
          </div>
        ) : subValue ? (
          <div className="text-right shrink-0">{subValue}</div>
        ) : null}
      </div>
      {progress && (
        <div className={cn("mt-2.5 flex flex-col justify-center border-t border-border/25 pt-2", isCompact && "mt-1.5 pt-1.5")}>
          {progress}
        </div>
      )}

      {/* 4. Footer */}
      {footer && (
        <div className={cn("mt-2.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs border-t border-border/25 pt-2 text-muted-foreground font-sans tabular-nums", isCompact && "mt-1.5 pt-1.5 text-[11px] sm:text-xs")}>
          {footer}
        </div>
      )}

      {children}
    </div>
  );
}

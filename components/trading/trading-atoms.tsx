import * as React from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCurrency, formatPercentage } from "@/lib/common/formatting";
import { RollingNumber } from "@/components/panelui/rolling-number";

// 1. Direction Badge

export type DirectionType = "BUY" | "SELL" | "LONG" | "SHORT" | string;

export interface DirectionBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  type: DirectionType;
  variant?: "subtle" | "solid" | "outline";
  size?: "xs" | "sm" | "md";
  dot?: boolean;
}

export function DirectionBadge({
  type,
  variant = "subtle",
  size = "sm",
  dot = false,
  className,
  ...props
}: DirectionBadgeProps) {
  const normalized = (type ?? "").trim().toUpperCase();
  const isBull = normalized === "BUY" || normalized === "LONG";
  const isBear = normalized === "SELL" || normalized === "SHORT";

  const sizeClasses = {
    xs: "text-[10px] px-1.5 py-0.5 gap-1 rounded tracking-wider",
    sm: "text-xs px-2 py-0.5 gap-1.5 rounded-md tracking-wide",
    md: "text-sm px-2.5 py-1 gap-2 rounded-md tracking-wide",
  }[size];

  const variantClasses = isBull
    ? {
        subtle: "bg-bull/15 text-bull border border-bull/20",
        solid: "bg-bull text-bull-foreground font-semibold border border-transparent shadow-xs",
        outline: "bg-transparent text-bull border border-bull/40",
      }[variant]
    : isBear
      ? {
          subtle: "bg-bear/15 text-bear border border-bear/20",
          solid: "bg-bear text-bear-foreground font-semibold border border-transparent shadow-xs",
          outline: "bg-transparent text-bear border border-bear/40",
        }[variant]
      : {
          subtle: "bg-muted text-muted-foreground border border-border",
          solid: "bg-secondary text-secondary-foreground border border-transparent",
          outline: "bg-transparent text-muted-foreground border border-border",
        }[variant];

  return (
    <span
      role="status"
      className={cn(
        "inline-flex items-center font-mono font-bold uppercase select-none transition-colors",
        sizeClasses,
        variantClasses,
        className,
      )}
      {...props}
    >
      {dot && (
        <span
          className={cn(
            "rounded-full shrink-0 animate-pulse",
            size === "xs" ? "size-1" : "size-1.5",
            isBull ? "bg-bull" : isBear ? "bg-bear" : "bg-muted-foreground",
          )}
        />
      )}
      <span>{normalized || "--"}</span>
    </span>
  );
}

// 2. PnL Display

export interface PnlDisplayProps extends React.HTMLAttributes<HTMLSpanElement> {
  value: number | null | undefined;
  percent?: number | null;
  currency?: string;
  showSign?: boolean;
  showIcon?: boolean;
  animated?: boolean;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  decimals?: number;
  roundWhole?: boolean;
  neutralThreshold?: number;
}

export function PnlDisplay({
  value,
  percent,
  currency = "$",
  showSign = true,
  showIcon = false,
  animated = false,
  size = "md",
  decimals = 2,
  roundWhole = false,
  neutralThreshold = 0.0001,
  className,
  ...props
}: PnlDisplayProps) {
  const numericValue = value ?? 0;
  const isPositive = numericValue > neutralThreshold;
  const isNegative = numericValue < -neutralThreshold;
  const isZero = !isPositive && !isNegative;

  const colorClass = isPositive
    ? "text-bull"
    : isNegative
      ? "text-bear"
      : "text-muted-foreground";

  const sizeClass = {
    xs: "text-xs",
    sm: "text-sm",
    md: "text-base font-medium",
    lg: "text-lg font-semibold",
    xl: "text-2xl font-bold tracking-tight",
  }[size];

  const effectiveDecimals = roundWhole ? 0 : decimals;
  const formattedMoney = formatCurrency(numericValue, {
    currencySymbol: currency,
    showSign,
    decimals,
    roundWhole,
  });

  const IconComponent = isPositive
    ? TrendingUp
    : isNegative
      ? TrendingDown
      : Minus;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 font-mono tabular-nums tracking-tight select-none",
        colorClass,
        sizeClass,
        className,
      )}
      {...props}
    >
      {showIcon && (
        <IconComponent
          className={cn(
            "shrink-0",
            size === "xs" || size === "sm"
              ? "size-3.5"
              : size === "md"
                ? "size-4"
                : size === "lg"
                  ? "size-5"
                  : "size-6",
          )}
        />
      )}
      {animated && currency === "$" ? (
        <RollingNumber
          value={numericValue}
          format={{
            style: "currency",
            currency: "USD",
            signDisplay: showSign ? "exceptZero" : "auto",
            minimumFractionDigits: effectiveDecimals,
            maximumFractionDigits: effectiveDecimals,
          }}
        />
      ) : (
        <span>{formattedMoney}</span>
      )}
      {percent != null && isFinite(percent) && (
        <span className="text-[0.8em] opacity-80 font-normal">
          {`(${formatPercentage(percent, { showSign: true, decimals: 2 })})`}
        </span>
      )}
    </span>
  );
}

// 3. Volume Display

import { formatProprQuantity } from "@/lib/propr/volume-unit";

export interface VolumeDisplayProps extends React.HTMLAttributes<HTMLSpanElement> {
  volume: number | null | undefined;
  unit?: "L" | "Lot" | "lots" | "none" | (string & {});
  animated?: boolean;
  trimZeros?: boolean;
  size?: "xs" | "sm" | "md";
  decimals?: number;
}

export function VolumeDisplay({
  volume,
  unit = "L",
  animated = false,
  trimZeros,
  size = "sm",
  decimals = 2,
  className,
  ...props
}: VolumeDisplayProps) {
  const num = volume ?? 0;
  const sizeClass = {
    xs: "text-[11px]",
    sm: "text-xs",
    md: "text-sm font-medium",
  }[size];

  const isMt5LotUnit = unit === "L" || unit === "Lot" || unit === "lots";
  const shouldTrim = trimZeros ?? (!isMt5LotUnit && unit !== "none");
  const unitLabel = unit === "none" ? "" : unit === "L" ? "L" : ` ${unit}`;

  return (
    <span
      className={cn(
        "inline-flex items-baseline font-mono tabular-nums tracking-tight text-foreground/90 select-none",
        sizeClass,
        className,
      )}
      {...props}
    >
      {animated ? (
        <RollingNumber
          value={num}
          format={
            shouldTrim
              ? { minimumFractionDigits: 0, maximumFractionDigits: Math.max(decimals, 4), useGrouping: false }
              : { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: false }
          }
        />
      ) : (
        <span>{shouldTrim ? formatProprQuantity(num, Math.max(decimals, 4)) : num.toFixed(decimals)}</span>
      )}
      {unitLabel && (
        <span className="text-[0.85em] text-muted-foreground ml-0.5 font-sans font-normal">
          {unitLabel}
        </span>
      )}
    </span>
  );
}

// 4. Pip Display

export interface PipDisplayProps extends React.HTMLAttributes<HTMLSpanElement> {
  pips: number | null | undefined;
  unit?: "pips" | "pts" | "p" | "none";
  showSign?: boolean;
  animated?: boolean;
  decimals?: number;
  tone?: "auto" | "bull" | "bear" | "neutral" | "muted";
  size?: "xs" | "sm" | "md" | "lg";
}

export function PipDisplay({
  pips,
  unit = "pips",
  showSign = true,
  animated = false,
  decimals = 1,
  tone = "auto",
  size = "sm",
  className,
  ...props
}: PipDisplayProps) {
  const val = pips ?? 0;
  const isPositive = val > 0.001;
  const isNegative = val < -0.001;

  const colorClass =
    tone === "auto"
      ? isPositive
        ? "text-bull"
        : isNegative
          ? "text-bear"
          : "text-muted-foreground"
      : tone === "bull"
        ? "text-bull"
        : tone === "bear"
          ? "text-bear"
          : tone === "neutral"
            ? "text-foreground"
            : "text-muted-foreground";

  const sign = showSign && isPositive ? "+" : "";
  const unitLabel = unit === "none" ? "" : unit === "p" ? "p" : ` ${unit}`;

  const sizeClass = {
    xs: "text-xs",
    sm: "text-sm",
    md: "text-base font-medium",
    lg: "text-lg font-semibold",
  }[size];

  return (
    <span
      className={cn(
        "inline-flex items-baseline font-mono tabular-nums tracking-tight select-none",
        colorClass,
        sizeClass,
        className,
      )}
      {...props}
    >
      {animated ? (
        <RollingNumber
          value={val}
          format={{
            signDisplay: showSign ? "exceptZero" : "auto",
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
          }}
        />
      ) : (
        <span>{`${sign}${val.toFixed(decimals)}`}</span>
      )}
      {unitLabel && (
        <span className="text-[0.85em] opacity-75 font-sans ml-0.5">
          {unitLabel}
        </span>
      )}
    </span>
  );
}

// 5. Metric Cell

export interface MetricCellProps extends React.HTMLAttributes<HTMLDivElement> {
  label: React.ReactNode;
  value: React.ReactNode;
  subValue?: React.ReactNode;
  tone?: "default" | "bull" | "bear" | "cyan" | "muted" | "warn";
  align?: "left" | "center" | "right";
}

export function MetricCell({
  label,
  value,
  subValue,
  tone = "default",
  align = "left",
  className,
  ...props
}: MetricCellProps) {
  const alignClass = {
    left: "items-start text-left",
    center: "items-center text-center",
    right: "items-end text-right",
  }[align];

  const toneClass = {
    default: "text-foreground",
    bull: "text-bull",
    bear: "text-bear",
    cyan: "text-primary",
    muted: "text-muted-foreground",
    warn: "text-warn",
  }[tone];

  return (
    <div className={cn("flex flex-col gap-0.5 select-none", alignClass, className)} {...props}>
      <span className="font-sans text-[10px] uppercase font-medium tracking-wider text-muted-foreground truncate max-w-full">
        {label}
      </span>
      <div className={cn("font-mono text-sm font-semibold tabular-nums tracking-tight truncate max-w-full", toneClass)}>
        {value}
      </div>
      {subValue && (
        <div className="text-[11px] font-mono text-muted-foreground/80 tabular-nums truncate max-w-full">
          {subValue}
        </div>
      )}
    </div>
  );
}

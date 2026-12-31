"use client";

import { memo } from "react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type ForexSnapshotProps = {
  symbol: string;
  label?: string;
  timeframe: string;
  from?: string;
  to?: string;
  bars: number;
  last: number;
  changePct: number;
  rangePct: number;
  volatilityPct: number;
  trend: "up" | "down" | "sideways";
  decimals?: number;
  cached?: boolean;
  className?: string;
  /**
   * `compact`: chat tools (follows --thread-max-width).
   * `desk`: full-width Analyze strip, denser chrome.
   */
  variant?: "compact" | "desk";
  /** Hide repeated symbol/timeframe/bar count when already shown in parent tool header. */
  hideMeta?: boolean;
};

function fmt(n: number, decimals: number) {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function shortDate(iso?: string) {
  if (!iso) return "";
  return iso.slice(0, 10);
}

/**
 * Compact metrics strip for forex tool results / Analyze desk.
 */
export const ForexSnapshot = memo(function ForexSnapshot({
  symbol,
  timeframe,
  from,
  to,
  bars,
  last,
  changePct,
  rangePct,
  volatilityPct,
  trend,
  decimals = 2,
  cached,
  className,
  variant = "compact",
  hideMeta = false,
}: ForexSnapshotProps) {
  const { t } = useI18n();
  const up = changePct >= 0;
  const rangeLabel =
    from && to
      ? `${shortDate(from)} → ${shortDate(to)}`
      : `${timeframe.toUpperCase()} (${bars} ${t.snapshot.bars})`;

  const isDesk = variant === "desk";

  const items: Array<{ k: string; v: React.ReactNode; accent?: boolean }> = [
    { k: t.snapshot.last, v: fmt(last, decimals) },
    {
      k: t.snapshot.chg,
      accent: true,
      v: (
        <span className={up ? "text-bull" : "text-bear"}>
          {up ? "+" : ""}
          {changePct.toFixed(2)}%
        </span>
      ),
    },
    { k: t.snapshot.range, v: `${rangePct.toFixed(2)}%` },
    { k: t.snapshot.vol, v: volatilityPct.toFixed(2) },
    {
      k: t.snapshot.trend,
      accent: true,
      v: (
        <span
          className={
            trend === "up"
              ? "text-bull"
              : trend === "down"
                ? "text-bear"
                : "text-muted-foreground"
          }
        >
          {trend === "up"
            ? t.trend.up
            : trend === "down"
              ? t.trend.down
              : t.trend.sideways}
        </span>
      ),
    },
  ];

  return (
    <div
      className={cn(
        "w-full",
        isDesk
          ? "glass-surface rounded-xl px-3 py-2.5 sm:px-4"
          : "border-b border-border/50 pb-2.5",
        className,
      )}
      data-slot="forex-snapshot"
    >
      {!hideMeta ? (
        <div className="mb-2 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-micro text-muted-foreground">
          <span className="font-semibold tracking-tight text-foreground">
            {symbol}
          </span>
          <span className="font-mono text-micro uppercase text-foreground/80">
            {timeframe}
          </span>
          <span className="tabular-nums">{rangeLabel}</span>
          <span className="tabular-nums">
            {bars} {t.snapshot.bars}
          </span>
          {cached ? (
            <span className="text-micro text-muted-foreground">
              {t.snapshot.cache}
            </span>
          ) : null}
        </div>
      ) : from && to ? (
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-micro text-muted-foreground tabular-nums">
          <span>{rangeLabel}</span>
          {cached ? <span>{t.snapshot.cache}</span> : null}
        </div>
      ) : null}

      <div
        className={cn(
          "grid gap-y-2",
          isDesk
            ? cn(
                "gap-x-0 divide-x divide-border/30 dark:divide-white/[0.05]",
                "grid-cols-3 sm:grid-cols-6",
              )
            : "grid-cols-2 gap-x-4 sm:grid-cols-5",
        )}
      >
        {items.map((it) => (
          <div
            key={it.k}
            className={cn(
              "min-w-0",
              isDesk && "px-2.5 first:pl-0 last:pr-0 sm:px-3",
            )}
          >
            <div className="text-micro font-medium text-muted-foreground">
              {it.k}
            </div>
            <div
              className={cn(
                "mt-0.5 truncate tabular-nums tracking-tight",
                isDesk ? "text-[14px] font-semibold sm:text-[15px]" : "text-sm font-medium",
              )}
            >
              {it.v}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
});

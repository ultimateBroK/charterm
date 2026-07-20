"use client";

import Link from "next/link";

import type { DeskSnapshotRow } from "@/lib/desk";
import { DEFAULT_FOCUS_SYMBOL } from "@/lib/desk/defaults";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { MiniSparkline } from "./mini-sparkline";

function fmt(n: number, decimals: number) {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, {
    minimumFractionDigits: Math.min(decimals, 5),
    maximumFractionDigits: decimals,
  });
}

export function WatchlistTable({
  items,
  compact,
  className,
  highlightSymbol = DEFAULT_FOCUS_SYMBOL,
}: {
  items: DeskSnapshotRow[];
  compact?: boolean;
  className?: string;
  /** Soft highlight row (default XAUUSD) */
  highlightSymbol?: string;
}) {
  const { t } = useI18n();

  const trendText = (trend: string) => {
    if (trend === "up") return t.trend.up;
    if (trend === "down") return t.trend.down;
    if (trend === "sideways") return t.trend.sideways;
    return trend;
  };

  return (
    <div className={cn("desk-scroll-x", className)}>
      <table className="w-full min-w-[440px] text-left text-sm">
        <thead>
          <tr className="border-b border-border/40 text-[10px] tracking-[0.06em] text-muted-foreground uppercase dark:border-white/[0.05]">
            <th className="pb-2 pr-3 font-medium">{t.watchlist.colSymbol}</th>
            <th className="pb-2 pr-3 font-medium">{t.watchlist.colLast}</th>
            <th className="pb-2 pr-3 font-medium">{t.watchlist.colChg}</th>
            {!compact ? (
              <th className="hidden pb-2 pr-3 font-medium sm:table-cell">
                {t.watchlist.colTrend}
              </th>
            ) : null}
            <th className="pb-2 font-medium">{t.watchlist.colSpark}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((row) => {
            const up = row.changePct >= 0;
            const dead = Boolean(row.error) || row.bars === 0;
            const focus = row.symbol === highlightSymbol;
            return (
              <tr
                key={row.symbol}
                className={cn(
                  "border-b border-border/20 transition-colors last:border-0 dark:border-white/[0.03]",
                  "hover:bg-emerald-500/[0.04]",
                  focus && "bg-emerald-500/[0.06]",
                )}
              >
                <td className="py-2 pr-3">
                  <Link
                    href={`/analyze?symbol=${row.symbol}&tf=${row.timeframe}`}
                    className="group flex min-h-9 flex-col justify-center touch-manipulation"
                  >
                    <span
                      className={cn(
                        "text-[13px] font-semibold tracking-tight group-hover:text-emerald-400",
                        focus && "text-emerald-300",
                      )}
                    >
                      {row.symbol}
                      {focus ? (
                        <span className="ml-1.5 text-[9px] font-medium tracking-wide text-emerald-500/80 uppercase">
                          {t.common.focus}
                        </span>
                      ) : null}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {row.label}
                    </span>
                  </Link>
                  {row.error ? (
                    <span className="mt-0.5 block max-w-[10rem] truncate text-[10px] text-destructive">
                      {row.error}
                    </span>
                  ) : null}
                </td>
                <td className="py-2 pr-3 font-mono text-[12px] tabular-nums text-foreground/90 sm:text-[13px]">
                  {dead ? "—" : fmt(row.last, row.decimals)}
                </td>
                <td
                  className={cn(
                    "py-2 pr-3 font-mono text-[12px] tabular-nums sm:text-[13px]",
                    dead
                      ? "text-muted-foreground"
                      : up
                        ? "text-emerald-400"
                        : "text-red-400",
                  )}
                >
                  {dead
                    ? "—"
                    : `${up ? "+" : ""}${row.changePct.toFixed(2)}%`}
                </td>
                {!compact ? (
                  <td className="hidden py-2 pr-3 text-[12px] capitalize text-muted-foreground sm:table-cell">
                    {dead ? "—" : trendText(row.trend)}
                  </td>
                ) : null}
                <td className="py-2">
                  <MiniSparkline
                    values={row.spark}
                    positive={dead ? undefined : up}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

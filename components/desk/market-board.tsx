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

/** Dense row list — fills the card, no leftover tile gaps. */
export function MarketBoard({
  items,
  highlightSymbol = DEFAULT_FOCUS_SYMBOL,
  className,
}: {
  items: DeskSnapshotRow[];
  highlightSymbol?: string;
  className?: string;
}) {
  const { t } = useI18n();

  const sorted = [...items].sort((a, b) => {
    if (a.symbol === highlightSymbol) return -1;
    if (b.symbol === highlightSymbol) return 1;
    return 0; // keep watchlist order otherwise
  });

  return (
    <ul className={cn("divide-y divide-border/30 dark:divide-white/[0.04]", className)}>
      {sorted.map((row) => {
        const up = row.changePct >= 0;
        const dead = Boolean(row.error) || row.bars === 0;
        const focus = row.symbol === highlightSymbol;

        return (
          <li key={row.symbol}>
            <Link
              href={`/analyze?symbol=${row.symbol}&tf=${row.timeframe}`}
              className={cn(
                "flex items-center gap-3 px-2 py-3 transition-colors touch-manipulation sm:py-3.5 rounded-lg",
                "hover:bg-accent/40",
                focus && "bg-primary/5 dark:bg-primary/10",
              )}
            >
              <div className="min-w-0 w-[5.5rem] shrink-0 sm:w-28">
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "font-mono text-[13px] font-semibold tracking-tight",
                      focus && "text-primary font-bold",
                    )}
                  >
                    {row.symbol}
                  </span>
                  {focus ? (
                    <span className="hidden text-[9px] font-bold text-primary uppercase sm:inline bg-primary/15 px-1 py-0.5 rounded">
                      {t.common.focus}
                    </span>
                  ) : null}
                </div>
                <p className="truncate text-[10px] text-muted-foreground font-medium">
                  {row.label}
                </p>
              </div>

              <div className="min-w-0 flex-1 px-1 sm:px-3">
                <MiniSparkline
                  values={row.spark}
                  positive={dead ? undefined : up}
                  className="h-11 w-full max-w-none"
                  width={200}
                  height={44}
                  strokeWidth={2}
                  fill
                />
              </div>

              <div className="w-[4.75rem] shrink-0 text-right sm:w-24">
                <div className="font-mono text-[13px] font-semibold tabular-nums">
                  {dead ? "—" : fmt(row.last, row.decimals)}
                </div>
                <div
                  className={cn(
                    "font-mono text-[11px] font-medium tabular-nums",
                    dead
                      ? "text-muted-foreground"
                      : up
                        ? "text-bull"
                        : "text-bear",
                  )}
                >
                  {dead
                    ? "—"
                    : `${up ? "+" : ""}${row.changePct.toFixed(2)}%`}
                </div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

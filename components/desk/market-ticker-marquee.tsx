"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowDownRightIcon, ArrowUpRightIcon, SparklesIcon } from "lucide-react";

import type { DeskSnapshotRow } from "@/lib/desk";
import { cn } from "@/lib/utils";
import { MiniSparkline } from "./mini-sparkline";

function fmt(n: number, decimals: number) {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, {
    minimumFractionDigits: Math.min(decimals, 2),
    maximumFractionDigits: decimals,
  });
}

export function MarketTickerMarquee({
  items,
  className,
}: {
  items?: DeskSnapshotRow[];
  className?: string;
}) {
  const displayItems = useMemo(() => {
    if (!items?.length) return [];
    return items.filter((i) => !i.error && i.bars > 0);
  }, [items]);

  if (!displayItems.length) return null;

  // Duplicate for continuous smooth loop / scrolling
  const tickerList = [...displayItems, ...displayItems];

  return (
    <div
      className={cn(
        "glass-surface relative flex w-full items-center overflow-hidden rounded-2xl py-1.5",
        className,
      )}
    >
      {/* Left fixed badge */}
      <div className="z-10 flex shrink-0 items-center gap-1.5 border-r glass-hairline bg-card/70 px-2.5 py-0.5 text-[10px] font-bold text-primary shadow-xs">
        <SparklesIcon className="size-3 text-primary animate-pulse" />
        <span className="hidden uppercase tracking-wider sm:inline">LIVE</span>
      </div>

      {/* Marquee track */}
      <div className="flex w-full overflow-x-auto no-scrollbar scroll-smooth">
        <div className="flex shrink-0 items-center gap-4 px-3">
          {tickerList.map((item, idx) => {
            const up = item.changePct >= 0;
            return (
              <Link
                key={`${item.symbol}-${idx}`}
                href={`/analyze?symbol=${item.symbol}&tf=${item.timeframe}`}
                className={cn(
                  "group flex shrink-0 items-center gap-2 rounded-lg px-2 py-0.5 transition-all",
                  "hover:bg-accent/60 hover:text-foreground",
                )}
              >
                <span className="font-mono text-xs font-bold tracking-tight text-foreground/90 group-hover:text-primary transition-colors">
                  {item.symbol}
                </span>

                <span className="font-mono text-xs font-semibold tabular-nums text-foreground/80">
                  {fmt(item.last, item.decimals)}
                </span>

                <span
                  className={cn(
                    "inline-flex items-center font-mono text-[10px] font-bold tabular-nums px-1 py-0.2 rounded",
                    up ? "text-bull bg-bull/10" : "text-bear bg-bear/10",
                  )}
                >
                  {up ? (
                    <ArrowUpRightIcon className="size-2.5 mr-0.5 inline" />
                  ) : (
                    <ArrowDownRightIcon className="size-2.5 mr-0.5 inline" />
                  )}
                  {up ? "+" : ""}
                  {item.changePct.toFixed(2)}%
                </span>

                {item.spark?.length ? (
                  <div className="w-12 h-4 shrink-0 opacity-70 group-hover:opacity-100 transition-opacity">
                    <MiniSparkline
                      values={item.spark}
                      positive={up}
                      width={48}
                      height={16}
                      strokeWidth={1.5}
                      className="h-4 w-12"
                    />
                  </div>
                ) : null}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

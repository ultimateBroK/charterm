"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  SearchIcon,
  TrendingDownIcon,
  TrendingUpIcon,
} from "lucide-react";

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

type FilterTab = "all" | "movers" | "gainers" | "losers" | "forex" | "commodities";

/** Upgraded Dense row list with localized tab filters, search, and direction badges. */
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
  const [tab, setTab] = useState<FilterTab>("all");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    let list = [...items];

    if (search.trim()) {
      const q = search.trim().toUpperCase();
      list = list.filter(
        (i) =>
          i.symbol.toUpperCase().includes(q) ||
          (i.label && i.label.toUpperCase().includes(q)),
      );
    }

    if (tab === "movers") {
      list = list.sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct));
    } else if (tab === "gainers") {
      list = list.filter((i) => i.changePct > 0).sort((a, b) => b.changePct - a.changePct);
    } else if (tab === "losers") {
      list = list.filter((i) => i.changePct < 0).sort((a, b) => a.changePct - b.changePct);
    } else if (tab === "commodities") {
      list = list.filter((i) =>
        ["XAUUSD", "XAGUSD", "BTCUSD", "USOIL"].includes(i.symbol),
      );
    } else if (tab === "forex") {
      list = list.filter(
        (i) => !["XAUUSD", "XAGUSD", "BTCUSD", "USOIL"].includes(i.symbol),
      );
    }

    if (tab !== "movers" && tab !== "gainers" && tab !== "losers") {
      list.sort((a, b) => {
        if (a.symbol === highlightSymbol) return -1;
        if (b.symbol === highlightSymbol) return 1;
        return 0;
      });
    }

    return list;
  }, [items, tab, search, highlightSymbol]);

  return (
    <div className="flex flex-col">
      {/* Quick Filter Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b glass-hairline px-3 py-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: "all", label: t.common.all },
              { id: "movers", label: t.overview.topMovers },
              { id: "gainers", label: t.overview.gainers },
              { id: "losers", label: t.overview.losers },
              { id: "forex", label: t.overview.forex },
              { id: "commodities", label: t.overview.commodities },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={cn(
                "rounded-md px-2 py-0.5 font-medium transition-all cursor-pointer text-[10px] sm:text-[11px] sm:px-2.5 sm:py-1",
                tab === item.id
                  ? "bg-primary/15 text-primary font-bold shadow-xs"
                  : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative min-w-[120px] max-w-[160px] flex-1 sm:flex-initial">
          <SearchIcon className="absolute left-2 top-1/2 size-3 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search..."
            className="w-full rounded-md border glass-hairline bg-background/50 pl-6 pr-2 py-0.5 text-[10px] sm:text-[11px] placeholder:text-muted-foreground/60 focus:border-primary/50 focus:outline-none"
          />
        </div>
      </div>

      <ul className={cn("divide-y glass-hairline px-1 py-1", className)}>
        {filtered.map((row) => {
          const up = row.changePct >= 0;
          const dead = Boolean(row.error) || row.bars === 0;
          const focus = row.symbol === highlightSymbol;

          return (
            <li key={row.symbol}>
              <Link
                href={`/analyze?symbol=${row.symbol}&tf=${row.timeframe}`}
                className={cn(
                  "group flex items-center gap-3 px-2 py-2.5 transition-all touch-manipulation rounded-xl",
                  "hover:bg-accent/50",
                  focus && "bg-primary/5 dark:bg-primary/10 ring-1 ring-primary/25",
                )}
              >
                {/* Symbol & Label */}
                <div className="min-w-0 w-[5.5rem] shrink-0 sm:w-28">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={cn(
                        "font-mono text-[13px] font-bold tracking-tight group-hover:text-primary transition-colors",
                        focus && "text-primary",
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

                {/* Sparkline chart */}
                <div className="min-w-0 flex-1 px-1 sm:px-3">
                  <MiniSparkline
                    values={row.spark}
                    positive={dead ? undefined : up}
                    className="h-10 w-full max-w-none opacity-85 group-hover:opacity-100 transition-opacity"
                    width={200}
                    height={40}
                    strokeWidth={2}
                    fill
                  />
                </div>

                {/* Price & Direction % */}
                <div className="w-[5.25rem] shrink-0 text-right sm:w-28">
                  <div className="font-mono text-[13px] font-bold tabular-nums">
                    {dead ? "—" : fmt(row.last, row.decimals)}
                  </div>
                  <div className="mt-0.5 flex items-center justify-end gap-0.5">
                    <span
                      className={cn(
                        "inline-flex items-center font-mono text-[11px] font-bold tabular-nums px-1.5 py-0.5 rounded",
                        dead
                          ? "text-muted-foreground bg-muted/20"
                          : up
                            ? "text-bull bg-bull/12"
                            : "text-bear bg-bear/12",
                      )}
                    >
                      {!dead &&
                        (up ? (
                          <ArrowUpRightIcon className="size-3 mr-0.5 inline" />
                        ) : (
                          <ArrowDownRightIcon className="size-3 mr-0.5 inline" />
                        ))}
                      {dead ? "—" : `${up ? "+" : ""}${row.changePct.toFixed(2)}%`}
                    </span>
                  </div>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

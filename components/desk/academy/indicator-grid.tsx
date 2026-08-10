"use client";

import { useMemo, useState } from "react";
import { ChevronDownIcon, FilterIcon } from "lucide-react";

import type { Indicator, IndicatorCategory } from "@/lib/academy";
import { INDICATOR_CATEGORIES } from "@/lib/academy";
import { cn } from "@/lib/utils";

import { useL10n } from "./academy-utils";

const CATEGORY_LABEL: Record<IndicatorCategory, { en: string; vi: string }> = {
  trend: { en: "Trend", vi: "Xu hướng" },
  momentum: { en: "Momentum", vi: "Động lượng" },
  volatility: { en: "Volatility", vi: "Biến động" },
  volume: { en: "Volume", vi: "Khối lượng" },
};

const CATEGORY_BADGE: Record<IndicatorCategory, string> = {
  trend: "bg-sky-500/10 text-sky-600 dark:text-sky-400 ring-sky-500/25",
  momentum: "bg-amber-500/10 text-amber-600 dark:text-amber-400 ring-amber-500/25",
  volatility: "bg-violet-500/10 text-violet-600 dark:text-violet-400 ring-violet-500/25",
  volume: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-emerald-500/25",
};

type Filter = IndicatorCategory | "all";

const FILTERS: Filter[] = ["all", ...INDICATOR_CATEGORIES];

function FilterLabel({ f, t }: { f: Filter; t: { en: string; vi: string } }) {
  if (f === "all") return t;
  return CATEGORY_LABEL[f];
}

/**
 * Interactive indicator library: category filter chips + expandable detail.
 * `indicators` is injected by the block renderer (pure data from lib/academy).
 */
export function IndicatorGrid({
  indicators,
  preset = "all",
}: {
  indicators: Indicator[];
  preset?: Filter;
}) {
  const { pick } = useL10n();
  const [filter, setFilter] = useState<Filter>(preset);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const visible = useMemo(
    () => (filter === "all" ? indicators : indicators.filter((i) => i.category === filter)),
    [indicators, filter],
  );

  const toggle = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Filter chips */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter indicators">
        <FilterIcon className="size-3.5 text-muted-foreground/70" />
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold transition-colors",
              filter === f
                ? "bg-emerald-500 text-white shadow-sm"
                : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {pick(FilterLabel({ f, t: { en: "All", vi: "Tất cả" } }))}
          </button>
        ))}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {visible.map((ind) => {
          const isOpen = expanded.has(ind.id);
          return (
            <div
              key={ind.id}
              className={cn(
                "rounded-xl border transition-colors",
                isOpen
                  ? "border-emerald-500/30 bg-emerald-500/[0.04]"
                  : "border-border/40 bg-background/40 hover:border-border/70",
              )}
            >
              <button
                type="button"
                onClick={() => toggle(ind.id)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold">{pick(ind.name)}</span>
                  <span className="mt-0.5 block text-[11px] text-muted-foreground">{pick(ind.summary)}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold ring-1", CATEGORY_BADGE[ind.category])}>
                    {pick(CATEGORY_LABEL[ind.category])}
                  </span>
                  <ChevronDownIcon
                    className={cn("size-4 text-muted-foreground transition-transform duration-300 ease-out", isOpen && "rotate-180 text-emerald-500")}
                  />
                </span>
              </button>
              <div
                className={cn(
                  "grid transition-all duration-300 ease-in-out",
                  isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                )}
              >
                <div className="overflow-hidden">
                  <div className="border-t border-border/40 px-3.5 pb-3.5 pt-3 text-sm">
                    {ind.formula ? (
                      <div className="mb-2.5 rounded-lg border border-border/40 bg-background/60 px-3 py-2 font-mono text-[12px] leading-relaxed">
                        {pick(ind.formula)}
                      </div>
                    ) : null}
                    <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-500/90">
                      {pick({ en: "How to use", vi: "Cách dùng" })}
                    </div>
                    <p className="text-muted-foreground">{pick(ind.usage)}</p>
                    <div className="mb-1.5 mt-3 text-[11px] font-bold uppercase tracking-wider text-rose-500/90">
                      {pick({ en: "Watch out", vi: "Lưu ý" })}
                    </div>
                    <p className="text-muted-foreground">{pick(ind.caution)}</p>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        {visible.length === 0 ? (
          <p className="col-span-full px-1 py-4 text-center text-sm text-muted-foreground">
            {pick({ en: "No indicators in this category yet.", vi: "Chưa có chỉ báo nào trong nhóm này." })}
          </p>
        ) : null}
      </div>
    </div>
  );
}

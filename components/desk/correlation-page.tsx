"use client";

import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  MessageSquareIcon,
  RefreshCwIcon,
  SearchIcon,
  SlidersHorizontalIcon,
} from "lucide-react";

import { CorrelationPanel } from "@/components/desk/correlation-panel";
import { DeskLoadingState } from "@/components/ui/dot-matrix-loader";
import { Button } from "@/components/panelui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskCorrelationResponse } from "@/lib/desk/correlation";
import type { DeskCalendarEvent } from "@/lib/desk/types";
import {
  classifySymbol,
  listForexSymbols,
  type AssetClass,
} from "@/lib/forex/instruments";
import { localizeError, useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { DeskCard } from "./desk-card";
import { EmptyState } from "./empty-state";
import { PageHeader } from "./page-header";
const TIMEFRAMES = ["m5", "m15", "h1", "h2", "h4", "d1"] as const;
const LOOKBACK_OPTIONS = [7, 14, 30, 60, 90] as const;

type AssetCategoryFilter = "all" | AssetClass;

const BASKET_PRESETS: Array<{
  id: string;
  labelVi: string;
  labelEn: string;
  symbols: string[];
}> = [
  {
    id: "core",
    labelVi: "Cơ bản",
    labelEn: "Core 4",
    symbols: ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD"],
  },
  {
    id: "g7_gold",
    labelVi: "G7 + Vàng",
    labelEn: "G7 + Gold",
    symbols: ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD", "USDCAD"],
  },
  {
    id: "majors",
    labelVi: "Majors",
    labelEn: "Majors",
    symbols: ["EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD", "USDCHF"],
  },
  {
    id: "macro",
    labelVi: "Vàng",
    labelEn: "Gold",
    symbols: ["XAUUSD", "XAGUSD", "EURUSD", "USDJPY", "BTCUSD", "XTIUSD"],
  },
  {
    id: "crosses",
    labelVi: "Chéo JPY",
    labelEn: "JPY",
    symbols: ["EURJPY", "GBPJPY", "AUDJPY", "CADJPY", "EURGBP", "XAUUSD"],
  },
];

export function CorrelationPage({
  showHeader = false,
  refreshKey,
  todayEvents = [],
}: {
  showHeader?: boolean;
  refreshKey?: number;
  todayEvents?: DeskCalendarEvent[];
} = {}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const allSymbols: readonly string[] = listForexSymbols();
  const [picked, setPicked] = useState<string[]>(() => [
    "EURUSD",
    "GBPUSD",
    "USDJPY",
    "XAUUSD",
  ]);
  const [timeframe, setTimeframe] = useState<string>("h1");
  const [lookbackDays, setLookbackDays] =
    useState<(typeof LOOKBACK_OPTIONS)[number]>(30);
  const [assetCategory, setAssetCategory] =
    useState<AssetCategoryFilter>("all");
  const [symbolQuery, setSymbolQuery] = useState<string>("");
  const [pairPickerOpen, setPairPickerOpen] = useState(false);
  const symbolsParam = picked.join(",");
  const url =
    picked.length >= 2
      ? `/api/desk/correlation?symbols=${encodeURIComponent(symbolsParam)}&timeframe=${timeframe}&lookbackDays=${lookbackDays}`
      : null;

  const { data, error, loading, refetch } =
    useDeskFetch<DeskCorrelationResponse>(url);
  useEffect(() => {
    if (refreshKey !== undefined && refreshKey > 0) {
      void refetch();
    }
  }, [refreshKey, refetch]);

  const toggle = (s: string) => {
    setPicked((prev) => {
      if (prev.includes(s)) return prev.filter((x) => x !== s);
      if (prev.length >= 6) return prev;
      return [...prev, s];
    });
  };

  const visibleSymbols = useMemo(() => {
    const q = symbolQuery.trim().toUpperCase();
    return allSymbols.filter((s) => {
      if (assetCategory !== "all") {
        if (classifySymbol(s).assetClass !== assetCategory) return false;
      }
      if (q && !s.toUpperCase().includes(q)) return false;
      return true;
    });
  }, [allSymbols, assetCategory, symbolQuery]);

  const chatQ = `forex_correlation symbols ${picked.join(",")} timeframe ${timeframe} lookbackDays ${lookbackDays}`;

  return (
    <div className="flex flex-col lg:flex-1 lg:min-h-0 lg:h-full gap-2">
      {showHeader ? (
        <PageHeader
          title={t.correlation.title}
          description={t.correlation.description}
          actions={
            <>
              <div
                className="flex rounded-lg border border-border bg-card p-0.5"
                role="group"
                aria-label={t.common.timeframe}
              >
                {TIMEFRAMES.map((tf) => {
                  const active = timeframe === tf;
                  return (
                    <Button
                      key={tf}
                      variant="ghost"
                      size="sm"
                      onClick={() => setTimeframe(tf)}
                      className={cn(
                        "h-auto rounded-md px-2.5 py-1.5 font-mono text-[11px] font-semibold uppercase touch-manipulation",
                        active
                          ? "bg-primary/15 text-primary hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                          : "text-muted-foreground hover:not-disabled:text-foreground/80",
                      )}
                    >
                      {tf}
                    </Button>
                  );
                })}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={refetch}
                disabled={loading || picked.length < 2}
                className="h-8 border-border/60"
              >
                <RefreshCwIcon
                  className={cn("size-3.5", loading && "animate-spin")}
                  aria-hidden
                />
                <span className="hidden sm:inline">{t.common.refresh}</span>
              </Button>
              <Button
                size="sm"
                variant="secondary"
                className="h-8 bg-primary/15 text-primary hover:bg-primary/25"
                render={<Link to="/chat" search={{ q: chatQ }} />}
              >
                <MessageSquareIcon className="size-3.5" aria-hidden />
                <span className="hidden sm:inline">{t.common.chat}</span>
              </Button>
            </>
          }
        />
      ) : null}

      {/* SINGLE CONTROL ROW + MATRIX HERO WORKSTATION */}
      <DeskCard
        flush
        className="lg:flex-1 lg:min-h-0 min-h-[320px]"
        bodyClassName="flex flex-col lg:flex-1 lg:min-h-0 lg:overflow-hidden p-2.5 sm:p-3"
      >
        {/* Single Control Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2 mb-2.5 shrink-0">
          {/* Left: Basket Presets */}
          <div className="flex flex-wrap items-center gap-1 min-w-0">
            <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase shrink-0 mr-1">
              {isVi ? "Rổ" : "Basket"}:
            </span>
            {BASKET_PRESETS.map((preset) => {
              const validPreset = preset.symbols.filter((sym) =>
                allSymbols.includes(sym),
              );
              const isMatch =
                validPreset.length === picked.length &&
                validPreset.every((sym) => picked.includes(sym));
              return (
                <Button
                  key={preset.id}
                  variant="outline"
                  size="sm"
                  onClick={() => setPicked(validPreset)}
                  className={cn(
                    "h-auto rounded-md px-2 py-0.5 text-[11px] font-semibold touch-manipulation",
                    isMatch
                      ? "border-primary/60 bg-primary/10 text-primary hover:not-disabled:bg-primary/15 hover:not-disabled:text-primary"
                      : "border-border/60 bg-background text-muted-foreground hover:not-disabled:border-border hover:not-disabled:text-foreground",
                  )}
                >
                  {isVi ? preset.labelVi : preset.labelEn}
                </Button>
              );
            })}
          </div>

          {/* Right: Timeframe + Lookback + Search + Pair Picker Popover (4/6) */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <div
              className="flex items-center rounded-lg border border-border bg-background p-0.5"
              role="group"
              aria-label={t.common.timeframe}
            >
              {TIMEFRAMES.map((tf) => {
                const active = timeframe === tf;
                return (
                  <Button
                    key={tf}
                    variant="ghost"
                    size="sm"
                    onClick={() => setTimeframe(tf)}
                    className={cn(
                      "h-auto rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold uppercase touch-manipulation",
                      active
                        ? "bg-primary/15 text-primary hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                        : "text-muted-foreground hover:not-disabled:text-foreground",
                    )}
                  >
                    {tf}
                  </Button>
                );
              })}
            </div>

            <select
              aria-label={t.correlation.lookbackLabel}
              value={lookbackDays}
              onChange={(e) =>
                setLookbackDays(
                  Number(e.target.value) as (typeof LOOKBACK_OPTIONS)[number],
                )
              }
              className="h-7 rounded-md border border-border bg-background px-2 font-mono text-[11px] font-semibold text-foreground focus:outline-none focus:border-primary cursor-pointer"
            >
              {LOOKBACK_OPTIONS.map((days) => (
                <option key={days} value={days}>
                  {days}D
                </option>
              ))}
            </select>

            <Popover open={pairPickerOpen} onOpenChange={setPairPickerOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={isVi ? "Chọn cặp" : "Select Pairs"}
                  className="h-7 gap-1.5 border-primary/50 bg-background px-2.5 font-mono text-[11px] font-semibold tabular-nums text-primary hover:not-disabled:bg-primary/10 hover:not-disabled:text-primary"
                >
                  <SlidersHorizontalIcon className="size-3" />
                  <span>{isVi ? "Chọn cặp" : "Pairs"} · {picked.length}/6</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 sm:w-96 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-foreground">
                    {isVi ? "Chọn cặp" : "Select Pairs"}
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                    {picked.length}/6 · {t.correlation.maxPairs}
                  </span>
                </div>

                <div
                  className="flex flex-wrap items-center gap-1"
                  role="group"
                  aria-label={t.correlation.assetClassLabel}
                >
                  {(
                    [
                      { id: "all", label: t.correlation.allAssets },
                      { id: "forex", label: t.correlation.assetForex },
                      { id: "metal", label: t.correlation.assetMetal },
                      { id: "index", label: t.correlation.assetIndex },
                      { id: "commodity", label: t.correlation.assetCommodity },
                      { id: "crypto", label: t.correlation.assetCrypto },
                    ] as const
                  ).map((cat) => {
                    const active = assetCategory === cat.id;
                    return (
                      <Button
                        key={cat.id}
                        variant="outline"
                        size="sm"
                        onClick={() => setAssetCategory(cat.id)}
                        className={cn(
                          "h-auto rounded-md px-2 py-0.5 text-[11px] font-semibold",
                          active
                            ? "border-primary/60 bg-primary/10 text-primary hover:not-disabled:bg-primary/15 hover:not-disabled:text-primary"
                            : "border-border/60 bg-background text-muted-foreground hover:not-disabled:text-foreground",
                        )}
                      >
                        {cat.label}
                      </Button>
                    );
                  })}
                </div>

                <div className="relative">
                  <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                  <input
                    type="text"
                    value={symbolQuery}
                    onChange={(e) => setSymbolQuery(e.target.value)}
                    placeholder={t.correlation.searchSymbol}
                    aria-label={t.correlation.searchSymbol}
                    className="h-8 w-full rounded-md border border-border bg-background pl-8 pr-2 font-mono text-[11px] text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:border-primary"
                  />
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-4 gap-1 max-h-56 overflow-y-auto scrollbar-thin pr-0.5">
                  {visibleSymbols.map((s) => {
                    const on = picked.includes(s);
                    const atMax = !on && picked.length >= 6;
                    return (
                      <Button
                        key={s}
                        variant="outline"
                        size="sm"
                        disabled={atMax}
                        aria-pressed={on}
                        onClick={() => toggle(s)}
                        className={cn(
                          "h-7 rounded-md px-1.5 font-mono text-[11px] touch-manipulation",
                          on
                            ? "border-primary/60 bg-primary/10 text-primary font-bold hover:not-disabled:bg-primary/15 hover:not-disabled:text-primary"
                            : atMax
                              ? "border-transparent text-muted-foreground/50 opacity-50"
                              : "border-border/50 bg-background text-muted-foreground font-medium hover:not-disabled:border-border hover:not-disabled:text-foreground",
                        )}
                      >
                        {s}
                      </Button>
                    );
                  })}
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </div>

        {/* Matrix Hero Content */}
        <div className="flex flex-col flex-1 min-h-0">
          {picked.length < 2 ? (
            <EmptyState
              title={t.correlation.symbolsDesc}
              description={t.correlation.selectPairs}
              className="min-h-64 border-0 bg-transparent"
            />
          ) : error ? (
            <EmptyState
              title={t.correlation.failed}
              description={localizeError(error, locale)}
              chatQuery={chatQ}
              className="min-h-64 border-0 bg-transparent"
            />
          ) : loading && !data ? (
            <DeskLoadingState
              pattern="scan"
              label={t.correlation.computing}
              className="min-h-64 border-0 bg-transparent"
            />
          ) : data ? (
            <CorrelationPanel
              variant="desk"
              symbols={data.symbols}
              matrix={data.matrix}
              pairs={data.pairs}
              timeframe={data.timeframe}
              from={data.from}
              to={data.to}
              lookbackDays={lookbackDays}
              todayEvents={todayEvents}
              className="max-w-none flex-1 min-h-0"
            />
          ) : null}
        </div>
      </DeskCard>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useActiveScrollIntoView } from "@/hooks/use-active-scroll-into-view";
import { Link } from "@tanstack/react-router";
import {
  ChevronDownIcon,
  MessageSquareIcon,
  RefreshCwIcon,
  SearchIcon,
  SlidersHorizontalIcon,
} from "lucide-react";

import { CorrelationPanel } from "@/components/desk/correlation-panel";
import { Badge } from "@/components/panelui/badge";
import { DeskLoadingState } from "@/components/panelui/dot-matrix";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Micro } from "@/components/panelui/micro";
import { Spinner } from "@/components/panelui/spinner";
import { Frame } from "@/components/panelui/frame";
import {
  FROSTED_COCKPIT_ISLAND,
  FROSTED_PANEL_CHIP,
  FROSTED_PANEL_SUBCARD,
} from "@/components/panelui/frosted-surface";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/panelui/popover";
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
  upcomingHighEvents = [],
}: {
  showHeader?: boolean;
  refreshKey?: number;
  upcomingHighEvents?: DeskCalendarEvent[];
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
  const [mobileMatrixMode, setMobileMatrixMode] = useState(false);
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

  const chatQ = `market_compare mode correlation symbols ${picked.join(",")} timeframe ${timeframe} lookbackDays ${lookbackDays}`;
  const presets = BASKET_PRESETS.map((preset) => ({
    ...preset,
    symbols: preset.symbols.filter((symbol) => allSymbols.includes(symbol)),
  }));
  const currentPreset = presets.find((preset) =>
    preset.symbols.length === picked.length && preset.symbols.every((symbol) => picked.includes(symbol))
  );
  const basketStripRef = useRef<HTMLDivElement>(null);
  useActiveScrollIntoView(basketStripRef, {
    activeSelector: '[aria-pressed="true"]',
    axis: "horizontal",
    align: "center",
  });

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full overflow-hidden gap-2 md:gap-2.5">
      {showHeader ? (
        <PageHeader
          title={t.correlation.title}
          description={t.correlation.description}
          actions={
            <>
              <ButtonGroup aria-label={t.common.timeframe}>
                {TIMEFRAMES.map((tf) => {
                  const active = timeframe === tf;
                  return (
                    <Button
                      key={tf}
                      variant="ghost"
                      size="sm"
                      aria-pressed={active}
                      onClick={() => setTimeframe(tf)}
                      className="px-3 font-mono text-xs font-semibold uppercase touch-manipulation"
                    >
                      {tf}
                    </Button>
                  );
                })}
              </ButtonGroup>

              <ButtonGroup aria-label={t.common.refresh}>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={refetch}
                  disabled={loading || picked.length < 2}
                >
                  {loading ? (
                    <Spinner variant="dither" size="sm" aria-hidden="true" role={undefined} />
                  ) : (
                    <RefreshCwIcon className="size-3.5" aria-hidden />
                  )}
                  <span className="hidden sm:inline">{t.common.refresh}</span>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  render={<Link to="/chat" search={{ q: chatQ }} />}
                >
                  <MessageSquareIcon className="size-3.5" aria-hidden />
                  <span className="hidden sm:inline">{t.common.chat}</span>
                </Button>
              </ButtonGroup>
            </>
          }
        />
      ) : null}

      {/* OBSERVATORY CONTROL FRAME (Locked) */}
      <Frame data-macro-surface="true" className={cn("rounded-2xl shrink-0", FROSTED_COCKPIT_ISLAND)}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center sm:flex sm:flex-wrap sm:justify-between gap-1.5 sm:gap-2 px-3 py-2 sm:px-4">
          <select
            aria-label={isVi ? "Rổ tiền tệ" : "Basket presets"}
            value={currentPreset?.id ?? ""}
            onChange={(event) => {
              const preset = presets.find((item) => item.id === event.target.value);
              if (preset) setPicked(preset.symbols);
            }}
            className="sm:hidden h-9 w-full rounded-full bg-foreground/[0.06] px-3 text-xs font-medium focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="" disabled>{isVi ? "Tùy chọn" : "Custom"}</option>
            {presets.map((preset) => (
              <option key={preset.id} value={preset.id}>{isVi ? preset.labelVi : preset.labelEn}</option>
            ))}
          </select>
          <div
            ref={basketStripRef}
            role="group"
            aria-label={isVi ? "Rổ tiền tệ" : "Basket presets"}
            className="hidden sm:inline-flex items-center gap-0.5 rounded-full bg-foreground/[0.045] p-0.5 max-w-full overflow-x-auto scrollbar-none"
          >
            <span className="px-2.5 text-micro font-medium text-muted-foreground shrink-0">
              {isVi ? "Rổ" : "Basket"}
            </span>
            {presets.map((preset) => {
              const active = preset === currentPreset;
              return (
                <Button
                  key={preset.id}
                  variant="ghost"
                  size="sm"
                  aria-pressed={active}
                  onClick={() => setPicked(preset.symbols)}
                  className={cn(
                    "h-7 rounded-full px-2.5 text-xs font-semibold shrink-0 touch-manipulation transition-[color,background-color,box-shadow]",
                    active
                      ? "bg-foreground/[0.09] dark:bg-white/[0.14] text-foreground backdrop-blur-md shadow-[inset_0_0_0_1px_rgb(15_23_42/0.10)] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.16)] hover:bg-foreground/[0.12] dark:hover:bg-white/[0.17] hover:text-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-transparent",
                  )}
                >
                  {isVi ? preset.labelVi : preset.labelEn}
                </Button>
              );
            })}
          </div>

          {/* Right: Timeframe + Lookback + Pair Picker Popover */}
          <div className="contents sm:flex sm:flex-wrap sm:items-center sm:justify-end sm:gap-2 min-w-0">
            <Micro
              size="compact"
              className="h-9 sm:h-8 max-sm:row-start-2 max-sm:w-full max-sm:justify-center rounded-full bg-foreground/[0.045] px-0.5 shadow-none ring-0"
            >
              <Micro.Segments
                aria-label={t.common.timeframe}
                value={timeframe}
                onValueChange={(next) => setTimeframe(next)}
                className="h-8 sm:h-7 font-mono [&>span]:rounded-full"
              >
                {TIMEFRAMES.map((tf) => (
                  <Micro.Segment
                    key={tf}
                    value={tf}
                    className="px-1.5 sm:px-2.5 text-micro sm:text-xs font-semibold uppercase rounded-full touch-manipulation cursor-pointer"
                  >
                    {tf}
                  </Micro.Segment>
                ))}
              </Micro.Segments>
            </Micro>

            <div className="contents sm:flex sm:items-center sm:gap-1.5 shrink-0">
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t.correlation.lookbackLabel}
                    className="h-9 sm:h-8 max-sm:row-start-2 gap-1.5 rounded-full bg-foreground/[0.055] dark:bg-white/[0.06] backdrop-blur-md px-3 font-mono text-xs font-semibold text-foreground shrink-0 shadow-[inset_0_0_0_1px_rgb(15_23_42/0.09)] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.10)] hover:bg-foreground/[0.10] dark:hover:bg-white/[0.11]"
                  >
                    <span className="tabular-nums">{lookbackDays}D</span>
                    <ChevronDownIcon className="size-3.5 text-muted-foreground" aria-hidden />
                  </Button>
                }
              />
              <PopoverContent align="end" className="w-28 p-1">
                <div className="flex flex-col gap-0.5">
                  {LOOKBACK_OPTIONS.map((days) => {
                    const active = lookbackDays === days;
                    return (
                      <Button
                        key={days}
                        variant="ghost"
                        size="sm"
                        aria-pressed={active}
                        onClick={() => setLookbackDays(days)}
                        className={cn(
                          "justify-between rounded-lg px-2.5 font-mono text-xs tabular-nums",
                          active && "bg-primary/12 text-primary font-semibold",
                        )}
                      >
                        <span>{days}D</span>
                      </Button>
                    );
                  })}
                </div>
              </PopoverContent>
            </Popover>

            <Popover open={pairPickerOpen} onOpenChange={setPairPickerOpen}>
              <PopoverTrigger
                render={
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={isVi ? "Chọn cặp" : "Select Pairs"}
                    className="h-9 sm:h-8 max-sm:row-start-1 max-sm:col-start-2 gap-1.5 rounded-full bg-foreground/[0.055] dark:bg-white/[0.06] backdrop-blur-md px-3 text-xs font-semibold tabular-nums text-foreground shadow-[inset_0_0_0_1px_rgb(15_23_42/0.09)] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.10)] hover:bg-foreground/[0.10] dark:hover:bg-white/[0.11]"
                  >
                    <SlidersHorizontalIcon className="size-3.5 text-muted-foreground" />
                    <span>{isVi ? "Cặp" : "Pairs"}</span>
                    <span className="rounded-full bg-foreground/[0.09] px-1.5 py-0.5 font-mono text-micro leading-none">
                      {picked.length}/6
                    </span>
                  </Button>
                }
              />
              <PopoverContent
                align="end"
                className="w-80 sm:w-[400px] max-w-[calc(100vw-1rem)] max-h-[70dvh] overflow-y-auto p-3 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    {isVi ? "Chọn cặp" : "Select Pairs"}
                  </span>
                  <Badge variant="secondary" size="md" className="rounded-full font-mono">
                    {picked.length}/6 ({t.correlation.maxPairs})
                  </Badge>
                </div>

                <ButtonGroup
                  aria-label={t.correlation.assetClassLabel}
                  className="grid w-full grid-cols-3 gap-1"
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
                        variant="ghost"
                        size="sm"
                        aria-pressed={active}
                        onClick={() => setAssetCategory(cat.id)}
                        className="min-w-0 px-0.5 text-micro font-medium"
                      >
                        {cat.label}
                      </Button>
                    );
                  })}
                </ButtonGroup>

                <div className="relative">
                  <SearchIcon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <input
                    type="text"
                    value={symbolQuery}
                    onChange={(e) => setSymbolQuery(e.target.value)}
                    placeholder={t.correlation.searchSymbol}
                    aria-label={t.correlation.searchSymbol}
                    className={cn(
                      "h-9 w-full rounded-xl pl-9 pr-3 font-mono text-xs text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:border-border-strong",
                      FROSTED_PANEL_SUBCARD,
                    )}
                  />
                </div>

                <div className="grid grid-cols-2 min-[360px]:grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-60 overflow-y-auto scrollbar-thin pr-0.5">
                  {visibleSymbols.length === 0 && (
                    <p role="status" className="col-span-full py-4 text-center text-xs text-muted-foreground">
                      {isVi ? "Không tìm thấy mã phù hợp" : "No matching symbols"}
                    </p>
                  )}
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
                          "h-8 rounded-lg px-2 font-mono text-xs touch-manipulation",
                          on
                            ? "border-primary/60 bg-primary/12 text-primary font-semibold hover:not-disabled:bg-primary/15 hover:not-disabled:text-primary"
                            : atMax
                              ? "border-transparent text-muted-foreground/50 opacity-50"
                              : FROSTED_PANEL_CHIP,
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
        </div>
      </Frame>

      {/* Scrollable Matrix + Inspector Content */}
      <div className="flex flex-col flex-1 min-h-0 overflow-y-auto md:overflow-hidden scrollbar-thin pb-1 md:pb-0">
        {picked.length < 2 ? (
          <Frame data-macro-surface="true" className={cn("flex flex-1 items-center justify-center rounded-2xl min-h-64", FROSTED_COCKPIT_ISLAND)}>
            <EmptyState
              title={t.correlation.symbolsDesc}
              description={t.correlation.selectPairs}
              className="border-0 bg-transparent"
            />
          </Frame>
        ) : error ? (
          <Frame data-macro-surface="true" className={cn("flex flex-1 items-center justify-center rounded-2xl min-h-64", FROSTED_COCKPIT_ISLAND)}>
            <EmptyState
              title={t.correlation.failed}
              description={localizeError(error, locale)}
              chatQuery={chatQ}
              className="border-0 bg-transparent"
            />
          </Frame>
        ) : loading && !data ? (
          <Frame data-macro-surface="true" className={cn("flex flex-1 items-center justify-center rounded-2xl min-h-64", FROSTED_COCKPIT_ISLAND)}>
            <DeskLoadingState
              pattern="scan"
              label={t.correlation.computing}
              className="border-0 bg-transparent"
            />
          </Frame>
        ) : data ? (
          <CorrelationPanel
            variant="desk"
            mobileMatrixMode={mobileMatrixMode}
            onToggleMobileMatrix={() => setMobileMatrixMode((value) => !value)}
            symbols={data.symbols}
            matrix={data.matrix}
            pairs={data.pairs}
            timeframe={data.timeframe}
            from={data.from}
            to={data.to}
            lookbackDays={lookbackDays}
            upcomingHighEvents={upcomingHighEvents}
            className="max-w-none md:flex-1 md:min-h-0"
          />
        ) : null}
      </div>
    </div>
  );
}

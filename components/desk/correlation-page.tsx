"use client";

import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { MessageSquareIcon, RefreshCwIcon } from "lucide-react";

import { CorrelationPanel } from "@/components/desk/correlation-panel";
import { DeskLoadingState } from "@/components/ui/dot-matrix-loader";
import { Button } from "@/components/ui/button";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskCorrelationResponse } from "@/lib/desk/correlation";
import { listForexSymbols } from "@/lib/forex/instruments";
import { localizeError, useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { EmptyState } from "./empty-state";
import { PageHeader } from "./page-header";

const TIMEFRAMES = ["m5", "m15", "h1", "h2", "h4", "d1"] as const;

const BASKET_PRESETS: Array<{ id: string; labelVi: string; labelEn: string; symbols: string[] }> = [
  {
    id: "core",
    labelVi: "Cơ bản",
    labelEn: "Core 4",
    symbols: ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD"],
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
}: {
  showHeader?: boolean;
  refreshKey?: number;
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

  const symbolsParam = picked.join(",");
  const url =
    picked.length >= 2
      ? `/api/desk/correlation?symbols=${encodeURIComponent(symbolsParam)}&timeframe=${timeframe}&lookbackDays=30`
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

  const chatQ = `forex_correlation symbols ${picked.join(",")} timeframe ${timeframe} lookbackDays 30`;

  return (
    <div className="flex flex-col lg:flex-1 lg:min-h-0 lg:h-full gap-2">
      {showHeader ? (
        <PageHeader
        title={t.correlation.title}
        description={t.correlation.description}
        actions={
          <>
            {/* TF segmented control */}
            <div
              className="glass-chip flex rounded-lg p-0.5"
              role="group"
              aria-label={t.common.timeframe}
            >
              {TIMEFRAMES.map((tf) => {
                const active = timeframe === tf;
                return (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setTimeframe(tf)}
                    className={cn(
                      "rounded-md px-2.5 py-1.5 font-mono text-[11px] font-semibold uppercase touch-manipulation transition-colors",
                      active
                        ? "bg-primary-soft text-primary shadow-sm"
                        : "text-muted-foreground hover:text-foreground/80",
                    )}
                  >
                    {tf}
                  </button>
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
              asChild
              size="sm"
              variant="secondary"
              className="h-8 bg-primary-soft text-primary hover:bg-primary/25"
            >
              <Link to="/chat" search={{ q: chatQ }}>
                <MessageSquareIcon className="size-3.5" aria-hidden />
                <span className="hidden sm:inline">{t.common.chat}</span>
              </Link>
            </Button>
          </>
        }
        />
      ) : null}

      {/* Studio Command Strip */}
      <section className="shrink-0 overflow-hidden rounded-2xl border border-border/55 bg-card/85">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/35 bg-muted/15 px-3 py-1.5">
          {/* Quick Basket Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase shrink-0">
              {isVi ? "Rổ mẫu" : "Presets"}
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {BASKET_PRESETS.map((preset) => {
                const validPreset = preset.symbols.filter((sym) =>
                  allSymbols.includes(sym),
                );
                const isMatch =
                  validPreset.length === picked.length &&
                  validPreset.every((sym) => picked.includes(sym));
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setPicked(validPreset)}
                    className={cn(
                      "min-h-8 pointer-fine:min-h-6 rounded-md border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap touch-manipulation transition-colors",
                      isMatch
                        ? "border-primary/50 bg-primary-soft text-primary font-bold"
                        : "border-border/40 bg-background/50 text-muted-foreground hover:border-border/75 hover:text-foreground",
                    )}
                  >
                    {isVi ? preset.labelVi : preset.labelEn}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Timeframe & Basket Meter */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div
              className="flex items-center rounded-lg border border-border/45 bg-background/60 p-0.5"
              role="group"
              aria-label={t.common.timeframe}
            >
              {TIMEFRAMES.map((tf) => {
                const active = timeframe === tf;
                return (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setTimeframe(tf)}
                    className={cn(
                      "min-h-8 pointer-fine:min-h-6 rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold uppercase touch-manipulation transition-colors",
                      active
                        ? "bg-primary-soft text-primary font-bold"
                        : "text-muted-foreground hover:text-foreground/85",
                    )}
                  >
                    {tf}
                  </button>
                );
              })}
            </div>
            <div className="hidden sm:flex items-center gap-1.5 rounded-md border border-border/40 bg-background/50 px-2 py-0.5 font-mono text-[11px] tabular-nums">
              <span className="font-bold text-primary">{picked.length}</span>
              <span className="text-muted-foreground">/ 6</span>
            </div>
          </div>
        </div>

        {/* Symbol Selector Dock */}
        <div className="px-3 py-2">
          <div className="grid grid-rows-2 grid-flow-col auto-cols-max gap-1 overflow-x-auto scrollbar-none pb-0.5 sm:flex sm:flex-wrap sm:pb-0">
            {allSymbols.map((s) => {
              const on = picked.includes(s);
              const atMax = !on && picked.length >= 6;
              return (
                <button
                  key={s}
                  type="button"
                  disabled={atMax}
                  aria-pressed={on}
                  onClick={() => toggle(s)}
                  className={cn(
                    "min-h-8 pointer-fine:min-h-6 flex items-center justify-center rounded-md px-1.5 py-0.5 font-mono text-[10.5px] touch-manipulation transition-all cursor-pointer whitespace-nowrap",
                    on
                      ? "border border-primary/60 bg-primary/15 text-primary font-bold"
                      : atMax
                        ? "cursor-not-allowed border border-transparent text-muted-foreground/65 opacity-70"
                        : "border border-border/25 bg-muted/20 text-muted-foreground font-medium hover:border-border/60 hover:bg-muted/40 hover:text-foreground",
                  )}
                >
                  {s}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Matrix Workstation */}
      <section className="flex flex-col rounded-2xl border border-border/55 bg-card/85 p-2.5 sm:p-3 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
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
            className="max-w-none"
          />
        ) : null}
      </section>
    </div>
  );
}

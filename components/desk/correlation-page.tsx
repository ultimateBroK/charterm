"use client";

import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { MessageSquareIcon, RefreshCwIcon } from "lucide-react";

import { CorrelationPanel } from "@/components/desk/correlation-panel";
import { DeskLoadingState } from "@/components/ui/dot-matrix-loader";
import { Button } from "@/components/ui/button";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskCorrelationResponse } from "@/lib/desk/correlation";
import { DEFAULT_WATCHLIST } from "@/lib/desk/defaults";
import { listForexSymbols } from "@/lib/forex/instruments";
import { fill, localizeError, useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { DeskCard } from "./desk-card";
import { EmptyState } from "./empty-state";
import { PageHeader } from "./page-header";

const TIMEFRAMES = ["m5", "m15", "h1", "h2", "h4", "d1"] as const;

export function CorrelationPage({
  showHeader = false,
  refreshKey,
}: {
  showHeader?: boolean;
  refreshKey?: number;
} = {}) {
  const { t, locale } = useI18n();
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
    <div className="flex flex-col gap-2 sm:gap-2.5">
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

      {/* Basket picker */}
      <DeskCard
        flush
        title={t.correlation.symbolsTitle}
        description={t.correlation.symbolsDesc}
        action={
          <div className="flex items-center gap-2.5">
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
                      "min-h-10 pointer-fine:min-h-7 rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold uppercase touch-manipulation transition-colors",
                      active
                        ? "border border-primary/50 bg-primary/15 text-primary font-bold shadow-[0_0_8px_-2px_color-mix(in_oklab,var(--primary)_35%,transparent)]"
                        : "text-muted-foreground hover:text-foreground/80",
                    )}
                  >
                    {tf}
                  </button>
                );
              })}
            </div>
            <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span className="tabular-nums font-mono text-foreground/85">
                {fill(t.correlation.selectedCount, { n: picked.length })}
              </span>
              <span className="opacity-40">·</span>
              <span>{t.correlation.maxPairs}</span>
            </div>
          </div>
        }
      >
        <div className="flex flex-wrap gap-1.5 sm:gap-2">
          {listForexSymbols().map((s) => {
            const on = picked.includes(s);
            const atMax = !on && picked.length >= 6;
            return (
              <button
                key={s}
                type="button"
                disabled={atMax}
                onClick={() => toggle(s)}
                className={cn(
                  "rounded-lg px-2.5 py-1 font-mono text-[11px] font-medium touch-manipulation transition-all min-h-10 pointer-fine:min-h-7 flex items-center justify-center cursor-pointer",
                  on
                    ? "border border-primary/50 bg-primary/15 text-primary font-bold shadow-[0_0_8px_-2px_color-mix(in_oklab,var(--primary)_35%,transparent)]"
                    : atMax
                      ? "cursor-not-allowed border border-border/30 text-muted-foreground/60 opacity-50"
                      : "glass-surface text-muted-foreground hover:text-foreground hover:border-primary/40",
                )}
              >
                {s}
              </button>
            );
          })}
        </div>
      </DeskCard>

      {/* Matrix workspace */}
      <DeskCard
        flush
        className="flex-1"
        bodyClassName="p-2 sm:p-3 overflow-hidden"
      >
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
      </DeskCard>
    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { MessageSquareIcon, RefreshCwIcon } from "lucide-react";

import { CorrelationPanel } from "@/components/forex/correlation-panel";
import { DeskLoadingState } from "@/components/loaders/dot-matrix";
import { Button } from "@/components/ui/button";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskCorrelationResponse } from "@/lib/desk/correlation";
import { DEFAULT_WATCHLIST } from "@/lib/desk/defaults";
import { listForexSymbols } from "@/lib/forex/instruments";
import { fill, useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { DeskCard } from "./desk-card";
import { EmptyState } from "./empty-state";
import { PageHeader } from "./page-header";

const TIMEFRAMES = ["h1", "h4", "d1"] as const;

export function CorrelationPage() {
  const { t } = useI18n();
  const [picked, setPicked] = useState<string[]>(
    DEFAULT_WATCHLIST.slice(0, 4),
  );
  const [timeframe, setTimeframe] = useState<string>("h1");

  const symbolsParam = picked.join(",");
  const url =
    picked.length >= 2
      ? `/api/desk/correlation?symbols=${encodeURIComponent(symbolsParam)}&timeframe=${timeframe}&lookbackDays=30`
      : null;

  const { data, error, loading, refetch } =
    useDeskFetch<DeskCorrelationResponse>(url);

  const toggle = (s: string) => {
    setPicked((prev) => {
      if (prev.includes(s)) return prev.filter((x) => x !== s);
      if (prev.length >= 6) return prev;
      return [...prev, s];
    });
  };

  const chatQ = `forex_correlation symbols ${picked.join(",")} timeframe ${timeframe} lookbackDays 30`;

  return (
    <div className="flex min-h-0 flex-col gap-3 sm:gap-3.5">
      <PageHeader
        title={t.correlation.title}
        description={t.correlation.description}
        actions={
          <>
            {/* TF segmented control */}
            <div
              className="flex rounded-lg border border-border/50 bg-background/40 p-0.5 dark:border-white/[0.08] dark:bg-black/30"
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
                        ? "bg-emerald-500/15 text-emerald-300 shadow-sm"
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
              className="h-8 border-border/50 dark:border-white/10"
            >
              <RefreshCwIcon
                className={cn("size-3.5", loading && "animate-spin")}
              />
              <span className="hidden sm:inline">{t.common.refresh}</span>
            </Button>
            <Button
              asChild
              size="sm"
              variant="secondary"
              className="h-8 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
            >
              <Link href={`/chat?q=${encodeURIComponent(chatQ)}`}>
                <MessageSquareIcon className="size-3.5" />
                <span className="hidden sm:inline">{t.common.chat}</span>
              </Link>
            </Button>
          </>
        }
      />

      {/* Basket picker */}
      <DeskCard
        flush
        title={t.correlation.symbolsTitle}
        description={t.correlation.symbolsDesc}
        action={
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <span className="tabular-nums text-foreground/80">
              {fill(t.correlation.selectedCount, { n: picked.length })}
            </span>
            <span className="opacity-40">·</span>
            <span>{t.correlation.maxPairs}</span>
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
                  "rounded-lg border px-2.5 py-1.5 font-mono text-[12px] font-medium touch-manipulation transition-colors",
                  "min-h-9 sm:min-h-8",
                  on
                    ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-200 shadow-[inset_0_0_0_1px_rgba(16,185,129,0.08)]"
                    : atMax
                      ? "cursor-not-allowed border-border/30 text-muted-foreground/40"
                      : "border-border/50 text-muted-foreground hover:border-border hover:text-foreground/85 dark:border-white/[0.08]",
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
        className="min-h-[min(70vh,560px)]"
        bodyClassName="overflow-x-auto sm:p-5"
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
            description={error}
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

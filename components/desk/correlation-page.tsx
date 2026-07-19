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
import { cn } from "@/lib/utils";

import { DeskCard } from "./desk-card";
import { EmptyState } from "./empty-state";
import { PageHeader } from "./page-header";

export function CorrelationPage() {
  const [picked, setPicked] = useState<string[]>(
    DEFAULT_WATCHLIST.slice(0, 4),
  );
  const [timeframe, setTimeframe] = useState("h1");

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
    <div>
      <PageHeader
        title="Correlation"
        description="Pearson log-return matrix · timestamp-aligned · educational."
        actions={
          <>
            <select
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value)}
              className="h-8 rounded-md border border-border/60 bg-background px-2 text-sm uppercase"
            >
              {["h1", "h4", "d1"].map((tf) => (
                <option key={tf} value={tf}>
                  {tf}
                </option>
              ))}
            </select>
            <Button
              variant="outline"
              size="sm"
              onClick={refetch}
              disabled={loading || picked.length < 2}
            >
              <RefreshCwIcon
                className={`size-3.5 ${loading ? "animate-spin" : ""}`}
              />
            </Button>
            <Button asChild size="sm" variant="secondary">
              <Link href={`/chat?q=${encodeURIComponent(chatQ)}`}>
                <MessageSquareIcon className="size-3.5" />
                Chat
              </Link>
            </Button>
          </>
        }
      />

      <DeskCard title="Symbols" description="2–6 pairs" className="mb-4">
        <div className="flex flex-wrap gap-1.5">
          {listForexSymbols().map((s) => {
            const on = picked.includes(s);
            return (
              <button
                key={s}
                type="button"
                onClick={() => toggle(s)}
                className={cn(
                  "rounded-md border px-2.5 py-1.5 text-xs font-medium touch-manipulation",
                  on
                    ? "border-teal-500/40 bg-teal-500/15 text-teal-200"
                    : "border-border/60 text-muted-foreground",
                )}
              >
                {s}
              </button>
            );
          })}
        </div>
      </DeskCard>

      <DeskCard bodyClassName="overflow-x-auto">
        {picked.length < 2 ? (
          <EmptyState
            title="Pick at least 2 symbols"
            description="Select pairs above to compute correlation."
          />
        ) : error ? (
          <EmptyState title="Correlation failed" description={error} chatQuery={chatQ} />
        ) : loading && !data ? (
          <DeskLoadingState
            pattern="scan"
            label="Computing correlation…"
            className="min-h-48 border-0 bg-transparent"
          />
        ) : data ? (
          <CorrelationPanel
            symbols={data.symbols}
            matrix={data.matrix}
            pairs={data.pairs}
            timeframe={data.timeframe}
            from={data.from}
            to={data.to}
            className="max-w-none border-0 bg-transparent p-0"
          />
        ) : null}
      </DeskCard>
    </div>
  );
}

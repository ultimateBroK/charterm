"use client";

import { listForexSymbols } from "@/lib/forex/instruments";
import type { ForexTimeframe } from "@/lib/forex/dukascopy";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const TIMEFRAMES: ForexTimeframe[] = ["m5", "m15", "m30", "h1", "h4", "d1"];

const selectClass =
  "h-8 appearance-none rounded-md border border-border/50 bg-background/80 pl-2.5 pr-7 text-[12px] font-medium text-foreground outline-none transition-colors hover:border-border focus-visible:border-emerald-500/40 focus-visible:ring-1 focus-visible:ring-emerald-500/30 dark:border-white/[0.08] dark:bg-black/40 dark:hover:border-white/[0.14]";

export function PairPicker({
  symbol,
  timeframe,
  onSymbolChange,
  onTimeframeChange,
  className,
}: {
  symbol: string;
  timeframe: string;
  onSymbolChange: (s: string) => void;
  onTimeframeChange: (tf: string) => void;
  className?: string;
}) {
  const { t } = useI18n();
  const symbols = listForexSymbols();

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <span className="hidden sm:inline">{t.common.pair}</span>
        <span className="relative inline-flex">
          <select
            value={symbol}
            onChange={(e) => onSymbolChange(e.target.value)}
            className={cn(selectClass, "min-w-[5.5rem] font-mono")}
            aria-label={t.common.pair}
          >
            {symbols.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <Chevron />
        </span>
      </label>
      <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <span className="hidden sm:inline">{t.common.timeframe}</span>
        <span className="relative inline-flex">
          <select
            value={timeframe}
            onChange={(e) => onTimeframeChange(e.target.value)}
            className={cn(selectClass, "min-w-[3.75rem] uppercase")}
            aria-label={t.common.timeframe}
          >
            {TIMEFRAMES.map((tf) => (
              <option key={tf} value={tf}>
                {tf}
              </option>
            ))}
          </select>
          <Chevron />
        </span>
      </label>
    </div>
  );
}

function Chevron() {
  return (
    <svg
      className="pointer-events-none absolute right-2 top-1/2 size-3 -translate-y-1/2 opacity-50"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden
    >
      <path
        d="M3 4.5L6 7.5L9 4.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

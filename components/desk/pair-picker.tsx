"use client";

import { listForexSymbols } from "@/lib/forex/instruments";
import type { ForexTimeframe } from "@/lib/forex/dukascopy";
import { cn } from "@/lib/utils";

const TIMEFRAMES: ForexTimeframe[] = ["m5", "m15", "m30", "h1", "h4", "d1"];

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
  const symbols = listForexSymbols();

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
        Pair
        <select
          value={symbol}
          onChange={(e) => onSymbolChange(e.target.value)}
          className="h-8 rounded-md border border-border/60 bg-background px-2 text-sm text-foreground"
        >
          {symbols.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
        TF
        <select
          value={timeframe}
          onChange={(e) => onTimeframeChange(e.target.value)}
          className="h-8 rounded-md border border-border/60 bg-background px-2 text-sm text-foreground uppercase"
        >
          {TIMEFRAMES.map((tf) => (
            <option key={tf} value={tf}>
              {tf}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

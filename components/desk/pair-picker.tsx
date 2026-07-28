"use client";

import { ChevronDownIcon, CheckIcon } from "lucide-react";
import { listForexSymbols } from "@/lib/forex/instruments";
import type { ForexTimeframe } from "@/lib/forex/series-fetcher";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/reui/dropdown-menu";

const TIMEFRAMES: ForexTimeframe[] = ["m5", "m15", "m30", "h1", "h2", "h4", "d1"];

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
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {/* PAIR SELECTION REUI DROPDOWN */}
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className="hidden sm:inline font-medium text-[11px]">{t.common.pair}</span>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 px-2.5 font-mono text-[12px] font-semibold tracking-tight border-border/80 bg-background/80 hover:bg-accent hover:text-accent-foreground backdrop-blur-sm"
              >
                {symbol}
                <ChevronDownIcon className="size-3.5 opacity-60" />
              </Button>
            }
          />
          <DropdownMenuContent align="start" className="w-44 max-h-64 overflow-y-auto">
            <DropdownMenuLabel>{t.common.pair}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup value={symbol} onValueChange={onSymbolChange}>
              {symbols.map((s) => (
                <DropdownMenuRadioItem key={s} value={s} className="font-mono text-xs font-semibold">
                  {s}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* TIMEFRAME SELECTION REUI DROPDOWN */}
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className="hidden sm:inline font-medium text-[11px]">{t.common.timeframe}</span>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 px-2.5 uppercase text-[12px] font-semibold tracking-tight border-border/80 bg-background/80 hover:bg-accent hover:text-accent-foreground backdrop-blur-sm"
              >
                {timeframe}
                <ChevronDownIcon className="size-3.5 opacity-60" />
              </Button>
            }
          />
          <DropdownMenuContent align="start" className="w-36">
            <DropdownMenuLabel>{t.common.timeframe}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup value={timeframe} onValueChange={onTimeframeChange}>
              {TIMEFRAMES.map((tf) => (
                <DropdownMenuRadioItem key={tf} value={tf} className="uppercase text-xs font-semibold">
                  {tf}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

"use client";

import { memo } from "react";
import { ClockIcon } from "lucide-react";
import { TimeFlow } from "@/components/ui/number-flow";
import { useCandleCountdown } from "@/lib/forex/use-candle-countdown";

export interface CandleCountdownBadgeProps {
  timeframe: string;
  symbol: string;
  isVi: boolean;
  /** "row" keeps the countdown visible inside the phone tools menu. */
  placement?: "chip" | "row";
}

export const CandleCountdownBadge = memo(function CandleCountdownBadge({
  timeframe,
  symbol,
  isVi,
  placement = "chip",
}: CandleCountdownBadgeProps) {
  const { countdownStr, isClosed } = useCandleCountdown(timeframe, symbol);

  if (isClosed || !countdownStr) {
    return null;
  }

  return (
    <div
      className={
        placement === "row"
          ? "flex w-full items-center gap-1.5 px-2.5 h-11 rounded-md border border-border/60 bg-muted/40 font-mono text-xs text-muted-foreground"
          : "hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 h-7 rounded-md border border-border/60 bg-muted/40 font-mono text-xs text-muted-foreground shrink-0 cursor-default"
      }
      title={isVi ? "Thời gian còn lại của nến hiện tại" : "Remaining time for current candle"}
    >
      <ClockIcon className="size-3 text-primary animate-pulse shrink-0" />
      <span className="tabular-nums" suppressHydrationWarning>
        <TimeFlow time={countdownStr} duration={280} className="font-mono" />
      </span>
    </div>
  );
});

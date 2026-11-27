"use client";

import { memo } from "react";
import { ClockIcon } from "lucide-react";
import { useCandleCountdown } from "@/lib/forex/use-candle-countdown";
import { TimeFlow } from "@/components/desk/rolling-time";
import { PHONE_CHROME_H } from "@/lib/desk/chart-viewport";

export interface CandleCountdownBadgeProps {
  timeframe: string;
  symbol: string;
  isVi: boolean;
  ignoreHolidayClosed?: boolean;
  /** "row" keeps the countdown visible inside the phone tools menu. */
  placement?: "chip" | "row";
}

export const CandleCountdownBadge = memo(function CandleCountdownBadge({
  timeframe,
  symbol,
  isVi,
  ignoreHolidayClosed = false,
  placement = "chip",
}: CandleCountdownBadgeProps) {
  const { countdownStr, isClosed } = useCandleCountdown(timeframe, symbol, {
    ignoreHolidayClosed,
  });

  if (isClosed || !countdownStr) {
    return null;
  }

  return (
    <div
      className={
        placement === "row"
          ? "flex w-full items-center gap-1.5 px-2.5 h-11 rounded-lg border border-border bg-card font-mono text-xs text-foreground/90"
          : `inline-flex items-center gap-1.5 px-2 h-7 pointer-coarse:h-11 ${PHONE_CHROME_H} rounded-lg border border-border bg-card font-mono text-xs text-foreground/90 shrink-0 cursor-default`
      }
      title={isVi ? "Thời gian còn lại của nến hiện tại" : "Remaining time for current candle"}
    >
      <ClockIcon className="size-3 text-primary shrink-0" />
      <span className="tabular-nums font-mono" suppressHydrationWarning>
        <TimeFlow time={countdownStr} duration={180} className="font-mono" />
      </span>
    </div>
  );
});

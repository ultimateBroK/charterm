"use client";

import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CandlestickChartIcon,
  RefreshCwIcon,
} from "lucide-react";
import { Button } from "@/components/panelui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/panelui/spinner";
import { localizeError, useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export interface TerminalChartLoadingProps {
  symbol: string;
  timeframe: string;
  className?: string;
}

const Y_TICKS = [16, 34, 52, 70, 88] as const;
const X_TICKS = [14, 30, 46, 62, 78, 92] as const;

/**
 * Flat skeleton shown on initial chart load before candles render.
 */
export function TerminalChartLoading({
  symbol,
  timeframe,
  className,
}: TerminalChartLoadingProps) {
  const { t } = useI18n();
  const tfLabel = timeframe.toUpperCase();

  return (
    <div
      role="status"
      aria-live="polite"
      data-slot="terminal-chart-loading"
      className={cn(
        "relative flex flex-1 flex-col min-h-0 w-full h-full overflow-hidden select-none bg-background [contain:layout_style_paint]",
        className,
      )}
    >
      <div className="relative flex flex-1 min-h-0">
        <div className="relative flex-1 min-w-0 overflow-hidden p-4">
          {Y_TICKS.map((top) => (
            <div
              key={top}
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 border-t border-border-subtle"
              style={{ top: `${top}%` }}
            />
          ))}
          {X_TICKS.map((left) => (
            <div
              key={left}
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 border-l border-border-subtle"
              style={{ left: `${left}%` }}
            />
          ))}
          <Skeleton className="h-full w-full rounded-md bg-muted/40" />
        </div>

        <div className="hidden sm:flex w-16 shrink-0 flex-col justify-between border-l border-border-subtle px-2 py-4">
          {Y_TICKS.map((tick) => (
            <Skeleton key={tick} className="h-2.5 w-full rounded-sm" />
          ))}
        </div>
      </div>

      <div className="flex h-7 shrink-0 items-center justify-between border-t border-border-subtle px-4">
        {X_TICKS.map((tick) => (
          <Skeleton key={tick} className="h-2.5 w-10 rounded-sm" />
        ))}
      </div>

      <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
        <div className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-3.5 py-2">
          <Spinner size="sm" variant="dither" />
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono font-semibold text-foreground">{symbol}</span>
            <span className="font-mono text-caption text-muted-foreground">{tfLabel}</span>
            <span className="text-caption text-muted-foreground">{t.chart.loadingData}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export type ChartDoorPhase = "idle" | "closed" | "hold" | "opening";

export interface TerminalChartDoorPortalProps {
  phase: Exclude<ChartDoorPhase, "idle">;
  fromSymbol?: string | null;
  toSymbol: string;
  timeframe: string;
  onOpenEnd?: () => void;
  className?: string;
}

/**
 * Flat transition overlay held briefly while WebGL2 candles paint on symbol/timeframe switch.
 */
export function TerminalChartDoorPortal({
  phase,
  fromSymbol,
  toSymbol,
  timeframe,
  onOpenEnd,
  className,
}: TerminalChartDoorPortalProps) {
  const { t } = useI18n();
  const tfLabel = timeframe.toUpperCase();
  const showFrom = Boolean(fromSymbol && fromSymbol !== toSymbol);
  const isOpening = phase === "opening";
  const isClosing = phase === "closed";

  return (
    <div
      role={isOpening ? undefined : "status"}
      aria-live={isOpening ? undefined : "polite"}
      aria-hidden={isOpening ? true : undefined}
      data-slot="terminal-chart-door-portal"
      data-door-phase={phase}
      className={cn(
        "pointer-events-none absolute inset-0 z-[35] flex items-center justify-center overflow-hidden [contain:layout_style_paint]",
        className,
      )}
    >
      <div
        aria-hidden="true"
        onAnimationEnd={isOpening ? onOpenEnd : undefined}
        className={cn(
          "absolute inset-y-0 left-0 w-1/2 border-r border-border-subtle bg-background",
          isClosing && "animate-[charterm-door-close-left_180ms_cubic-bezier(0.22,1,0.36,1)_both]",
          isOpening && "animate-[charterm-door-open-left_320ms_cubic-bezier(0.22,1,0.36,1)_both]",
          "motion-reduce:animate-none",
        )}
      />
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-y-0 right-0 w-1/2 border-l border-border-subtle bg-background",
          isClosing && "animate-[charterm-door-close-right_180ms_cubic-bezier(0.22,1,0.36,1)_both]",
          isOpening && "animate-[charterm-door-open-right_320ms_cubic-bezier(0.22,1,0.36,1)_both]",
          "motion-reduce:animate-none",
        )}
      />

      <div
        className={cn(
          "relative z-[1] flex flex-col gap-1 rounded-lg border border-border bg-card px-4 py-2.5 transition-opacity duration-200 motion-reduce:transition-none",
          isOpening ? "opacity-0" : "opacity-100",
        )}
      >
        <div className="flex items-center justify-between gap-4">
          <span className="font-mono text-caption font-medium text-muted-foreground">
            {t.chart.vaultGateLabel}
          </span>
          <span className="font-mono text-caption text-muted-foreground">{tfLabel}</span>
        </div>

        <div className="flex items-center gap-2">
          <Spinner size="sm" variant="dither" />
          <div className="flex items-center gap-1.5 font-mono text-sm font-semibold text-foreground">
            {showFrom ? (
              <>
                <span className="text-muted-foreground">{fromSymbol}</span>
                <ArrowRightIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
              </>
            ) : null}
            <span>{toSymbol}</span>
          </div>
        </div>
        <span className="text-caption text-muted-foreground">
          {isOpening ? t.chart.vaultReady : t.chart.switchingChart}
        </span>
      </div>
    </div>
  );
}

export interface TerminalChartSyncBadgeProps {
  symbol: string;
  timeframe: string;
  className?: string;
}

/**
 * Compact flat badge shown when candles are refreshing over an already-rendered chart.
 */
export function TerminalChartSyncBadge({
  symbol,
  timeframe,
  className,
}: TerminalChartSyncBadgeProps) {
  const { t } = useI18n();
  return (
    <div
      role="status"
      aria-live="polite"
      data-slot="terminal-chart-sync-badge"
      className={cn(
        "pointer-events-none inline-flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1 text-caption font-mono text-muted-foreground",
        className,
      )}
    >
      <Spinner size="sm" variant="dither" />
      <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
        <span>{symbol}</span>
        <span>{timeframe.toUpperCase()}</span>
      </span>
      <span className="font-sans">{t.chart.syncingData}</span>
    </div>
  );
}

export interface TerminalChartEmptyStateProps {
  symbol: string;
  error?: string | null;
  onRetry?: () => void;
  className?: string;
}

/**
 * Localized empty/error fallback inside DeskChartFrame when candle loading has settled without bars.
 */
export function TerminalChartEmptyState({
  symbol,
  error,
  onRetry,
  className,
}: TerminalChartEmptyStateProps) {
  const { locale, t } = useI18n();
  const localizedErr = error ? localizeError(error, locale) : null;

  return (
    <div
      data-slot="terminal-chart-empty"
      className={cn(
        "flex flex-1 flex-col items-center justify-center gap-2.5 h-full p-6 text-center bg-background",
        className,
      )}
    >
      <div className="size-9 rounded-lg border border-border bg-muted/50 flex items-center justify-center text-muted-foreground">
        {localizedErr ? (
          <AlertTriangleIcon className="size-4 text-warn" aria-hidden="true" />
        ) : (
          <CandlestickChartIcon className="size-4" aria-hidden="true" />
        )}
      </div>
      <div className="space-y-1 max-w-xs">
        <p className="text-xs font-semibold text-foreground">
          {localizedErr ? t.chart.loadError : t.chart.noCandleData}
        </p>
        {localizedErr ? (
          <p className="text-caption text-muted-foreground leading-relaxed">{localizedErr}</p>
        ) : (
          <p className="font-mono text-caption text-muted-foreground">{symbol}</p>
        )}
      </div>
      {onRetry ? (
        <Button type="button" variant="outline" size="xs" onClick={onRetry} className="gap-1.5">
          <RefreshCwIcon className="size-3" aria-hidden="true" />
          <span>{t.chart.retry}</span>
        </Button>
      ) : null}
    </div>
  );
}

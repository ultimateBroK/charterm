"use client";

import { useId } from "react";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CandlestickChartIcon,
  RefreshCwIcon,
} from "lucide-react";
import { Button } from "@/components/panelui/button";
import { FROSTED_TOOLTIP_SURFACE } from "@/components/panelui/frosted-surface";
import { Spinner } from "@/components/panelui/spinner";
import { localizeError, useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * Deterministic normalized candlestick path in 960x400 SVG coordinate space
 * so SSR and client hydration stay 100% identical.
 */
const SKELETON_BARS: ReadonlyArray<{
  x: number;
  high: number;
  low: number;
  open: number;
  close: number;
}> = [
  { x: 36, high: 238, low: 294, open: 280, close: 252 },
  { x: 66, high: 214, low: 274, open: 252, close: 226 },
  { x: 96, high: 218, low: 266, open: 226, close: 244 },
  { x: 126, high: 196, low: 258, open: 244, close: 208 },
  { x: 156, high: 180, low: 236, open: 208, close: 192 },
  { x: 186, high: 186, low: 246, open: 192, close: 228 },
  { x: 216, high: 206, low: 264, open: 228, close: 250 },
  { x: 246, high: 184, low: 254, open: 250, close: 198 },
  { x: 276, high: 162, low: 218, open: 198, close: 174 },
  { x: 306, high: 146, low: 202, open: 174, close: 158 },
  { x: 336, high: 152, low: 214, open: 158, close: 194 },
  { x: 366, high: 170, low: 224, open: 194, close: 208 },
  { x: 396, high: 156, low: 212, open: 208, close: 168 },
  { x: 426, high: 128, low: 188, open: 168, close: 140 },
  { x: 456, high: 108, low: 164, open: 140, close: 120 },
  { x: 486, high: 114, low: 176, open: 120, close: 156 },
  { x: 516, high: 134, low: 190, open: 156, close: 172 },
  { x: 546, high: 122, low: 178, open: 172, close: 134 },
  { x: 576, high: 102, low: 156, open: 134, close: 114 },
  { x: 606, high: 90, low: 154, open: 114, close: 138 },
  { x: 636, high: 112, low: 172, open: 138, close: 160 },
  { x: 666, high: 136, low: 192, open: 160, close: 178 },
  { x: 696, high: 124, low: 182, open: 178, close: 138 },
  { x: 726, high: 100, low: 158, open: 138, close: 112 },
  { x: 756, high: 80, low: 134, open: 112, close: 92 },
  { x: 786, high: 72, low: 128, open: 92, close: 84 },
  { x: 816, high: 78, low: 138, open: 84, close: 110 },
  { x: 846, high: 86, low: 134, open: 110, close: 94 },
  { x: 876, high: 70, low: 118, open: 94, close: 80 },
];

const LAST_SKELETON_BAR = SKELETON_BARS[SKELETON_BARS.length - 1]!;
const CLOSE_LINE_PATH = SKELETON_BARS.map(
  (bar, i) => `${i === 0 ? "M" : "L"}${bar.x} ${bar.close}`,
).join(" ");
const CLOSE_AREA_PATH = `${CLOSE_LINE_PATH} L${LAST_SKELETON_BAR.x} 400 L${SKELETON_BARS[0]!.x} 400 Z`;
const EMA_GUIDE_PATH = SKELETON_BARS.map((bar, i) => {
  const smoothedY = Math.round((bar.close + 26 + Math.sin(i * 0.4) * 8) * 10) / 10;
  return `${i === 0 ? "M" : "L"}${bar.x} ${smoothedY}`;
}).join(" ");

const Y_TICKS = [16, 34, 52, 70, 88] as const;
const X_TICKS = [14, 30, 46, 62, 78, 92] as const;

export interface TerminalChartLoadingProps {
  symbol: string;
  timeframe: string;
  className?: string;
}

/**
 * Calm initial-entry chart boot silhouette shown only on first chart load
 * before any candles have been rendered (parts open via TerminalChartDoorPortal
 * once data arrives).
 */
export function TerminalChartLoading({
  symbol,
  timeframe,
  className,
}: TerminalChartLoadingProps) {
  const { t } = useI18n();
  const uid = useId().replace(/:/g, "");
  const tfLabel = timeframe.toUpperCase();
  const areaGradId = `chart-boot-area-${uid}`;
  const lineGradId = `chart-boot-line-${uid}`;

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
        {/* Main plot area: dot-matrix grid + calm vector candlestick silhouette */}
        <div className="relative flex-1 min-w-0 overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(circle,color-mix(in_oklab,var(--border)_80%,transparent)_1px,transparent_1px)] [background-size:26px_26px]"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,color-mix(in_oklab,var(--foreground)_4%,transparent)_0%,transparent_68%)]"
          />

          {Y_TICKS.map((top) => (
            <div
              key={top}
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 border-t border-border/25"
              style={{ top: `${top}%` }}
            />
          ))}
          {X_TICKS.map((left) => (
            <div
              key={left}
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 border-l border-border/20"
              style={{ left: `${left}%` }}
            />
          ))}

          <svg
            aria-hidden="true"
            viewBox="0 0 960 400"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
          >
            <defs>
              <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--foreground)" stopOpacity="0.06" />
                <stop offset="70%" stopColor="var(--foreground)" stopOpacity="0.015" />
                <stop offset="100%" stopColor="var(--foreground)" stopOpacity="0" />
              </linearGradient>
              <linearGradient id={lineGradId} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="var(--muted-foreground)" stopOpacity="0.14" />
                <stop offset="70%" stopColor="var(--muted-foreground)" stopOpacity="0.28" />
                <stop offset="100%" stopColor="var(--foreground)" stopOpacity="0.4" />
              </linearGradient>
            </defs>

            <path d={CLOSE_AREA_PATH} fill={`url(#${areaGradId})`} />
            <path
              d={EMA_GUIDE_PATH}
              fill="none"
              stroke="var(--muted-foreground)"
              strokeOpacity="0.18"
              strokeWidth="1.5"
              strokeDasharray="5 5"
            />
            <path
              d={CLOSE_LINE_PATH}
              fill="none"
              stroke={`url(#${lineGradId})`}
              strokeWidth="1.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {SKELETON_BARS.map((bar, idx) => {
              const bull = bar.close <= bar.open;
              const bodyTop = Math.min(bar.open, bar.close);
              const bodyHeight = Math.max(4, Math.abs(bar.close - bar.open));
              const tone = bull ? "var(--bull)" : "var(--bear)";
              return (
                <g
                  key={bar.x}
                  className="animate-[charterm-chart-candle-breathe_2.6s_ease-in-out_infinite] motion-reduce:animate-none"
                  style={{ animationDelay: `${(idx % 9) * 140}ms` }}
                >
                  <line
                    x1={bar.x}
                    y1={bar.high}
                    x2={bar.x}
                    y2={bar.low}
                    stroke={tone}
                    strokeOpacity="0.26"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <rect
                    x={bar.x - 7}
                    y={bodyTop}
                    width="14"
                    height={bodyHeight}
                    rx="2"
                    fill={tone}
                    fillOpacity={bull ? "0.18" : "0.14"}
                    stroke={tone}
                    strokeOpacity="0.24"
                    strokeWidth="1"
                  />
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right price scale rail skeleton */}
        <div
          aria-hidden="true"
          className="relative w-14 sm:w-16 shrink-0 border-l border-border/45 bg-background/50"
        >
          {Y_TICKS.map((top, i) => (
            <div
              key={top}
              className="absolute left-2 right-2 -translate-y-1/2 h-2 rounded-sm bg-muted/60 animate-pulse motion-reduce:animate-none"
              style={{ top: `${top}%`, animationDelay: `${i * 120}ms` }}
            />
          ))}
        </div>
      </div>

      {/* Bottom time axis rail skeleton */}
      <div
        aria-hidden="true"
        className="relative h-6 shrink-0 border-t border-border/45 bg-background/50 pr-14 sm:pr-16"
      >
        {X_TICKS.map((left, i) => (
          <div
            key={left}
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 h-2 w-8 rounded-sm bg-muted/55 animate-pulse motion-reduce:animate-none"
            style={{ left: `${left}%`, animationDelay: `${i * 110}ms` }}
          />
        ))}
      </div>

      {/* Centered frosted capsule */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
        <div
          className={cn(
            "inline-flex items-center gap-3 rounded-2xl px-4 py-2.5 shadow-sm",
            FROSTED_TOOLTIP_SURFACE,
          )}
        >
          <Spinner
            size="md"
            variant="dither"
            label={t.chart.loadingData}
            className="text-foreground/75 shrink-0"
          />
          <div className="flex flex-col gap-0.5 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-xs font-semibold tracking-wide text-foreground">
                {symbol}
              </span>
              <span className="rounded border border-border/60 bg-muted/70 px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none text-muted-foreground">
                {tfLabel}
              </span>
            </div>
            <span className="text-[11px] leading-tight text-muted-foreground">
              {t.chart.loadingData}
            </span>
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

const DOOR_LADDER_TICKS = [14, 22, 30, 38, 46, 54, 62, 70, 78, 86] as const;

/**
 * Institutional trader vault doors with Bid/Ask price-ladder seam details.
 * Holds closed over the chart until WebGL2 + overlays finish painting, then
 * parts cleanly left & right so the ready market chart appears already in place.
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
      {/* Left Trader Vault Leaf (BID side) — zero live backdrop-blur on moving leaf for locked 120fps WebGL2 compositing */}
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-y-0 left-0 w-1/2 overflow-hidden border-r border-border bg-card/98 [contain:layout_style_paint] will-change-transform",
          "bg-gradient-to-r from-background via-background/98 to-card/96",
          isOpening
            ? "animate-[charterm-door-open-left_500ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none"
            : isClosing
              ? "animate-[charterm-door-close-left_160ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none"
              : "",
        )}
      >
        {/* Subtle institutional grid */}
        <div className="absolute inset-0 opacity-35 [background-image:radial-gradient(circle,color-mix(in_oklab,var(--border)_85%,transparent)_1px,transparent_1px)] [background-size:24px_24px]" />
        {/* Recessed corner calibration brackets */}
        <div className="absolute top-3 left-3 size-3 border-t border-l border-border/60" />
        <div className="absolute bottom-3 left-3 size-3 border-b border-l border-border/60" />
        {/* Bid depth label near seam */}
        <span className="absolute top-3.5 right-4 font-mono text-[9px] uppercase tracking-[0.22em] text-muted-foreground/65">
          BID · BOOK
        </span>
        {/* Price-ladder caliper ticks along the center seam */}
        {DOOR_LADDER_TICKS.map((top, idx) => (
          <div
            key={top}
            className={cn(
              "absolute right-0 h-px bg-border/75",
              idx % 2 === 0 ? "w-3" : "w-1.5 opacity-70",
            )}
            style={{ top: `${top}%` }}
          />
        ))}
        {/* Subtle Bid/Bull seam hairline */}
        <div className="absolute inset-y-6 right-0 w-[2px] bg-gradient-to-b from-transparent via-bull/35 to-transparent" />
      </div>

      {/* Right Trader Vault Leaf (ASK side) */}
      <div
        aria-hidden="true"
        onAnimationEnd={(e) => {
          if (isOpening && e.target === e.currentTarget) {
            onOpenEnd?.();
          }
        }}
        className={cn(
          "absolute inset-y-0 right-0 w-1/2 overflow-hidden border-l border-border bg-card/98 [contain:layout_style_paint] will-change-transform",
          "bg-gradient-to-l from-background via-background/98 to-card/96",
          isOpening
            ? "animate-[charterm-door-open-right_500ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none"
            : isClosing
              ? "animate-[charterm-door-close-right_160ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none"
              : "",
        )}
      >
        <div className="absolute inset-0 opacity-35 [background-image:radial-gradient(circle,color-mix(in_oklab,var(--border)_85%,transparent)_1px,transparent_1px)] [background-size:24px_24px]" />
        <div className="absolute top-3 right-3 size-3 border-t border-r border-border/60" />
        <div className="absolute bottom-3 right-3 size-3 border-b border-r border-border/60" />
        <span className="absolute top-3.5 left-4 font-mono text-[9px] uppercase tracking-[0.22em] text-muted-foreground/65">
          ASK · TAPE
        </span>
        {DOOR_LADDER_TICKS.map((top, idx) => (
          <div
            key={top}
            className={cn(
              "absolute left-0 h-px bg-border/75",
              idx % 2 === 0 ? "w-3" : "w-1.5 opacity-70",
            )}
            style={{ top: `${top}%` }}
          />
        ))}
        {/* Subtle Ask/Bear seam hairline */}
        <div className="absolute inset-y-6 left-0 w-[2px] bg-gradient-to-b from-transparent via-bear/35 to-transparent" />
      </div>

      {/* Calm doorway vignette clearing smoothly as doors part (chart stays still underneath) */}
      {isOpening ? (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_32%,color-mix(in_oklab,var(--background)_34%,transparent)_100%)] animate-[charterm-door-threshold-fade_480ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-1/2 w-20 -translate-x-1/2 bg-gradient-to-r from-transparent via-foreground/[0.045] to-transparent animate-[charterm-door-seam-glow_460ms_cubic-bezier(0.22,1,0.36,1)_both] will-change-transform motion-reduce:animate-none"
          />
        </>
      ) : null}

      {/* Centered Desk Gate Lock Capsule */}
      <div
        className={cn(
          "relative z-[1] flex flex-col gap-1.5 rounded-xl border border-border/80 px-4 py-2.5 shadow-sm transition-[opacity,transform] duration-200 motion-reduce:transition-none",
          FROSTED_TOOLTIP_SURFACE,
          isOpening ? "opacity-0 scale-95" : "opacity-100 scale-100",
        )}
      >
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            <span
              className={cn(
                "size-1.5 rounded-full",
                isOpening ? "bg-bull" : "bg-primary animate-pulse motion-reduce:animate-none",
              )}
            />
            {t.chart.vaultGateLabel}
          </span>
          <span className="rounded border border-border/60 bg-muted/70 px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none text-muted-foreground">
            {tfLabel}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <Spinner
            size="sm"
            variant="dither"
            label={t.chart.switchingChart}
            className="text-foreground/80 shrink-0"
          />
          <div className="flex items-center gap-1.5 font-mono text-xs font-bold tracking-tight text-foreground">
            {showFrom ? (
              <>
                <span className="text-muted-foreground font-medium">{fromSymbol}</span>
                <ArrowRightIcon
                  className="size-3 text-muted-foreground shrink-0"
                  aria-hidden="true"
                />
              </>
            ) : null}
            <span>{toSymbol}</span>
          </div>
        </div>

        <span className="font-mono text-[10px] leading-tight text-muted-foreground">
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
 * Non-blocking frosted pill shown when switching to a cached symbol that is
 * actively revalidating fresh candles in the background.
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
        "pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-[7] inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px]",
        FROSTED_TOOLTIP_SURFACE,
        className,
      )}
    >
      <Spinner
        size="sm"
        variant="dither"
        label={t.chart.syncingData}
        className="size-3 text-foreground/75 shrink-0"
      />
      <span className="font-mono font-semibold text-foreground">
        {`${symbol} · ${timeframe.toUpperCase()}`}
      </span>
      <span className="text-muted-foreground">{t.chart.syncingData}</span>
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
 * Localized empty/error fallback inside DeskChartFrame when candle loading has
 * settled without bars.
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
      <div className="size-9 rounded-xl border border-border/65 bg-muted/60 flex items-center justify-center text-muted-foreground">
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
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            {localizedErr}
          </p>
        ) : (
          <p className="font-mono text-[11px] text-muted-foreground">{symbol}</p>
        )}
      </div>
      {onRetry ? (
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={onRetry}
          className="gap-1.5 rounded-lg"
        >
          <RefreshCwIcon className="size-3" aria-hidden="true" />
          <span>{t.chart.retry}</span>
        </Button>
      ) : null}
    </div>
  );
}

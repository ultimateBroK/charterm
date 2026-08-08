"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  ActivityIcon,
  BotIcon,
  CandlestickChartIcon,
  CompassIcon,
  LayersIcon,
  TrendingDownIcon,
  TrendingUpIcon,
} from "lucide-react";

import type { DeskSnapshotRow, DeskSessionResponse } from "@/lib/desk";
import { DEFAULT_FOCUS_SYMBOL } from "@/lib/desk/defaults";
import {
  formatRemaining,
  windowRemainingMin,
} from "@/lib/forex/sessions/window-math";
import { fill, useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { MiniSparkline } from "./mini-sparkline";
import { Badge } from "@/components/ui/badge";

function fmt(n: number, decimals: number) {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: Math.min(decimals, 2),
    maximumFractionDigits: decimals,
  });
}

import { isMarketClosed } from "@/lib/forex/holiday-utils";

/** Upgraded Focus Hero tile with dynamic symbol selector, market bias pill, and fully localized labels. */
export function OverviewHero({
  focus,
  session,
  watchlistItems,
  onSelectSymbol,
  className,
}: {
  focus: DeskSnapshotRow | null;
  session?: DeskSessionResponse | null;
  watchlistItems?: DeskSnapshotRow[];
  onSelectSymbol?: (symbol: string) => void;
  className?: string;
}) {
  const { t } = useI18n();
  const symbol = focus?.symbol ?? DEFAULT_FOCUS_SYMBOL;
  const up = focus ? focus.changePct >= 0 : true;
  const dead = !focus || Boolean(focus.error) || focus.bars === 0;

  const isClosed = session?.isClosed || isMarketClosed(new Date());
  const primarySession = isClosed ? null : session?.sessions[0];
  const remMin =
    primarySession && session
      ? windowRemainingMin(session.minuteOfDay, {
          startMin: primarySession.startMin,
          endMin: primarySession.endMin,
        })
      : null;

  // Calculate range bounds & position from sparkline
  const sparkBounds = useMemo(() => {
    if (!focus?.spark?.length) return null;
    const min = Math.min(...focus.spark);
    const max = Math.max(...focus.spark);
    const range = max - min;
    const posPct = range > 0 ? ((focus.last - min) / range) * 100 : 50;
    return { min, max, posPct: Math.max(0, Math.min(100, posPct)) };
  }, [focus]);

  // Market Bias Logic based on changePct & SMA relation
  const marketBias = useMemo(() => {
    if (!focus || dead) return { label: "N/A", tone: "neutral" as const };
    const aboveSma = focus.last >= focus.sma;
    if (focus.changePct > 0.1 && aboveSma) {
      return { label: t.overview.biasBullish, tone: "bull" as const };
    } else if (focus.changePct < -0.1 && !aboveSma) {
      return { label: t.overview.biasBearish, tone: "bear" as const };
    } else {
      return { label: t.overview.biasConsolidating, tone: "neutral" as const };
    }
  }, [focus, dead, t]);

  // SMA distance calculation
  const smaDiff = useMemo(() => {
    if (!focus || dead || !focus.sma) return null;
    const diff = focus.last - focus.sma;
    const diffPct = (diff / focus.sma) * 100;
    return {
      diff,
      diffPct,
      above: diff >= 0,
    };
  }, [focus, dead]);

  // Top symbol quick options
  const topSymbols = useMemo(() => {
    const list = watchlistItems?.map((i) => i.symbol) ?? [
      "XAUUSD",
      "EURUSD",
      "GBPUSD",
      "BTCUSD",
      "USDJPY",
    ];
    return Array.from(new Set(list)).slice(0, 5);
  }, [watchlistItems]);

  const analyzeHref = `/analyze?symbol=${symbol}&tf=${focus?.timeframe ?? "h1"}`;
  const smcHref = `/analyze?symbol=${symbol}&tf=${focus?.timeframe ?? "h1"}&tab=smc`;
  const chatQ = `${symbol} ${(focus?.timeframe ?? "h1").toUpperCase()}: SMC & session overview`;

  return (
    <section
      className={cn(
        "glass-elevated relative flex h-full flex-col justify-between overflow-hidden rounded-2xl p-4 transition-all duration-300 sm:p-5",
        up
          ? "border-bull/25 shadow-[0_0_25px_-5px_rgba(16,185,129,0.12)]"
          : "border-bear/25 shadow-[0_0_25px_-5px_rgba(239,68,68,0.12)]",
        className,
      )}
    >
      {/* Dynamic ambient background glow */}
      <div
        className={cn(
          "pointer-events-none absolute -top-20 -right-20 size-56 rounded-full blur-3xl opacity-20 transition-all duration-500",
          up ? "bg-bull" : "bg-bear",
        )}
      />

      {/* Header: Title + Quick Symbol Selector */}
      <div className="relative z-10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/30 pb-2.5">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.1em] text-muted-foreground uppercase">
              <CompassIcon className="size-3 text-primary" />
              {t.overview.heroFocus}
            </span>
            <span className="rounded-md bg-primary/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-primary uppercase">
              {(focus?.timeframe ?? "h1").toUpperCase()}
            </span>
          </div>

          {/* Quick Symbol Switcher Pills */}
          {topSymbols.length > 0 && onSelectSymbol && (
            <div className="flex items-center gap-1">
              {topSymbols.map((sym) => (
                <button
                  key={sym}
                  onClick={() => onSelectSymbol(sym)}
                  className={cn(
                    "rounded-md px-2 py-0.5 font-mono text-[10px] font-bold transition-all cursor-pointer",
                    sym === symbol
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "bg-muted/40 text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  {sym}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Symbol Info & Price Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-mono text-2xl font-black tracking-tight sm:text-3xl">
              {symbol}
            </h2>
            <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
              {isClosed ? (
                <span className="text-amber-500 font-medium">
                  {" "}
                  · Market Closed (Reopens Mon 04:00 UTC+7)
                </span>
              ) : primarySession ? (
                <span className="text-foreground/80">
                  {" "}
                  · {t.overview.sessionLabel} {primarySession.label}
                  {remMin != null ? ` (${formatRemaining(remMin)})` : ""}
                </span>
              ) : null}
            </p>
          </div>

          {!dead && focus ? (
            <div className="flex flex-col items-end gap-1.5">
              <Badge
                variant={up ? "bull" : "bear"}
                dot
                className="px-3 py-1 font-mono text-[13px] font-bold tabular-nums shadow-sm"
              >
                {up ? (
                  <ArrowUpRightIcon className="size-4" />
                ) : (
                  <ArrowDownRightIcon className="size-4" />
                )}
                {up ? "+" : ""}
                {focus.changePct.toFixed(2)}%
              </Badge>

              {/* Market Bias Pill */}
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase shadow-xs",
                  marketBias.tone === "bull" &&
                    "bg-bull/15 text-bull border border-bull/30",
                  marketBias.tone === "bear" &&
                    "bg-bear/15 text-bear border border-bear/30",
                  marketBias.tone === "neutral" &&
                    "bg-muted/50 text-muted-foreground border border-border/40",
                )}
              >
                {marketBias.tone === "bull" ? (
                  <TrendingUpIcon className="size-3" />
                ) : marketBias.tone === "bear" ? (
                  <TrendingDownIcon className="size-3" />
                ) : (
                  <ActivityIcon className="size-3" />
                )}
                {marketBias.label}
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {/* Main Price Display & SMA Metrics */}
      <div className="relative z-10 mt-3.5 rounded-xl border border-border/40 bg-muted/20 p-3">
        <div className="flex items-baseline justify-between">
          <div>
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block">
              {t.overview.livePrice}
            </span>
            <p
              className={cn(
                "font-mono text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl",
                dead && "text-muted-foreground",
              )}
            >
              {dead || !focus ? "—" : fmt(focus.last, focus.decimals)}
            </p>
          </div>

          {!dead && focus && smaDiff && (
            <div className="text-right font-mono text-[11px]">
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block">
                {t.overview.smaIndicator}
              </span>
              <span className="font-bold text-foreground">
                {fmt(focus.sma, focus.decimals)}
              </span>
              <span
                className={cn(
                  "block text-[10px] font-bold tabular-nums",
                  smaDiff.above ? "text-bull" : "text-bear",
                )}
              >
                {smaDiff.above ? "+" : ""}
                {smaDiff.diff.toFixed(2)} ({smaDiff.above ? "+" : ""}
                {smaDiff.diffPct.toFixed(2)}%)
              </span>
            </div>
          )}
        </div>

        {/* Intraday Range / Min-Max Gauge */}
        {!dead && focus && sparkBounds ? (
          <div className="mt-3 border-t border-border/30 pt-2.5 space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground">
              <span>
                {t.overview.low}:{" "}
                <span className="font-bold text-foreground/90">
                  {fmt(sparkBounds.min, focus.decimals)}
                </span>
              </span>
              <span className="font-sans text-[9px] font-bold uppercase text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                {fill(t.overview.rangePosition, { n: sparkBounds.posPct.toFixed(0) })}
              </span>
              <span>
                {t.overview.high}:{" "}
                <span className="font-bold text-foreground/90">
                  {fmt(sparkBounds.max, focus.decimals)}
                </span>
              </span>
            </div>
            <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted/80">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-500",
                  up ? "bg-bull" : "bg-bear",
                )}
                style={{ width: `${sparkBounds.posPct}%` }}
              />
            </div>
          </div>
        ) : (
          <p className="mt-2 text-[12px] text-muted-foreground">
            {t.overview.heroLoading}
          </p>
        )}
      </div>

      {/* Sparkline Visual */}
      <div className="relative z-10 mt-3 min-h-[44px]">
        {focus?.spark?.length ? (
          <MiniSparkline
            values={focus.spark}
            positive={up}
            className="h-11 w-full max-w-none"
            width={320}
            height={44}
            strokeWidth={2}
            fill
          />
        ) : (
          <div className="h-11 w-full rounded-md bg-muted/10 animate-pulse" />
        )}
      </div>

      {/* Structured Action Buttons */}
      <div className="relative z-10 mt-3.5 flex flex-wrap gap-2">
        <Link
          href={analyzeHref}
          className={cn(
            "inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-bold shadow-sm transition-all",
            "bg-primary text-primary-foreground hover:bg-primary/90 active:scale-[0.98]",
          )}
        >
          <CandlestickChartIcon className="size-3.5" />
          {t.overview.heroAnalyze}
        </Link>
        <Link
          href={smcHref}
          className={cn(
            "glass-chip inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-all",
            "hover:border-primary/50 hover:text-primary active:scale-[0.98]",
          )}
        >
          <LayersIcon className="size-3.5 text-primary" />
          {t.overview.smcStructure}
        </Link>
        <Link
          href={`/chat?q=${encodeURIComponent(chatQ)}`}
          className={cn(
            "glass-chip inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-all",
            "hover:border-primary/50 hover:text-primary active:scale-[0.98]",
          )}
        >
          <BotIcon className="size-3.5 text-primary" />
          {t.overview.heroChatAi}
        </Link>
      </div>
    </section>
  );
}

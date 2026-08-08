"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  MessageSquareIcon,
  MinusIcon,
  RefreshCwIcon,
} from "lucide-react";

import { ForecastChart } from "@/components/charts/forecast-chart";
import { DeskLoadingState } from "@/components/loaders/dot-matrix";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/reui/dropdown-menu";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import { barsToCandleData } from "@/lib/forex/candle";
import { listForexSymbols, type ForexSymbol } from "@/lib/forex/instruments";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { DEFAULT_FOCUS_SYMBOL, DEFAULT_FORECAST_SYMBOLS } from "@/lib/desk/defaults";
import type { DeskForecastResponse } from "@/lib/desk/forecast";

import { DeskCard } from "./desk-card";
import { EmptyState } from "./empty-state";
import { PageHeader } from "./page-header";

const TIMEFRAMES = ["m5", "m15", "h1", "h4", "d1"] as const;
// Client-safe copies of lib/desk/forecast constants (that module is server-only —
// importing it from a client component breaks the Turbopack build).
const FIT_LENGTHS = [100, 200, 300, 400] as const;
const HORIZONS = [20, 50, 100] as const;

function formatPrice(v: number) {
  const a = Math.abs(v);
  if (a >= 1000) return v.toFixed(0);
  if (a >= 100) return v.toFixed(2);
  if (a >= 1) return v.toFixed(4);
  return v.toFixed(5);
}

function candleLabel(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

export function ForecastPageComponent() {
  const { t } = useI18n();
  const [symbol, setSymbol] = useState<string>(DEFAULT_FOCUS_SYMBOL);
  const [timeframe, setTimeframe] = useState<string>("h1");
  const [autoLength, setAutoLength] = useState(true);
  const [fitLength, setFitLength] = useState<number>(100);
  const [forecastBars, setForecastBars] = useState<number>(50);

  const allSymbols = listForexSymbols();
  const displaySymbols = DEFAULT_FORECAST_SYMBOLS.includes(symbol as ForexSymbol)
    ? DEFAULT_FORECAST_SYMBOLS
    : [...DEFAULT_FORECAST_SYMBOLS, symbol as ForexSymbol];

  const params = new URLSearchParams({
    symbol,
    timeframe,
    autoLength: String(autoLength),
    fitLength: String(fitLength),
    forecastBars: String(forecastBars),
  });
  const url = `/api/desk/forecast?${params.toString()}`;

  const { data, error, loading, refetch } =
    useDeskFetch<DeskForecastResponse>(url);

  const segBtn = (active: boolean) =>
    cn(
      "rounded-md px-2.5 py-1.5 font-mono text-[11px] font-semibold uppercase touch-manipulation transition-colors",
      active
        ? "bg-primary-soft text-primary shadow-sm"
        : "text-muted-foreground hover:text-foreground/80",
    );

  const directionBadge = (() => {
    if (!data) return null;
    const d = data.result.direction;
    if (d === "up")
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
          <ArrowUpIcon className="size-3" /> {t.forecast.up}
        </span>
      );
    if (d === "down")
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2 py-0.5 text-[11px] font-semibold text-red-500">
          <ArrowDownIcon className="size-3" /> {t.forecast.down}
        </span>
      );
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
        <MinusIcon className="size-3" /> {t.forecast.flat}
      </span>
    );
  })();

  const confidenceLabel = (() => {
    if (!data) return null;
    const c = data.result.confidence;
    const map = {
      high: { text: t.forecast.high, cls: "text-emerald-600 dark:text-emerald-400" },
      medium: { text: t.forecast.medium, cls: "text-amber-600 dark:text-amber-400" },
      low: { text: t.forecast.low, cls: "text-red-500" },
    } as const;
    const m = map[c];
    return <span className={cn("text-sm font-semibold tabular-nums", m.cls)}>{m.text}</span>;
  })();

  const lastForecast = data?.result.forecast[data.result.forecast.length - 1];
  const lastUcl = data?.result.ucl[data.result.ucl.length - 1];
  const lastLcl = data?.result.lcl[data.result.lcl.length - 1];

  const candles = data
    ? barsToCandleData(
        data.bars.map((b) => ({
          timestamp: b.timestamp,
          open: b.open,
          high: b.high,
          low: b.low,
          close: b.close,
        })),
        candleLabel,
      )
    : [];

  const chatQ = `forecast ${symbol} timeframe ${timeframe} fitLength ${autoLength ? "auto" : fitLength} forecastBars ${forecastBars}`;

  const stat = (label: string, value: React.ReactNode) => (
    <div className="glass-inset flex flex-col gap-0.5 rounded-xl px-3 py-2.5">
      <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className="text-sm font-semibold tabular-nums">{value}</span>
    </div>
  );

  return (
    <div className="flex flex-col gap-2 sm:gap-2.5">
      <PageHeader
        title={t.forecast.title}
        description={t.forecast.description}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={refetch}
              disabled={loading}
              className="h-8 border-border/60"
            >
              <RefreshCwIcon
                className={cn("size-3.5", loading && "animate-spin")}
                aria-hidden
              />
              <span className="hidden sm:inline">{t.common.refresh}</span>
            </Button>
            <Button
              asChild
              size="sm"
              variant="secondary"
              className="h-8 bg-primary-soft text-primary hover:bg-primary/25"
            >
              <Link href={`/chat?q=${encodeURIComponent(chatQ)}`}>
                <MessageSquareIcon className="size-3.5" aria-hidden />
                <span className="hidden sm:inline">{t.common.chat}</span>
              </Link>
            </Button>
          </>
        }
      />

      {/* Controls */}
      <DeskCard
        flush
        title={t.forecast.fitLength}
        action={
          <label className="flex cursor-pointer items-center gap-2 text-[11px] text-muted-foreground">
            <span>{t.forecast.autoLength}</span>
            <Switch
              size="sm"
              checked={autoLength}
              onCheckedChange={setAutoLength}
              aria-label={t.forecast.autoLength}
            />
          </label>
        }
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3">
          {/* Symbol chips */}
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t.common.pair}>
            {displaySymbols.map((s) => {
              const on = symbol === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSymbol(s)}
                  className={cn(segBtn(on), "uppercase")}
                >
                  {s}
                </button>
              );
            })}

            {/* Dropdown for selecting any other pair */}
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 gap-1 px-2 font-mono text-[11px] font-semibold uppercase border-border/60 bg-background/50 hover:bg-accent"
                  >
                    <ChevronDownIcon className="size-3 opacity-70" />
                    <span>{t.common.all || "Tất cả"}</span>
                  </Button>
                }
              />
              <DropdownMenuContent align="start" className="w-48 max-h-64 overflow-y-auto">
                <DropdownMenuLabel>{t.common.pair}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuRadioGroup value={symbol} onValueChange={setSymbol}>
                  {allSymbols.map((s) => (
                    <DropdownMenuRadioItem key={s} value={s} className="font-mono text-xs font-semibold uppercase">
                      {s}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <span className="hidden h-4 w-px bg-border sm:block" />

          {/* Timeframe */}
          <div
            className="glass-chip flex rounded-lg p-0.5"
            role="group"
            aria-label={t.common.timeframe}
          >
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setTimeframe(tf)}
                className={segBtn(timeframe === tf)}
              >
                {tf}
              </button>
            ))}
          </div>

          <span className="hidden h-4 w-px bg-border sm:block" />

          {/* Fit length (manual mode) */}
          {!autoLength ? (
            <div
              className="glass-chip flex rounded-lg p-0.5"
              role="group"
              aria-label={t.forecast.fitLength}
            >
              {FIT_LENGTHS.map((len) => (
                <button
                  key={len}
                  type="button"
                  onClick={() => setFitLength(len)}
                  className={segBtn(fitLength === len)}
                >
                  {len}
                </button>
              ))}
            </div>
          ) : null}

          {/* Forecast horizon */}
          <div
            className="glass-chip flex rounded-lg p-0.5"
            role="group"
            aria-label={t.forecast.forecastBars}
          >
            {HORIZONS.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setForecastBars(h)}
                className={segBtn(forecastBars === h)}
              >
                {h}
              </button>
            ))}
          </div>
        </div>
      </DeskCard>

      {/* Chart */}
      <DeskCard
        title={`${data?.symbol ?? symbol} · ${timeframe}`}
        description={
          data
            ? `${data.barCount} bar · ${t.forecast.fitLength}: ${data.result.bestLength}`
            : undefined
        }
      >
        {loading && !data ? (
          <DeskLoadingState label={t.common.loading} />
        ) : error ? (
          <EmptyState
            title="Forecast"
            description={error}
            action={
              <Button size="sm" variant="outline" onClick={refetch}>
                <RefreshCwIcon className="size-3.5" aria-hidden />
                {t.common.refresh}
              </Button>
            }
          />
        ) : data ? (
          <ForecastChart
            id="desk-forecast"
            data={candles}
            result={data.result}
            hybrid={data.hybrid}
            height={540}
          />
        ) : (
          <DeskLoadingState label={t.common.loading} />
        )}
      </DeskCard>

      {/* Stats */}
      {data ? (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
            {data.hybrid ? (
              <>
                {stat(
                  "Confluence Rating",
                  <span className="inline-flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-400">
                    {data.hybrid.confluenceScore}%
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] uppercase tracking-wider font-semibold">
                      {data.hybrid.confluenceBias}
                    </span>
                  </span>,
                )}
                {stat(
                  "SMC Target",
                  data.hybrid.smcTargets.length > 0 ? (
                    <span className="font-mono text-amber-500 font-semibold">
                      {formatPrice(data.hybrid.smcTargets[0]!.price)}
                      <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                        {data.hybrid.smcTargets[0]!.type.toUpperCase()}
                      </span>
                    </span>
                  ) : (
                    "—"
                  ),
                )}
              </>
            ) : null}
            {stat(t.forecast.direction, directionBadge)}
            {stat(t.forecast.r, data.result.r.toFixed(3))}
            {stat(t.forecast.r2, data.result.r2.toFixed(3))}
            {stat(t.forecast.confidence, confidenceLabel)}
            {stat(
              t.forecast.accuracy,
              data.result.accuracy === null ? "—" : (
                <>
                  {(data.result.accuracy * 100).toFixed(0)}%
                  <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                    {data.result.accuracySamples} {t.forecast.accuracySamples}
                  </span>
                </>
              ),
            )}
            {stat(
              t.forecast.projectedPrice,
              lastForecast && lastUcl && lastLcl ? (
                <>
                  {formatPrice(lastForecast.value)}{" "}
                  <span className="text-[10px] font-normal text-muted-foreground">
                    ({formatPrice(lastLcl.value)}–{formatPrice(lastUcl.value)})
                  </span>
                </>
              ) : (
                "—"
              ),
            )}
          </div>

          <p className="text-[11px] leading-relaxed text-muted-foreground/80">
            {t.forecast.disclaimer}
          </p>
          {data.note ? (
            <p className="text-[11px] leading-relaxed text-muted-foreground/60">
              {data.note}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

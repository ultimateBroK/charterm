"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ActivityIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  DicesIcon,
  GlobeIcon,
  MessageSquareIcon,
  MinusIcon,
  RefreshCwIcon,
  SparklesIcon,
  TargetIcon,
  ZapIcon,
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
import { localizeError, useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { DEFAULT_FOCUS_SYMBOL } from "@/lib/desk/defaults";
import type { DeskForecastResponse } from "@/lib/desk/forecast";

import { DeskCard } from "./desk-card";
import { EmptyState } from "./empty-state";
import { PageHeader } from "./page-header";

const TIMEFRAMES = ["m5", "m15", "h1", "h4", "d1"] as const;
const FIT_LENGTHS = [100, 200, 300, 400] as const;
const HORIZONS = [20, 50, 100] as const;

// 4 popular shortcut pairs for non-cluttered top control bar
const TOP_SHORTCUT_PAIRS = ["XAUUSD", "EURUSD", "BTCUSD", "NAS100"] as const;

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
  const { t, locale } = useI18n();
  const isVi = locale === "vi";

  const [symbol, setSymbol] = useState<string>(DEFAULT_FOCUS_SYMBOL);
  const [timeframe, setTimeframe] = useState<string>("h1");
  const [autoLength, setAutoLength] = useState(true);
  const [fitLength, setFitLength] = useState<number>(100);
  const [forecastBars, setForecastBars] = useState<number>(50);

  const allSymbols = listForexSymbols();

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
        ? "bg-primary-soft text-primary shadow-xs"
        : "text-muted-foreground hover:text-foreground/80",
    );

  const directionBadge = (() => {
    if (!data) return null;
    const d = data.result.direction;
    if (d === "up")
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
          <ArrowUpIcon className="size-3.5" /> {t.forecast.up.toUpperCase()} (BULLISH)
        </span>
      );
    if (d === "down")
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-bold text-red-500">
          <ArrowDownIcon className="size-3.5" /> {t.forecast.down.toUpperCase()} (BEARISH)
        </span>
      );
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-xs font-bold text-muted-foreground">
        <MinusIcon className="size-3.5" /> {t.forecast.flat.toUpperCase()} (NEUTRAL)
      </span>
    );
  })();

  const confidenceBadge = (() => {
    if (!data) return null;
    const c = data.result.confidence;
    const map = {
      high: { text: `${t.forecast.high} (High)`, cls: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30" },
      medium: { text: `${t.forecast.medium}`, cls: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30" },
      low: { text: `${t.forecast.low} (Low)`, cls: "bg-red-500/15 text-red-500 border-red-500/30" },
    } as const;
    const m = map[c];
    return (
      <span className={cn("inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold", m.cls)}>
        {m.text}
      </span>
    );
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

  const isShortcutSymbol = TOP_SHORTCUT_PAIRS.includes(symbol as typeof TOP_SHORTCUT_PAIRS[number]);

  return (
    <div className="flex flex-col gap-3">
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

      {/* Compact Non-Cluttered Control Bar */}
      <DeskCard
        flush
        title={isVi ? "Tham số Dự báo & Cặp Giao dịch" : "Forecast Parameters & Pair"}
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
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-x-4">
          {/* Symbol Selector: 4 top shortcuts + Dropdown */}
          <div className="flex items-center gap-1.5" role="group" aria-label={t.common.pair}>
            {TOP_SHORTCUT_PAIRS.map((s) => {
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

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="outline"
                    size="sm"
                    className={cn(
                      "h-7 gap-1 px-2.5 font-mono text-[11px] font-semibold uppercase border-border/60 bg-background/50 hover:bg-accent",
                      !isShortcutSymbol && "bg-primary-soft text-primary border-primary/40",
                    )}
                  >
                    <span>{!isShortcutSymbol ? symbol : (t.common.all || "Tất cả")}</span>
                    <ChevronDownIcon className="size-3 opacity-70" />
                  </Button>
                }
              />
              <DropdownMenuContent align="start" className="w-52 max-h-64 overflow-y-auto">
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
                {tf.toUpperCase()}
              </button>
            ))}
          </div>

          <span className="hidden h-4 w-px bg-border sm:block" />

          {/* Fit length (manual mode) */}
          {!autoLength ? (
            <>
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
              <span className="hidden h-4 w-px bg-border sm:block" />
            </>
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
                {h}b
              </button>
            ))}
          </div>
        </div>
      </DeskCard>

      {/* Executive Summary Hero Banner */}
      {data ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* Quick Verdict */}
          <div
            className={cn(
              "glass-surface relative overflow-hidden rounded-2xl p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between",
              data.result.direction === "up"
                ? "bg-gradient-to-br from-emerald-500/[0.14] via-emerald-500/[0.04] to-transparent"
                : data.result.direction === "down"
                  ? "bg-gradient-to-br from-rose-500/[0.14] via-rose-500/[0.04] to-transparent"
                  : "bg-gradient-to-br from-amber-500/[0.06] via-background/40 to-transparent",
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                <SparklesIcon className="size-3 text-primary" /> Quick Verdict
              </span>
              {directionBadge}
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-2xl font-black font-mono tracking-tight text-foreground tabular-nums">
                {lastForecast ? formatPrice(lastForecast.value) : "—"}
              </span>
              <span className="text-xs font-semibold text-muted-foreground">
                {isVi ? "Mục tiêu" : "Target"}
              </span>
            </div>
            {lastUcl && lastLcl ? (
              <div className="text-[11px] font-mono text-muted-foreground opacity-80 mt-1.5">
                {isVi ? "Dải tin cậy:" : "Range:"} {formatPrice(lastLcl.value)} – {formatPrice(lastUcl.value)}
              </div>
            ) : null}
            <div className={cn(
              "absolute -bottom-6 -right-6 size-24 rounded-full blur-3xl pointer-events-none",
              data.result.direction === "up" ? "bg-emerald-500/[0.08]" : data.result.direction === "down" ? "bg-rose-500/[0.08]" : "bg-amber-500/[0.04]",
            )} />
          </div>

          {/* Confluence Rating */}
          <div className="glass-surface relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-500/[0.12] via-emerald-500/[0.03] to-transparent p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                <ZapIcon className="size-3 text-emerald-500" /> {data.hybrid?.convergenceStatus?.isTripleConvergence ? "✨ Triple Convergence" : "Hybrid Confluence"}
              </span>
              <span className={cn(
                "text-xs font-bold px-2 py-0.5 rounded-md uppercase border",
                data.hybrid?.convergenceStatus?.isTripleConvergence
                  ? "text-amber-500 bg-amber-500/10 border-amber-500/30 animate-pulse"
                  : "text-emerald-500 bg-emerald-500/10 border-emerald-500/20"
              )}>
                {data.hybrid?.confluenceBias.toUpperCase() ?? "N/A"}
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="text-2xl font-black font-mono tabular-nums text-foreground">
                {data.hybrid?.convergenceStatus?.uciScore ?? data.hybrid?.confluenceScore ?? 0}%
              </span>
              <span className="text-xs font-semibold text-muted-foreground">
                {data.hybrid?.convergenceStatus?.isTripleConvergence ? (isVi ? "Điểm UCI Hợp Lưu" : "UCI Score") : (isVi ? "Độ hợp lưu" : "Confluence")}
              </span>
            </div>
            <div className="w-full bg-muted/60 rounded-full h-1.5 mt-2.5 overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all",
                  data.hybrid?.convergenceStatus?.isTripleConvergence ? "bg-amber-500" : "bg-emerald-500"
                )}
                style={{ width: `${data.hybrid?.convergenceStatus?.uciScore ?? data.hybrid?.confluenceScore ?? 0}%` }}
              />
            </div>
            <div className="absolute -bottom-6 -right-6 size-24 rounded-full bg-emerald-500/[0.08] blur-3xl pointer-events-none" />
          </div>

          {/* Monte Carlo Top Hit Probability */}
          <div className="glass-surface relative overflow-hidden rounded-2xl bg-gradient-to-br from-fuchsia-500/[0.14] via-fuchsia-500/[0.04] to-transparent p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-fuchsia-500 flex items-center gap-1">
                <DicesIcon className="size-3" /> Monte Carlo (1k Paths)
              </span>
              <span className="text-[10px] font-bold text-fuchsia-400 bg-fuchsia-500/10 border border-fuchsia-500/20 px-2 py-0.5 rounded-md uppercase">
                {isVi ? "Xác suất max" : "Max Prob"}
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="text-2xl font-black font-mono text-fuchsia-500 dark:text-fuchsia-400 tabular-nums">
                {data.hybrid?.monteCarlo?.targetHitProbabilities.length
                  ? `${Math.round(data.hybrid.monteCarlo.targetHitProbabilities[0]!.hitProbability * 100)}%`
                  : "—"}
              </span>
              <span className="text-xs font-medium text-muted-foreground truncate max-w-[130px]">
                {data.hybrid?.monteCarlo?.targetHitProbabilities.length
                  ? data.hybrid.monteCarlo.targetHitProbabilities[0]!.label
                  : "Target"}
              </span>
            </div>
            <div className="text-[11px] font-mono text-muted-foreground/80 mt-1.5">
              {data.hybrid?.monteCarlo?.targetHitProbabilities.length
                ? `${isVi ? "Mức giá" : "Price"}: ${formatPrice(data.hybrid.monteCarlo.targetHitProbabilities[0]!.price)}`
                : isVi ? "Chưa chọn target" : "No target"}
            </div>
            <div className="absolute -bottom-6 -right-6 size-24 rounded-full bg-fuchsia-500/[0.08] blur-3xl pointer-events-none" />
          </div>

          {/* Model Accuracy & Confidence */}
          <div className="glass-surface relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-500/[0.12] via-blue-500/[0.03] to-transparent p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                <ActivityIcon className="size-3 text-blue-500" /> {t.forecast.confidence} & R²
              </span>
              {confidenceBadge}
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-2xl font-black font-mono text-foreground tabular-nums">
                R²={data.result.r2.toFixed(2)}
              </span>
              <span className="text-xs font-medium text-muted-foreground">
                (R={data.result.r.toFixed(2)})
              </span>
            </div>
            <div className="text-[11px] font-mono text-muted-foreground opacity-80 mt-1.5">
              Walk-forward hit-rate:{" "}
              <span className="font-semibold text-foreground">
                {data.result.accuracy !== null ? `${(data.result.accuracy * 100).toFixed(0)}%` : "N/A"}
              </span>
            </div>
            <div className="absolute -bottom-6 -right-6 size-24 rounded-full bg-blue-500/[0.08] blur-3xl pointer-events-none" />
          </div>
        </div>
      ) : null}

      {/* Main Chart Section */}
      <DeskCard
        title={`${data?.symbol ?? symbol} · ${timeframe.toUpperCase()}`}
        description={
          data
            ? `${data.barCount} ${isVi ? "nến lịch sử" : "historical bars"} · ${t.forecast.fitLength}: ${data.result.bestLength} bars · ${isVi ? "Dự phóng" : "Horizon"}: ${data.result.forecast.length} bars`
            : undefined
        }
      >
        {loading && !data ? (
          <DeskLoadingState label={t.common.loading} />
        ) : error ? (
          <EmptyState
            title={t.forecast.failed}
            description={localizeError(error, locale)}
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

      {/* Detailed Technical Breakdown Grid */}
      {data?.hybrid ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {/* Card 1: Monte Carlo & GARCH Volatility */}
          <div className="glass-surface relative overflow-hidden rounded-2xl p-4 space-y-3 shadow-2xs">
            <div className="flex items-center gap-2 border-b glass-hairline pb-2.5">
              <DicesIcon className="size-4 text-fuchsia-500" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                {isVi ? "Mô phỏng Xác suất Monte Carlo & Volatility" : "Monte Carlo Probability & Volatility"}
              </h4>
            </div>

            <div className="space-y-2 text-xs">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase">
                {isVi ? "Xác suất Chạm Target (1,000 simulations):" : "Target Hit Probabilities (1k paths):"}
              </span>
              {data.hybrid.monteCarlo?.targetHitProbabilities.length ? (
                <div className="space-y-2">
                  {data.hybrid.monteCarlo.targetHitProbabilities.map((hit, i) => {
                    const pct = Math.round(hit.hitProbability * 100);
                    return (
                      <div key={i} className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="font-medium text-foreground truncate max-w-[170px]">
                            {hit.label} ({formatPrice(hit.price)})
                          </span>
                          <span className="font-mono font-bold text-fuchsia-500 dark:text-fuchsia-400">
                            {pct}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all",
                              pct >= 70
                                ? "bg-emerald-500"
                                : pct >= 40
                                  ? "bg-amber-500"
                                  : "bg-red-500",
                            )}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-xs text-muted-foreground">{isVi ? "Chưa có mục tiêu SMC" : "No SMC targets"}</div>
              )}

              {data.hybrid.garch ? (
                <div className="mt-3 pt-2 border-t glass-hairline flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">GARCH Volatility Regime:</span>
                  <span className="font-mono font-semibold uppercase text-foreground">
                    {data.hybrid.garch.regime} ({data.hybrid.garch.volatilityRatio.toFixed(2)}x)
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          {/* Card 2: SMC / ICT Order Flow & Targets */}
          <div className="glass-surface relative overflow-hidden flex flex-col rounded-2xl p-4 space-y-3 shadow-2xs">
            <div className="flex items-center gap-2 border-b glass-hairline pb-2.5 shrink-0">
              <TargetIcon className="size-4 text-amber-500" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                {isVi ? "Cấu trúc Thị trường SMC & Magnet Targets" : "SMC Market Structure & Magnet Targets"}
              </h4>
            </div>

            <div className="flex flex-col flex-1 min-h-0 space-y-2 text-xs">
              <div className="flex justify-between items-center text-[11px] shrink-0">
                <span className="text-muted-foreground">{isVi ? "Số vùng Nam hút giá (FVG / Liquidity):" : "Price Magnets (FVG / Liquidity):"}</span>
                <span className="font-mono font-bold text-amber-500">
                  {data.hybrid.smcTargets.length} Targets
                </span>
              </div>

              {data.hybrid.smcTargets.length ? (
                <div className="flex-1 min-h-0 space-y-1.5 max-h-72 sm:max-h-80 overflow-y-auto pr-1 [scrollbar-width:thin]">
                  {data.hybrid.smcTargets.map((t, idx) => (
                    <div
                      key={idx}
                      className="glass-inset flex items-center justify-between rounded-lg p-2 text-[11px] font-mono hover:bg-muted/60 transition-colors"
                    >
                      <span className="font-medium text-foreground">{t.label}</span>
                      <span className="font-bold text-amber-500">{formatPrice(t.price)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-muted-foreground">{isVi ? "Không phát hiện vùng FVG/Liquidity gần" : "No active FVG/Liquidity near price"}</div>
              )}
            </div>
          </div>

          {/* Card 3: Inter-market Correlation & Regression Stats */}
          <div className="glass-surface relative overflow-hidden rounded-2xl p-4 space-y-3 shadow-2xs">
            <div className="flex items-center gap-2 border-b glass-hairline pb-2.5">
              <GlobeIcon className="size-4 text-blue-500" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                {isVi ? "Liên thị trường & Thống kê Hồi quy" : "Inter-market & Regression Stats"}
              </h4>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">{isVi ? "Tương quan Pearson với DXY:" : "Pearson Correlation (DXY):"}</span>
                <span className="font-mono font-bold text-foreground">
                  {data.hybrid.dxyCorrelation !== null && data.hybrid.dxyCorrelation !== undefined
                    ? `${data.hybrid.dxyCorrelation.toFixed(2)}`
                    : "N/A"}
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">{isVi ? "Hệ số Xác định (Fit R²):" : "Coefficient of Determination (R²):"}</span>
                <span className="font-mono font-bold text-foreground">
                  {data.result.r2.toFixed(3)}
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">{isVi ? "Độ dài Trendline Tối ưu:" : "Optimal Fit Window:"}</span>
                <span className="font-mono font-semibold text-foreground">
                  {data.result.bestLength} bars
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Walk-Forward Accuracy:</span>
                <span className="font-mono font-bold text-emerald-500">
                  {data.result.accuracy !== null
                    ? `${(data.result.accuracy * 100).toFixed(0)}% (${data.result.accuracySamples} ${isVi ? "mẫu" : "windows"})`
                    : "N/A"}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Disclaimers & Notes */}
      {data ? (
        <div className="space-y-1 text-[11px] text-muted-foreground/80">
          <p>{t.forecast.disclaimer}</p>
          {data.note ? <p className="opacity-70">{data.note}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

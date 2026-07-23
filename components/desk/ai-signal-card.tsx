"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ChevronDownIcon,
  CrosshairIcon,
  Loader2Icon,
  ShieldAlertIcon,
  SparklesIcon,
  TargetIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  MinusIcon,
  LayersIcon,
  CheckCircle2Icon,
  AlertTriangleIcon,
  BookmarkIcon,
  BookmarkCheckIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  type InterpretSignalResult,
  resolveSignalTier,
} from "@/lib/desk/interpret";
import type { DeskSeriesIndicators } from "@/lib/desk/types";
import type { DeskSmcResponse } from "@/lib/desk/smc";
import {
  createBacktestRecord,
  getBacktestRecords,
  formatConciseEntryZone,
} from "@/lib/desk/backtest";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { Alert, AlertTitle } from "@/components/reui/alert";
import { DeskCard } from "./desk-card";

type Props = {
  symbol: string;
  timeframe: string;
  last: number;
  decimals: number;
  bars?: Array<{ open: number; high: number; low: number; close: number }>;
  changePct?: number;
  trend?: string;
  indicators: DeskSeriesIndicators;
  smc: DeskSmcResponse;
};

function ConfidencePips({ level }: { level: "low" | "medium" | "high" }) {
  const n = level === "high" ? 3 : level === "medium" ? 2 : 1;
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden>
      {[1, 2, 3].map((i) => (
        <span
          key={i}
          className={cn(
            "h-1.5 w-3 rounded-sm",
            i <= n ? "bg-current opacity-90" : "bg-current opacity-20",
          )}
        />
      ))}
    </span>
  );
}

function StanceDot({
  stance,
}: {
  stance: "bullish" | "bearish" | "neutral" | "mixed";
}) {
  return (
    <span
      className={cn(
        "size-1.5 shrink-0 rounded-full",
        stance === "bullish" && "bg-bull",
        stance === "bearish" && "bg-bear",
        stance === "mixed" && "bg-warn",
        stance === "neutral" && "bg-muted-foreground/50",
      )}
    />
  );
}

const CACHE_KEY = "desk:ai_signal_cache_v1";

function getCachedSignal(
  symbol: string,
  timeframe: string,
  locale: string,
): InterpretSignalResult | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const store = JSON.parse(raw);
    const key = `${symbol.toUpperCase()}_${timeframe.toLowerCase()}_${locale.toLowerCase()}`;
    return store[key] || null;
  } catch {
    return null;
  }
}

function setCachedSignal(
  symbol: string,
  timeframe: string,
  locale: string,
  result: InterpretSignalResult,
) {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    const store = raw ? JSON.parse(raw) : {};
    const key = `${symbol.toUpperCase()}_${timeframe.toLowerCase()}_${locale.toLowerCase()}`;
    store[key] = result;
    localStorage.setItem(CACHE_KEY, JSON.stringify(store));
  } catch {
    /* ignore */
  }
}

export function AiSignalCard({
  symbol,
  timeframe,
  last,
  decimals,
  bars,
  changePct,
  trend,
  indicators,
  smc,
}: Props) {
  const { t, locale } = useI18n();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<InterpretSignalResult | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [showDebug, setShowDebug] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [savedRecordId, setSavedRecordId] = useState<string | null>(null);

  const run = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSavedRecordId(null);
    try {
      const res = await fetch("/api/desk/interpret", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          symbol,
          timeframe,
          last,
          decimals,
          bars,
          changePct,
          trend,
          locale,
          indicators: {
            ema: {
              ema21: indicators.ema.ema21,
              ema34: indicators.ema.ema34,
              ema89: indicators.ema.ema89,
              alignment: indicators.ema.alignment,
              priceVsEma: indicators.ema.priceVsEma,
              overlay: [],
            },
            classic: {
              ...indicators.classic,
              overlay: [],
            },
            pivot: indicators.pivot,
            sr: indicators.sr,
          },
          smc: {
            structure: smc.structure,
            fvg: smc.fvg,
            orderBlocks: smc.orderBlocks,
            liquidity: smc.liquidity,
            premiumDiscount: smc.premiumDiscount,
            nearestLevels: smc.nearestLevels,
            mtf: smc.mtf,
            modelBrief: smc.modelBrief,
            bars: smc.bars,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || data.hint || t.analyze.aiFailed);
      }
      const parsed = data as InterpretSignalResult;
      setResult(parsed);
      setCachedSignal(symbol, timeframe, locale, parsed);
    } catch (e) {
      setError(e instanceof Error ? e.message : t.analyze.aiFailed);
    } finally {
      setLoading(false);
    }
  }, [
    symbol,
    timeframe,
    last,
    decimals,
    changePct,
    trend,
    locale,
    indicators,
    smc,
    t.analyze.aiFailed,
  ]);

  // Restore cached signal or reset/re-run state when symbol, timeframe, or locale changes
  useEffect(() => {
    const cached = getCachedSignal(symbol, timeframe, locale);
    if (cached) {
      setResult(cached);
    } else if (result && result.locale !== locale && !loading) {
      void run();
    } else {
      setResult(null);
    }
    setSavedRecordId(null);
    setError(null);
  }, [symbol, timeframe, locale, run]);

  // Sync saved status with backtest store whenever result updates
  useEffect(() => {
    if (result) {
      const records = getBacktestRecords();
      const existing = records.find(
        (r) =>
          r.symbol.toUpperCase() === symbol.toUpperCase() &&
          r.timeframe.toLowerCase() === timeframe.toLowerCase() &&
          r.headline === result.headline,
      );
      if (existing) {
        setSavedRecordId(existing.id);
      } else {
        setSavedRecordId(null);
      }
    } else {
      setSavedRecordId(null);
    }
  }, [result, symbol, timeframe]);

  const handleSaveToBacktest = useCallback(() => {
    if (!result) return;

    let numericEntry = last;
    if (result.tradePlan?.entryZone) {
      const match = result.tradePlan.entryZone.match(/\d+(\.\d+)?/);
      if (match) numericEntry = parseFloat(match[0]);
    }

    let numericSL: number | undefined;
    if (result.tradePlan?.invalidation) {
      const match = result.tradePlan.invalidation.match(/\d+(\.\d+)?/);
      if (match) numericSL = parseFloat(match[0]);
    }

    let numericTP: number | undefined;
    if (result.tradePlan?.targets?.[0]) {
      const match = result.tradePlan.targets[0].match(/\d+(\.\d+)?/);
      if (match) numericTP = parseFloat(match[0]);
    }

    const rec = createBacktestRecord({
      source: "ai_signal",
      symbol,
      timeframe,
      signal: result.signal,
      confidence: result.confidence,
      headline: result.headline,
      summary: result.summary,
      priceAtSignal: last,
      decimals,
      entryZone: result.tradePlan?.entryZone,
      entryPrice: numericEntry,
      stopLoss: numericSL,
      invalidationText: result.tradePlan?.invalidation,
      targets: result.tradePlan?.targets,
      takeProfit: numericTP,
      status: "pending",
      reasons: result.reasons,
      risks: result.risks,
    });

    setSavedRecordId(rec.id);
  }, [result, symbol, timeframe, last, decimals]);

  const signal = result?.signal;
  const signalMeta =
    signal === "buy"
      ? {
          label: t.analyze.signalBuy,
          short: t.analyze.signalBuyShort,
          icon: TrendingUpIcon,
          badge:
            "border-bull/40 bg-bull text-white shadow-[0_0_24px_-4px] shadow-bull/40",
          panel:
            "border-bull/35 bg-gradient-to-br from-bull/20 via-bull/5 to-transparent",
          accent: "text-bull",
          bar: "bg-bull",
        }
      : signal === "sell"
        ? {
            label: t.analyze.signalSell,
            short: t.analyze.signalSellShort,
            icon: TrendingDownIcon,
            badge:
              "border-bear/40 bg-bear text-white shadow-[0_0_24px_-4px] shadow-bear/40",
            panel:
              "border-bear/35 bg-gradient-to-br from-bear/20 via-bear/5 to-transparent",
            accent: "text-bear",
            bar: "bg-bear",
          }
        : {
            label: t.analyze.signalWait,
            short: t.analyze.signalWaitShort,
            icon: MinusIcon,
            badge:
              "border-warn/40 bg-warn text-black/90 shadow-[0_0_24px_-4px] shadow-warn/30",
            panel:
              "border-warn/30 bg-gradient-to-br from-warn/15 via-warn/5 to-transparent",
            accent: "text-warn",
            bar: "bg-warn",
          };

  const stanceLabel = (s: string) => {
    if (s === "bullish") return t.analyze.stanceBull;
    if (s === "bearish") return t.analyze.stanceBear;
    if (s === "mixed") return t.analyze.stanceMixed;
    return t.analyze.stanceNeutral;
  };

  const confLabel =
    result?.confidence === "high"
      ? t.analyze.confidenceHigh
      : result?.confidence === "medium"
        ? t.analyze.confidenceMedium
        : t.analyze.confidenceLow;

  const activeTier = result?.tierInfo
    ? result.tierInfo
    : result?.preScore
      ? resolveSignalTier(result.preScore.net)
      : null;

  const totalScore = result?.preScore
    ? result.preScore.bull + result.preScore.bear
    : 0;
  const bullPct =
    totalScore > 0 && result?.preScore
      ? Math.round((result.preScore.bull / totalScore) * 100)
      : null;

  const summarySentences = result?.summary
    ? result.summary
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  return (
    <DeskCard
      title={t.analyze.aiTitle}
      description={t.analyze.aiDescription}
      flush
      variant="elevated"
      className={cn(
        result && !loading && signal === "buy" && "ring-1 ring-bull/25",
        result && !loading && signal === "sell" && "ring-1 ring-bear/25",
        result && !loading && signal === "wait" && "ring-1 ring-warn/20",
      )}
      action={
        <div className="flex items-center gap-2">
          {result && !loading ? (
            <Button
              size="sm"
              variant={savedRecordId ? "secondary" : "outline"}
              onClick={handleSaveToBacktest}
              disabled={!!savedRecordId}
              className={cn(
                "h-8 font-semibold text-[12px]",
                savedRecordId &&
                  "border-bull/40 bg-bull/15 text-bull hover:bg-bull/20",
              )}
            >
              {savedRecordId ? (
                <>
                  <BookmarkCheckIcon className="size-3.5" />
                  <span>{t.backtest.savedSignal}</span>
                </>
              ) : (
                <>
                  <BookmarkIcon className="size-3.5 text-primary" />
                  <span>{t.backtest.saveSignal}</span>
                </>
              )}
            </Button>
          ) : null}
          <Button
            size="sm"
            onClick={run}
            disabled={loading}
            className={cn(
              "h-8 font-semibold",
              result && signal === "buy" && "bg-bull/20 text-bull hover:bg-bull/30",
              result && signal === "sell" && "bg-bear/20 text-bear hover:bg-bear/30",
              result && signal === "wait" && "bg-warn/20 text-warn hover:bg-warn/30",
              !result && "bg-primary-soft text-primary hover:bg-primary/25",
            )}
          >
            {loading ? (
              <Loader2Icon className="size-3.5 animate-spin" />
            ) : (
              <SparklesIcon className="size-3.5" />
            )}
            <span>
              {loading
                ? t.analyze.aiLoading
                : result
                  ? t.analyze.aiRerun
                  : t.analyze.aiRun}
            </span>
          </Button>
        </div>
      }
    >
      {!result && !loading && !error ? (
        <div className="glass-inset rounded-xl border-dashed px-3 py-5 text-center">
          <div className="mx-auto mb-2 flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
            <CrosshairIcon className="size-5" />
          </div>
          <p className="text-[13px] font-medium text-foreground/90">
            {t.analyze.aiIdleHint}
          </p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
            {t.analyze.aiDisclaimer}
          </p>
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 px-3 py-5">
          <Loader2Icon className="size-6 animate-spin text-primary" />
          <div>
            <p className="text-[14px] font-semibold text-foreground/90">
              {t.analyze.aiLoading}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {t.analyze.aiLoadingHint}
            </p>
          </div>
        </div>
      ) : null}

      {error ? (
        <Alert variant="destructive">
          <ShieldAlertIcon className="size-4" />
          <AlertTitle>{error}</AlertTitle>
        </Alert>
      ) : null}

      {result && !loading ? (
        <div className="flex flex-col gap-3">
          {/* ESSENTIAL 1: HERO SIGNAL */}
          <div
            className={cn(
              "relative overflow-hidden rounded-xl border p-3.5 sm:p-4",
              signalMeta.panel,
            )}
          >
            <div
              className={cn(
                "pointer-events-none absolute -top-8 -right-6 size-32 rounded-full opacity-40 blur-2xl",
                signalMeta.bar,
              )}
            />
            <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "flex min-w-[5.5rem] flex-col items-center justify-center rounded-xl border px-3 py-2.5",
                    signalMeta.badge,
                  )}
                >
                  <signalMeta.icon className="mb-0.5 size-5" />
                  <span className="text-[18px] font-black tracking-tight">
                    {signalMeta.short}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "text-[13px] font-semibold tracking-tight",
                        signalMeta.accent,
                      )}
                    >
                      {activeTier
                        ? locale === "vi"
                          ? activeTier.badgeVi
                          : activeTier.badgeEn
                        : signalMeta.label}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md border border-border/50 bg-background/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                        signalMeta.accent,
                      )}
                    >
                      {t.analyze.confidence}
                      <ConfidencePips level={result.confidence} />
                      {confLabel}
                    </span>
                  </div>
                  <h4 className="mt-1 text-[16px] font-bold tracking-tight text-foreground sm:text-[17px]">
                    {result.headline}
                  </h4>
                  <p className="mt-1 text-[12px] tabular-nums text-muted-foreground">
                    {result.symbol} · {result.timeframe.toUpperCase()} ·{" "}
                    {last.toLocaleString(undefined, {
                      minimumFractionDigits: decimals,
                      maximumFractionDigits: decimals,
                    })}
                  </p>
                </div>
              </div>

              {result.preScore ? (
                <div className="glass-inset shrink-0 rounded-lg px-3 py-2 text-center sm:min-w-[7.5rem]">
                  <div className="text-[9px] font-medium tracking-wide text-muted-foreground uppercase">
                    {t.analyze.deskScore}
                  </div>
                  <div
                    className={cn(
                      "font-mono text-[18px] font-bold tabular-nums",
                      result.preScore.net > 0.5
                        ? "text-bull"
                        : result.preScore.net < -0.5
                          ? "text-bear"
                          : "text-muted-foreground",
                    )}
                  >
                    {result.preScore.net > 0 ? "+" : ""}
                    {result.preScore.net}
                  </div>
                  <div className="mt-0.5 flex justify-center gap-2 text-[9px] tabular-nums text-muted-foreground">
                    <span className="text-bull">↑{result.preScore.bull}</span>
                    <span className="text-bear">↓{result.preScore.bear}</span>
                    {bullPct != null ? (
                      <span className="font-semibold text-foreground/80">
                        ({bullPct}%)
                      </span>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>

            {/* CHIA Ý TÓM TẮT (SUMMARY BREAKDOWN) */}
            {summarySentences.length > 0 ? (
              <div className="relative mt-3 space-y-1.5 border-t border-border/20 pt-2.5">
                {summarySentences.map((sentence, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 text-[12px] leading-relaxed text-foreground/90"
                  >
                    <span
                      className={cn(
                        "mt-1.5 size-1.5 shrink-0 rounded-full",
                        signalMeta.bar,
                      )}
                    />
                    <span>{sentence}</span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          {/* ESSENTIAL 2: TRADE PLAN (Target & Invalidation) */}
          {result.tradePlan ? (
            <div
              className={cn(
                "rounded-xl border px-3.5 py-3",
                signal === "buy" && "border-bull/35 bg-bull/5",
                signal === "sell" && "border-bear/35 bg-bear/5",
                signal === "wait" && "border-border/50 bg-muted/20",
              )}
            >
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide uppercase">
                  <TargetIcon className={cn("size-3.5", signalMeta.accent)} />
                  <span className={signalMeta.accent}>{t.analyze.tradePlan}</span>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <div className="text-[9px] tracking-wide text-muted-foreground uppercase">
                    {t.analyze.planBias}
                  </div>
                  <p className="text-[13px] font-semibold text-foreground">
                    {result.tradePlan.bias}
                  </p>
                </div>
                {result.tradePlan.entryZone ? (
                  <div className="glass-inset rounded-lg px-2.5 py-2">
                    <div className="text-[9px] tracking-wide text-muted-foreground uppercase">
                      {t.analyze.planEntry}
                    </div>
                    <p className="mt-0.5 font-mono text-[13px] font-bold text-foreground">
                      {formatConciseEntryZone(result.tradePlan.entryZone)}
                    </p>
                  </div>
                ) : null}
                {result.tradePlan.invalidation ? (
                  <div className="glass-inset rounded-lg px-2.5 py-2">
                    <div className="flex items-center gap-1 text-[9px] tracking-wide text-muted-foreground uppercase">
                      <ShieldAlertIcon className="size-3 text-warn" />
                      {t.analyze.planInvalidation}
                    </div>
                    <p className="mt-0.5 font-mono text-[13px] font-bold text-warn">
                      {result.tradePlan.invalidation}
                    </p>
                  </div>
                ) : null}
                {result.tradePlan.targets?.length ? (
                  <div className="glass-inset rounded-lg px-2.5 py-2 sm:col-span-2">
                    <div className="text-[9px] tracking-wide text-muted-foreground uppercase">
                      {t.analyze.planTargets}
                    </div>
                    <ol className="mt-1 flex flex-wrap gap-3">
                      {result.tradePlan.targets.map((tg, i) => (
                        <li
                          key={i}
                          className="flex items-center gap-1.5 font-mono text-[12px] text-foreground/90"
                        >
                          <span className={cn("font-extrabold", signalMeta.accent)}>
                            T{i + 1}:
                          </span>
                          <span className="font-semibold">{tg}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : null}
                {result.tradePlan.management ? (
                  <div className="sm:col-span-2 text-[11px] leading-relaxed text-muted-foreground">
                    <span className="font-medium text-foreground/80">
                      {t.analyze.planManage}:{" "}
                    </span>
                    {result.tradePlan.management}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* COLLAPSIBLE DRAWER TOGGLE (Ngăn kéo chi tiết chỉ báo) */}
          <div className="border-t border-border/30 pt-2 dark:border-white/[0.05]">
            <button
              type="button"
              onClick={() => setShowDetails((v) => !v)}
              className="flex w-full items-center justify-between rounded-xl border border-border/50 bg-muted/20 px-3 py-2 text-left text-[12px] font-semibold text-foreground/90 transition-colors hover:bg-muted/40"
            >
              <div className="flex items-center gap-2">
                <LayersIcon className="size-3.5 text-primary" />
                <span>
                  {showDetails ? t.analyze.hideDetails : t.analyze.showDetails}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {result.preScore?.available?.length ? (
                  <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                    {result.preScore.available.length} layers
                  </span>
                ) : null}
                <ChevronDownIcon
                  className={cn(
                    "size-4 transition-transform duration-200",
                    showDetails && "rotate-180",
                  )}
                />
              </div>
            </button>
          </div>

          {/* COLLAPSED DRAWER CONTENT */}
          {showDetails ? (
            <div className="flex flex-col gap-3 rounded-xl border border-border/40 bg-muted/10 p-3">
              {/* CONFLUENCE LAYERS GRID */}
              {result.confluence?.length ? (
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                    <LayersIcon className="size-3" />
                    {t.analyze.confluence}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {result.confluence.map((c, i) => (
                      <div
                        key={`${c.layer}-${i}`}
                        className={cn(
                          "inline-flex max-w-full items-start gap-1.5 rounded-lg border px-2 py-1.5 text-[11px]",
                          c.stance === "bullish" &&
                            "border-bull/25 bg-bull/10 text-foreground",
                          c.stance === "bearish" &&
                            "border-bear/25 bg-bear/10 text-foreground",
                          c.stance === "mixed" &&
                            "border-warn/30 bg-warn/10 text-foreground",
                          c.stance === "neutral" &&
                            "border-border/50 bg-muted/30 text-foreground",
                        )}
                        title={c.note}
                      >
                        <StanceDot stance={c.stance} />
                        <div className="min-w-0">
                          <div className="flex items-baseline gap-1.5">
                            <span className="font-semibold">{c.layer}</span>
                            <span className="text-[9px] font-medium uppercase opacity-70">
                              {stanceLabel(c.stance)}
                            </span>
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-muted-foreground">
                            {c.note}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* REASONS + RISKS */}
              <div className="grid gap-3 sm:grid-cols-2">
                {result.reasons?.length ? (
                  <div>
                    <div className="mb-1.5 flex items-center gap-1 text-[10px] font-bold tracking-[0.08em] text-bull uppercase">
                      <CheckCircle2Icon className="size-3 text-bull" />
                      <span>{t.analyze.reasons}</span>
                    </div>
                    <div className="space-y-1.5">
                      {result.reasons.map((r, i) => (
                        <div
                          key={i}
                          className="flex items-start gap-2 rounded-lg border border-bull/20 bg-bull/5 p-2 text-[12px] leading-relaxed text-foreground/90"
                        >
                          <CheckCircle2Icon className="mt-0.5 size-3.5 shrink-0 text-bull" />
                          <span>{r}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {result.risks?.length ? (
                  <div>
                    <div className="mb-1.5 flex items-center gap-1 text-[10px] font-bold tracking-[0.08em] text-warn uppercase">
                      <AlertTriangleIcon className="size-3 text-warn" />
                      <span>{t.analyze.risks}</span>
                    </div>
                    <div className="space-y-1.5">
                      {result.risks.map((r, i) => (
                        <div
                          key={i}
                          className="flex items-start gap-2 rounded-lg border border-warn/30 bg-warn/10 p-2 text-[12px] leading-relaxed text-warn/95"
                        >
                          <AlertTriangleIcon className="mt-0.5 size-3.5 shrink-0 text-warn" />
                          <span>{r}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* WATCH LEVELS */}
              {result.watchLevels &&
              (result.watchLevels.support ||
                result.watchLevels.resistance ||
                result.watchLevels.note) ? (
                <div>
                  <div className="mb-1.5 text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                    {t.analyze.watchLevels}
                  </div>
                  <div className="grid gap-1.5 sm:grid-cols-3">
                    {result.watchLevels.support ? (
                      <div className="rounded-lg border border-bull/25 bg-bull/10 px-2.5 py-2">
                        <div className="text-[9px] tracking-wide text-bull/80 uppercase">
                          {t.smc.nearS}
                        </div>
                        <div className="font-mono text-[14px] font-bold text-bull">
                          {result.watchLevels.support}
                        </div>
                      </div>
                    ) : null}
                    {result.watchLevels.resistance ? (
                      <div className="rounded-lg border border-bear/25 bg-bear/10 px-2.5 py-2">
                        <div className="text-[9px] tracking-wide text-bear/80 uppercase">
                          {t.smc.nearR}
                        </div>
                        <div className="font-mono text-[14px] font-bold text-bear">
                          {result.watchLevels.resistance}
                        </div>
                      </div>
                    ) : null}
                    {result.watchLevels.note ? (
                      <div className="glass-inset rounded-lg px-2.5 py-2 sm:col-span-1">
                        <div className="text-[9px] tracking-wide text-muted-foreground uppercase">
                          Note
                        </div>
                        <div className="text-[12px] text-foreground/85">
                          {result.watchLevels.note}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {/* DATA FOOTPRINT */}
              <div className="flex flex-col gap-1.5 border-t border-border/30 pt-2 dark:border-white/[0.05]">
                {result.dataUsed?.length ? (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="mr-1 text-[9px] font-medium tracking-wide text-muted-foreground uppercase">
                      {t.analyze.dataUsed}
                    </span>
                    {result.dataUsed.map((d) => (
                      <span
                        key={d}
                        className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[9px] font-semibold text-primary"
                      >
                        {d}
                      </span>
                    ))}
                  </div>
                ) : null}
                {result.preScore?.missing?.length ? (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="mr-1 text-[9px] font-medium tracking-wide text-muted-foreground/70 uppercase">
                      {t.analyze.dataMissing}
                    </span>
                    {result.preScore.missing.slice(0, 8).map((d) => (
                      <span
                        key={d}
                        className="rounded-md bg-muted/40 px-1.5 py-0.5 text-[9px] text-muted-foreground/80"
                      >
                        {d}
                      </span>
                    ))}
                  </div>
                ) : null}
                <p className="text-[10px] leading-relaxed text-muted-foreground/80">
                  {t.analyze.aiDisclaimer}
                </p>
              </div>

              {/* DEBUG / PRE-SCORE FACTORS TOGGLE */}
              {result.preScore ? (
                <div className="border-t border-border/30 pt-2 dark:border-white/[0.05]">
                  <button
                    type="button"
                    onClick={() => setShowDebug((v) => !v)}
                    className="flex w-full items-center justify-between gap-2 rounded-md px-1 py-1 text-left text-[11px] font-medium text-emerald-400/90 transition-colors hover:text-emerald-300"
                  >
                    <span>
                      {locale === "vi"
                        ? "🔍 Kiểm tra hệ số tính toán (Debug Score)"
                        : "🔍 Inspect Confluence Factors (Debug Score)"}
                    </span>
                    <ChevronDownIcon
                      className={cn(
                        "size-3.5 transition-transform",
                        showDebug && "rotate-180",
                      )}
                    />
                  </button>
                  {showDebug ? (
                    <div className="glass-inset mt-2 flex flex-col gap-2 rounded-lg p-2.5 text-[11px]">
                      <div className="flex items-center justify-between border-b border-border/40 pb-1.5 font-mono">
                        <span>
                          Score: Bull{" "}
                          <strong className="text-emerald-400">
                            +{result.preScore.bull.toFixed(1)}
                          </strong>{" "}
                          vs Bear{" "}
                          <strong className="text-red-400">
                            -{result.preScore.bear.toFixed(1)}
                          </strong>
                        </span>
                        <span className="font-bold text-foreground">
                          Net: {result.preScore.net > 0 ? "+" : ""}
                          {result.preScore.net.toFixed(1)}
                        </span>
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                          {locale === "vi"
                            ? "Chi tiết các hệ số cấu thành:"
                            : "Detailed factor breakdown:"}
                        </span>
                        {result.preScore.factors.map((f, idx) => (
                          <div
                            key={idx}
                            className="flex items-start justify-between gap-2 rounded px-1.5 py-1 text-[10px] odd:bg-muted/30"
                          >
                            <div className="flex items-center gap-1.5">
                              <span
                                className={cn(
                                  "rounded px-1 text-[9px] font-bold uppercase",
                                  f.side === "bull" &&
                                    "bg-emerald-500/20 text-emerald-400",
                                  f.side === "bear" &&
                                    "bg-red-500/20 text-red-400",
                                  f.side === "neutral" &&
                                    "bg-muted text-muted-foreground",
                                )}
                              >
                                {f.side}
                              </span>
                              <span className="font-medium text-foreground/90">
                                {f.id}
                              </span>
                            </div>
                            <span className="text-right text-muted-foreground">
                              {f.detail} (w={f.weight})
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* SIGNAL STRENGTH TIER MATRIX */}
                      <div className="my-1.5 flex flex-col gap-1 rounded-md border border-border/40 bg-background/50 p-2">
                        <div className="flex items-center justify-between text-[10px] font-semibold text-muted-foreground">
                          <span>
                            {locale === "vi"
                              ? "📊 Thang phân cấp độ mạnh tín hiệu (Desk Score Tiers):"
                              : "📊 Signal Strength Tiers:"}
                          </span>
                          {activeTier ? (
                            <span className="font-mono font-bold text-primary">
                              {locale === "vi"
                                ? activeTier.badgeVi
                                : activeTier.badgeEn}
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-1 flex flex-col gap-1 text-[10px]">
                          {[
                            {
                              score: "≥ +5.0",
                              nameVi: "🔥 MUA MẠNH",
                              nameEn: "🔥 STRONG BUY",
                              descVi: "Đồng thuận tăng rất mạnh (Trend + SMC + PA)",
                              descEn: "Very strong bull alignment (Trend + SMC + PA)",
                              active: result.preScore.net >= 5.0,
                              color:
                                "border-emerald-500/40 bg-emerald-950/40 text-emerald-300",
                            },
                            {
                              score: "+2.0 → +4.9",
                              nameVi: "🟩 MUA VỪA",
                              nameEn: "🟩 MODERATE BUY",
                              descVi: "Đồng thuận tăng khá, ưu tiên Long khi pullback",
                              descEn: "Moderate bull confluence, prefer Long on dip",
                              active:
                                result.preScore.net >= 2.0 &&
                                result.preScore.net < 5.0,
                              color:
                                "border-emerald-500/30 bg-emerald-950/20 text-emerald-400",
                            },
                            {
                              score: "+1.0 → +1.9",
                              nameVi: "⚠️ MUA YẾU (CHỜ)",
                              nameEn: "⚠️ WEAK BUY (WAIT)",
                              descVi: "Lực tăng yếu, chưa đủ đồng thuận → NÊN CHỜ",
                              descEn: "Weak bull bias, thin edge → PREFER WAIT",
                              active:
                                result.preScore.net >= 1.0 &&
                                result.preScore.net < 2.0,
                              color:
                                "border-amber-500/30 bg-amber-950/20 text-amber-300",
                            },
                            {
                              score: "-0.9 → +0.9",
                              nameVi: "⚖️ CHỜ / TRUNG TÍNH",
                              nameEn: "⚖️ NEUTRAL / CHOP",
                              descVi:
                                "Thị trường đi ngang hoặc các lớp chỉ báo chọi nhau",
                              descEn: "Range chop or opposing layers cancelling out",
                              active: Math.abs(result.preScore.net) < 1.0,
                              color:
                                "border-slate-500/30 bg-slate-900/40 text-slate-300",
                            },
                            {
                              score: "-1.9 → -1.0",
                              nameVi: "⚠️ BÁN YẾU (CHỜ)",
                              nameEn: "⚠️ WEAK SELL (WAIT)",
                              descVi: "Lực giảm yếu, chưa đủ đồng thuận → NÊN CHỜ",
                              descEn: "Weak bear bias, thin edge → PREFER WAIT",
                              active:
                                result.preScore.net <= -1.0 &&
                                result.preScore.net > -2.0,
                              color:
                                "border-amber-500/30 bg-amber-950/20 text-amber-300",
                            },
                            {
                              score: "-4.9 → -2.0",
                              nameVi: "🟥 BÁN VỪA",
                              nameEn: "🟥 MODERATE SELL",
                              descVi: "Đồng thuận giảm khá, ưu tiên Short khi giá hồi",
                              descEn: "Moderate bear confluence, prefer Short on rally",
                              active:
                                result.preScore.net <= -2.0 &&
                                result.preScore.net > -5.0,
                              color:
                                "border-rose-500/30 bg-rose-950/20 text-rose-300",
                            },
                            {
                              score: "≤ -5.0",
                              nameVi: "💥 BÁN MẠNH",
                              nameEn: "💥 STRONG SELL",
                              descVi: "Đồng thuận giảm rất mạnh (Trend + SMC + PA)",
                              descEn: "Very strong bear alignment (Trend + SMC + PA)",
                              active: result.preScore.net <= -5.0,
                              color:
                                "border-rose-500/40 bg-rose-950/40 text-rose-300",
                            },
                          ].map((row, idx) => (
                            <div
                              key={idx}
                              className={cn(
                                "flex items-center justify-between rounded px-2 py-1 transition-all",
                                row.active
                                  ? `${row.color} font-bold shadow-xs ring-1 ring-primary/40`
                                  : "border border-border/20 bg-muted/10 text-muted-foreground/50 opacity-60",
                              )}
                            >
                              <div className="flex items-center gap-2">
                                <span className="w-16 shrink-0 font-mono text-[9px] font-bold">
                                  {row.score}
                                </span>
                                <span>
                                  {locale === "vi" ? row.nameVi : row.nameEn}
                                </span>
                              </div>
                              <span className="hidden text-[9px] font-normal text-muted-foreground sm:inline">
                                {locale === "vi" ? row.descVi : row.descEn}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="mt-1 flex items-center justify-between border-t border-border/40 pt-1.5 text-[9px] text-muted-foreground/70">
                        <span>Model: {result.model}</span>
                        <span>
                          Time: {new Date(result.fetchedAt).toLocaleTimeString()}
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* RAW TECH BRIEF TOGGLE */}
              {smc.modelBrief ? (
                <div className="border-t border-border/30 pt-2 dark:border-white/[0.05]">
                  <button
                    type="button"
                    onClick={() => setShowRaw((v) => !v)}
                    className="flex w-full items-center justify-between gap-2 rounded-md px-1 py-1 text-left text-[11px] text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <span>{t.analyze.rawTech}</span>
                    <ChevronDownIcon
                      className={cn(
                        "size-3.5 transition-transform",
                        showRaw && "rotate-180",
                      )}
                    />
                  </button>
                  {showRaw ? (
                    <pre className="glass-inset mt-1.5 max-h-40 overflow-auto rounded-lg px-2.5 py-2 font-mono text-[10px] leading-relaxed whitespace-pre-wrap text-muted-foreground">
                      {smc.modelBrief}
                    </pre>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </DeskCard>
  );
}

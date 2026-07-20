"use client";

import { useCallback, useState } from "react";
import {
  ChevronDownIcon,
  Loader2Icon,
  SparklesIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  MinusIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import type { InterpretSignalResult } from "@/lib/desk/interpret";
import type { DeskSeriesIndicators } from "@/lib/desk/types";
import type { DeskSmcResponse } from "@/lib/desk/smc";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { DeskCard } from "./desk-card";

type Props = {
  symbol: string;
  timeframe: string;
  last: number;
  decimals: number;
  changePct?: number;
  trend?: string;
  indicators: DeskSeriesIndicators;
  smc: DeskSmcResponse;
};

export function AiSignalCard({
  symbol,
  timeframe,
  last,
  decimals,
  changePct,
  trend,
  indicators,
  smc,
}: Props) {
  const { t, locale } = useI18n();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<InterpretSignalResult | null>(null);
  const [showRaw, setShowRaw] = useState(false);

  const run = useCallback(async () => {
    setLoading(true);
    setError(null);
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
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || data.hint || t.analyze.aiFailed);
      }
      setResult(data as InterpretSignalResult);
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

  const signal = result?.signal;
  const signalMeta =
    signal === "buy"
      ? {
          label: t.analyze.signalBuy,
          icon: TrendingUpIcon,
          className:
            "border-primary/30 bg-primary-soft text-primary",
          ring: "from-primary/20 via-transparent to-transparent",
        }
      : signal === "sell"
        ? {
            label: t.analyze.signalSell,
            icon: TrendingDownIcon,
            className: "border-bear/30 bg-bear/10 text-bear",
            ring: "from-bear/20 via-transparent to-transparent",
          }
        : {
            label: t.analyze.signalWait,
            icon: MinusIcon,
            className:
              "border-warn/30 bg-warn/10 text-warn",
            ring: "from-warn/15 via-transparent to-transparent",
          };

  return (
    <DeskCard
      title={t.analyze.aiTitle}
      description={t.analyze.aiDescription}
      flush
      variant="elevated"
      action={
        <Button
          size="sm"
          onClick={run}
          disabled={loading}
          className="h-8 bg-primary-soft text-primary hover:bg-primary/25"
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
      }
    >
      {!result && !loading && !error ? (
        <div className="glass-inset rounded-xl border-dashed px-3 py-4 text-center">
          <p className="text-[13px] text-foreground/85">
            {t.analyze.aiIdleHint}
          </p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
            {t.analyze.aiDisclaimer}
          </p>
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-3 rounded-xl border border-primary/15 bg-primary/5 px-3 py-4">
          <Loader2Icon className="size-5 animate-spin text-bull" />
          <div>
            <p className="text-[13px] font-medium text-foreground/90">
              {t.analyze.aiLoading}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {t.analyze.aiLoadingHint}
            </p>
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-3 text-[12px] text-destructive">
          {error}
        </div>
      ) : null}

      {result && !loading ? (
        <div
          className={cn(
            "rounded-xl border border-border/40 bg-gradient-to-br p-3 sm:p-3.5 dark:border-white/[0.06]",
            signalMeta.ring,
          )}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[13px] font-semibold tracking-tight",
                    signalMeta.className,
                  )}
                >
                  <signalMeta.icon className="size-3.5" />
                  {signalMeta.label}
                </span>
                <span className="rounded-md bg-muted/40 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  {t.analyze.confidence}:{" "}
                  {result.confidence === "high"
                    ? t.analyze.confidenceHigh
                    : result.confidence === "medium"
                      ? t.analyze.confidenceMedium
                      : t.analyze.confidenceLow}
                </span>
              </div>
              <h4 className="mt-2 text-[15px] font-semibold tracking-tight text-foreground">
                {result.headline}
              </h4>
              <p className="mt-1.5 text-[13px] leading-relaxed text-foreground/85">
                {result.summary}
              </p>
            </div>
          </div>

          {result.reasons?.length ? (
            <div className="mt-3">
              <div className="mb-1 text-[10px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
                {t.analyze.reasons}
              </div>
              <ul className="space-y-1">
                {result.reasons.map((r, i) => (
                  <li
                    key={i}
                    className="flex gap-2 text-[12px] leading-relaxed text-foreground/85"
                  >
                    <span className="mt-1.5 size-1 shrink-0 rounded-full bg-primary/70" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {result.risks?.length ? (
            <div className="mt-3">
              <div className="mb-1 text-[10px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
                {t.analyze.risks}
              </div>
              <ul className="space-y-1">
                {result.risks.map((r, i) => (
                  <li
                    key={i}
                    className="flex gap-2 text-[12px] leading-relaxed text-warn/90"
                  >
                    <span className="mt-1.5 size-1 shrink-0 rounded-full bg-amber-400/70" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {result.watchLevels &&
          (result.watchLevels.support ||
            result.watchLevels.resistance ||
            result.watchLevels.note) ? (
            <div className="glass-inset mt-3 grid gap-1.5 rounded-lg px-2.5 py-2 text-[12px] sm:grid-cols-3">
              {result.watchLevels.support ? (
                <div>
                  <div className="text-[9px] tracking-wide text-muted-foreground uppercase">
                    {t.smc.nearS}
                  </div>
                  <div className="font-medium text-primary">
                    {result.watchLevels.support}
                  </div>
                </div>
              ) : null}
              {result.watchLevels.resistance ? (
                <div>
                  <div className="text-[9px] tracking-wide text-muted-foreground uppercase">
                    {t.smc.nearR}
                  </div>
                  <div className="font-medium text-bear">
                    {result.watchLevels.resistance}
                  </div>
                </div>
              ) : null}
              {result.watchLevels.note ? (
                <div className="sm:col-span-1">
                  <div className="text-[9px] tracking-wide text-muted-foreground uppercase">
                    Note
                  </div>
                  <div className="text-foreground/80">
                    {result.watchLevels.note}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground/80">
            {t.analyze.aiDisclaimer}
          </p>
        </div>
      ) : null}

      {smc.modelBrief ? (
        <div className="mt-3 border-t border-border/30 pt-2 dark:border-white/[0.05]">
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
    </DeskCard>
  );
}

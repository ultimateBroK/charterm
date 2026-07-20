"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MessageSquareIcon, RefreshCwIcon } from "lucide-react";

import {
  TradingChart,
  type TradingCandle,
  type TradingLevel,
  type TradingLine,
} from "@/components/charts/trading-chart";
import { DeskLoadingState } from "@/components/loaders/dot-matrix";
import { Button } from "@/components/ui/button";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskSeriesResponse } from "@/lib/desk";
import {
  DEFAULT_ANALYZE_SYMBOL,
  DEFAULT_ANALYZE_TF,
} from "@/lib/desk/defaults";
import type { DeskSmcResponse } from "@/lib/desk/smc";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { AnalysisDetail } from "./analysis-detail";
import { AnalyzeHero } from "./analyze-hero";
import { DeskCard } from "./desk-card";
import { EmptyState } from "./empty-state";
import {
  DEFAULT_INDICATORS,
  loadIndicatorPrefs,
  saveIndicatorPrefs,
  type IndicatorVisibility,
} from "@/lib/desk/indicator-profiles";
import { PIVOT_FIB_COLORS } from "@/lib/forex/indicators";

import { IndicatorToggles } from "./indicator-toggles";
import { PageHeader } from "./page-header";
import { PairPicker } from "./pair-picker";

const PREF_KEY = "desk:analyze";

export function AnalyzePage() {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [symbol, setSymbol] = useState(
    searchParams.get("symbol")?.toUpperCase() || DEFAULT_ANALYZE_SYMBOL,
  );
  const [timeframe, setTimeframe] = useState(
    searchParams.get("tf")?.toLowerCase() || DEFAULT_ANALYZE_TF,
  );
  const [indicators, setIndicators] =
    useState<IndicatorVisibility>(DEFAULT_INDICATORS);
  const [prefsReady, setPrefsReady] = useState(false);

  useEffect(() => {
    setIndicators(loadIndicatorPrefs());
    setPrefsReady(true);
  }, []);

  useEffect(() => {
    const qs = searchParams.get("symbol");
    const tf = searchParams.get("tf");
    if (qs) setSymbol(qs.toUpperCase());
    if (tf) setTimeframe(tf.toLowerCase());
  }, [searchParams]);

  useEffect(() => {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify({ symbol, timeframe }));
    } catch {
      /* ignore */
    }
  }, [symbol, timeframe]);

  useEffect(() => {
    if (!prefsReady) return;
    saveIndicatorPrefs(indicators);
  }, [indicators, prefsReady]);

  const syncUrl = useCallback(
    (s: string, tf: string) => {
      const params = new URLSearchParams();
      params.set("symbol", s);
      params.set("tf", tf);
      router.replace(`/analyze?${params.toString()}`, { scroll: false });
    },
    [router],
  );

  const seriesUrl = `/api/desk/series?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}`;
  const smcUrl = `/api/desk/smc?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}`;

  const series = useDeskFetch<DeskSeriesResponse>(seriesUrl);
  const smc = useDeskFetch<DeskSmcResponse>(smcUrl);

  const refetch = () => {
    series.refetch();
    smc.refetch();
  };

  const loading = series.loading || smc.loading;
  const chatQ = `${symbol} ${timeframe}: phân tích ICT/SMC full — levels, liquidity, premium/discount, multi-TF.`;

  // Candles only depend on series — keep stable when toggling overlays
  const candles = useMemo((): TradingCandle[] => {
    if (!series.data) return [];
    return series.data.candle.data
      .filter((d) => typeof d.time === "number" && d.time > 0)
      .map((d) => ({
        time: d.time as number,
        open: d.open,
        high: d.high,
        low: d.low,
        close: d.close,
      }));
  }, [series.data]);

  const chartModel = useMemo(() => {
    if (!series.data) {
      return {
        lines: [] as TradingLine[],
        levels: [] as TradingLevel[],
      };
    }

    const candleData = series.data.candle.data;
    const ind = series.data.indicators;
    const overlay = ind.ema.overlay;
    const lines: TradingLine[] = [];

    const pushEma = (
      key: "ema21" | "ema34" | "ema89",
      color: string,
      on: boolean,
    ) => {
      if (!on) return;
      const data: Array<{ time: number; value: number }> = [];
      for (let i = 0; i < candleData.length; i++) {
        const v = overlay[i]?.[key];
        const t = candleData[i]?.time;
        if (typeof v === "number" && Number.isFinite(v) && typeof t === "number") {
          data.push({ time: t, value: v });
        }
      }
      if (data.length) lines.push({ key, color, data, lineWidth: 1 });
    };

    pushEma("ema21", "#38bdf8", indicators.ema21);
    pushEma("ema34", "#a78bfa", indicators.ema34);
    pushEma("ema89", "#fbbf24", indicators.ema89);

    const levels: TradingLevel[] = [];

    // Fib pivots (Pine AIO: type Fibonacci, TF Auto) — historical period segments
    // like TradingView: each day/week gets its own P/R/S horizontal span.
    if (indicators.pivot && ind.pivot) {
      const history = ind.pivot.history;
      if (history && history.length > 0) {
        const levelSpecs: Array<{
          key: keyof (typeof history)[0]["levels"];
          title: string;
          color: string;
          width: number;
        }> = [
          { key: "r3", title: "R3", color: PIVOT_FIB_COLORS.R3, width: 1 },
          { key: "r2", title: "R2", color: PIVOT_FIB_COLORS.R2, width: 1 },
          { key: "r1", title: "R1", color: PIVOT_FIB_COLORS.R1, width: 1 },
          { key: "pivot", title: "P", color: PIVOT_FIB_COLORS.P, width: 2 },
          { key: "s1", title: "S1", color: PIVOT_FIB_COLORS.S1, width: 1 },
          { key: "s2", title: "S2", color: PIVOT_FIB_COLORS.S2, width: 1 },
          { key: "s3", title: "S3", color: PIVOT_FIB_COLORS.S3, width: 1 },
        ];
        for (const seg of history) {
          const t0 = Math.floor(seg.startTs / 1000);
          const t1 = Math.max(t0 + 1, Math.floor(seg.endTs / 1000));
          for (const spec of levelSpecs) {
            const price = seg.levels[spec.key];
            if (!Number.isFinite(price)) continue;
            lines.push({
              key: `pp-${seg.periodKey}-${spec.title}`,
              color: spec.color,
              lineWidth: spec.width,
              data: [
                { time: t0, value: price },
                { time: t1, value: price },
              ],
            });
          }
        }
      } else {
        // Fallback: infinite price lines for current levels only
        const p = ind.pivot;
        levels.push(
          { price: p.r3, title: "R3", color: PIVOT_FIB_COLORS.R3, dashed: true },
          { price: p.r2, title: "R2", color: PIVOT_FIB_COLORS.R2, dashed: true },
          { price: p.r1, title: "R1", color: PIVOT_FIB_COLORS.R1, dashed: true },
          { price: p.pivot, title: "P", color: PIVOT_FIB_COLORS.P, dashed: false },
          { price: p.s1, title: "S1", color: PIVOT_FIB_COLORS.S1, dashed: true },
          { price: p.s2, title: "S2", color: PIVOT_FIB_COLORS.S2, dashed: true },
          { price: p.s3, title: "S3", color: PIVOT_FIB_COLORS.S3, dashed: true },
        );
      }
    }

    // S/R: nearest 2 only
    if (indicators.sr) {
      for (const r of ind.sr.resistances.slice(0, 2)) {
        levels.push({
          price: r,
          title: "R",
          color: "rgba(248,113,113,0.55)",
          dashed: true,
        });
      }
      for (const s of ind.sr.supports.slice(0, 2)) {
        levels.push({
          price: s,
          title: "S",
          color: "rgba(52,211,153,0.55)",
          dashed: true,
        });
      }
    }

    if (smc.data) {
      const pd = smc.data.premiumDiscount;
      if (indicators.range && pd) {
        levels.push(
          {
            price: pd.dealingRangeHigh,
            title: "DR-H",
            color: "rgba(167,139,250,0.55)",
            dashed: true,
          },
          {
            price: pd.equilibrium,
            title: "EQ",
            color: "rgba(196,181,253,0.8)",
            dashed: false,
          },
          {
            price: pd.dealingRangeLow,
            title: "DR-L",
            color: "rgba(167,139,250,0.55)",
            dashed: true,
          },
        );
      }
      if (indicators.fvg) {
        for (const f of smc.data.fvg.filter((x) => !x.mitigated).slice(0, 2)) {
          const mid = (f.top + f.bottom) / 2;
          levels.push({
            price: mid,
            title: f.direction === "bull" ? "FVG↑" : "FVG↓",
            color:
              f.direction === "bull"
                ? "rgba(52,211,153,0.5)"
                : "rgba(248,113,113,0.5)",
            dashed: true,
          });
        }
      }
      if (indicators.ob) {
        for (const o of smc.data.orderBlocks
          .filter((x) => x.status === "active" || x.status === "breaker")
          .slice(0, 2)) {
          const mid = (o.top + o.bottom) / 2;
          levels.push({
            price: mid,
            title: o.direction === "bull" ? "OB↑" : "OB↓",
            color: "rgba(244,114,182,0.55)",
            dashed: true,
          });
        }
      }
      if (indicators.liq) {
        for (const l of smc.data.liquidity
          .filter((x) => !x.swept)
          .slice(0, 2)) {
          levels.push({
            price: l.level,
            title: l.side === "buy_side" ? "BSL" : "SSL",
            color:
              l.side === "buy_side"
                ? "rgba(52,211,153,0.55)"
                : "rgba(251,113,133,0.55)",
            dashed: true,
          });
        }
      }
    }

    return { lines, levels };
  }, [series.data, smc.data, indicators]);

  const chartBars = series.data?.candle.data.length ?? 0;
  const totalBars = series.data?.snapshot.bars ?? 0;

  return (
    <div className="flex min-h-0 flex-col">
      <PageHeader
        title={t.analyze.title}
        description={t.analyze.description}
        actions={
          <>
            <PairPicker
              symbol={symbol}
              timeframe={timeframe}
              onSymbolChange={(s) => {
                setSymbol(s);
                syncUrl(s, timeframe);
              }}
              onTimeframeChange={(tf) => {
                setTimeframe(tf);
                syncUrl(symbol, tf);
              }}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={refetch}
              disabled={loading}
              className="h-8 border-border/50 dark:border-white/10"
            >
              <RefreshCwIcon
                className={cn("size-3.5", loading && "animate-spin")}
              />
              <span className="hidden sm:inline">{t.common.refresh}</span>
            </Button>
            <Button asChild size="sm" variant="secondary" className="h-8">
              <Link href={`/chat?q=${encodeURIComponent(chatQ)}`}>
                <MessageSquareIcon className="size-3.5" />
                <span className="hidden sm:inline">{t.common.askChat}</span>
              </Link>
            </Button>
          </>
        }
      />

      {series.error ? (
        <EmptyState
          title={t.analyze.seriesUnavailable}
          description={series.error}
          chatQuery={chatQ}
        />
      ) : series.loading && !series.data ? (
        <DeskLoadingState
          pattern="loading"
          label={t.analyze.loadingSeries}
          className="min-h-64"
        />
      ) : series.data ? (
        <div className="flex min-h-0 flex-col gap-3 sm:gap-3.5">
          <AnalyzeHero
            symbol={series.data.snapshot.symbol}
            timeframe={series.data.snapshot.timeframe}
            last={series.data.snapshot.last}
            changePct={series.data.snapshot.changePct}
            trend={series.data.snapshot.trend}
            decimals={series.data.snapshot.decimals}
            bars={series.data.snapshot.bars}
            cached={series.data.snapshot.cached}
            smc={smc.data}
          />

          <DeskCard
            title={`${series.data.symbol} · ${series.data.timeframe.toUpperCase()}`}
            description={`${chartBars}${totalBars !== chartBars ? `/${totalBars}` : ""} bars · scroll/zoom`}
            flush
            variant="solid"
            action={
              <IndicatorToggles
                value={indicators}
                onChange={setIndicators}
                compact
                labels={{
                  title: t.analyze.indicators,
                  ema: "EMA",
                  levels: t.analyze.indLevels,
                  smc: "SMC",
                  clean: t.analyze.presetClean,
                  trend: t.analyze.presetTrend,
                  smcPreset: t.analyze.presetSmc,
                  more: t.analyze.overlays,
                }}
                className="max-w-[min(100%,48rem)] justify-end"
              />
            }
            bodyClassName="pt-1 sm:pt-1.5"
          >
            <TradingChart
              candles={candles}
              lines={chartModel.lines}
              levels={chartModel.levels}
              height={480}
              decimals={series.data.snapshot.decimals}
              visibleBars={140}
              className="max-w-full"
            />
          </DeskCard>

          {smc.error && !smc.data ? (
            <EmptyState
              title={t.analyze.smcUnavailable}
              description={smc.error}
              chatQuery={chatQ}
            />
          ) : smc.loading && !smc.data ? (
            <DeskLoadingState
              pattern="stream"
              label={t.analyze.loadingSmc}
              className="min-h-40"
            />
          ) : (
            <AnalysisDetail
              indicators={series.data.indicators}
              smc={smc.data}
              last={series.data.snapshot.last}
              decimals={series.data.snapshot.decimals}
              changePct={series.data.snapshot.changePct}
              trend={series.data.snapshot.trend}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}

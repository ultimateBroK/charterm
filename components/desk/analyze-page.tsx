"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MessageSquareIcon, RefreshCwIcon } from "lucide-react";

import dynamic from "next/dynamic";

import type {
  TradingBox,
  TradingCandle,
  TradingLevel,
  TradingLine,
  TradingMarker,
  TradingPane,
} from "@/components/charts/trading-chart";
import { DeskLoadingState } from "@/components/loaders/dot-matrix";

const TradingChart = dynamic(
  () => import("@/components/charts/trading-chart").then((m) => m.TradingChart),
  {
    ssr: false,
    loading: () => <DeskLoadingState className="h-[460px]" />,
  },
);
import { Button } from "@/components/ui/button";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskSeriesResponse } from "@/lib/desk";
import {
  DEFAULT_ANALYZE_SYMBOL,
  DEFAULT_ANALYZE_TF,
} from "@/lib/desk/defaults";
import type { DeskSmcResponse } from "@/lib/desk/smc";
import { DEFAULT_FOREX_DATA_SOURCE } from "@/lib/forex/data-source";
import { useI18n, localizeError } from "@/lib/i18n";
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
const LAB_SETTINGS_KEY = "chat-lab:settings";

function readDataSource(): string {
  if (typeof window === "undefined") return DEFAULT_FOREX_DATA_SOURCE;
  try {
    const raw = localStorage.getItem(LAB_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { dataSource?: string };
      if (parsed.dataSource === "gate") {
        return parsed.dataSource;
      }
    }
  } catch { /* ignore */ }
  return DEFAULT_FOREX_DATA_SOURCE;
}

export function AnalyzePage() {
  const { t, locale } = useI18n();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [symbol, setSymbol] = useState(
    searchParams.get("symbol")?.toUpperCase() || DEFAULT_ANALYZE_SYMBOL,
  );
  const [timeframe, setTimeframe] = useState(
    searchParams.get("tf")?.toLowerCase() || DEFAULT_ANALYZE_TF,
  );
  const [dataSource, setDataSource] = useState<string>(DEFAULT_FOREX_DATA_SOURCE);
  const [indicators, setIndicators] =
    useState<IndicatorVisibility>(DEFAULT_INDICATORS);
  const [prefsReady, setPrefsReady] = useState(false);

  useEffect(() => {
    setIndicators(loadIndicatorPrefs());
    setDataSource(readDataSource());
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

  const seriesUrl = `/api/desk/series?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}&source=${dataSource}`;
  const smcUrl = `/api/desk/smc?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}&source=${dataSource}`;

  // Auto-refresh interval per timeframe: shorter TFs get faster refresh
  const refreshIntervalMs =
    timeframe === "m5" ? 180_000   // 3 min
    : timeframe === "m15" ? 300_000  // 5 min
    : timeframe === "m30" ? 600_000  // 10 min
    : 900_000;                       // 15 min for h1/h4/d1

  const series = useDeskFetch<DeskSeriesResponse>(seriesUrl, { refreshIntervalMs });
  const smc = useDeskFetch<DeskSmcResponse>(smcUrl, { refreshIntervalMs });



  const refetch = () => {
    series.refetch();
    smc.refetch();
  };

  const loading = series.loading || smc.loading;
  const chatQ =
    locale === "vi"
      ? `${symbol} ${timeframe}: phân tích ICT/SMC full — levels, liquidity, premium/discount, multi-TF.`
      : `${symbol} ${timeframe}: full ICT/SMC analysis — levels, liquidity, premium/discount, multi-TF.`;

  const [liveTick, setLiveTick] = useState<{ price: number; timestamp: number } | null>(null);

  // Subscribe to Realtime Live Tick SSE stream (3s interval)
  useEffect(() => {
    setLiveTick(null);
    let es: EventSource | null = null;
    try {
      es = new EventSource(`/api/desk/live-ticks?symbol=${encodeURIComponent(symbol)}`);
      es.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data && typeof data.price === "number" && Number.isFinite(data.price)) {
            setLiveTick({ price: data.price, timestamp: data.timestamp });
          }
        } catch {
          /* ignore */
        }
      };
    } catch {
      /* ignore */
    }

    return () => {
      if (es) es.close();
    };
  }, [symbol]);

  // Base candles: the heavy filter/map runs ONLY when series data changes.
  const baseCandles = useMemo((): TradingCandle[] => {
    if (!series.data?.candle?.data) return [];
    return series.data.candle.data
      .filter(
        (d) =>
          d != null &&
          typeof d.time === "number" &&
          Number.isFinite(d.time) &&
          d.time > 0 &&
          typeof d.open === "number" &&
          Number.isFinite(d.open) &&
          typeof d.high === "number" &&
          Number.isFinite(d.high) &&
          typeof d.low === "number" &&
          Number.isFinite(d.low) &&
          typeof d.close === "number" &&
          Number.isFinite(d.close),
      )
      .map((d) => ({
        time: d.time as number,
        open: d.open,
        high: d.high,
        low: d.low,
        close: d.close,
      }));
  }, [series.data]);

  // Live-adjusted candles: on every 3s tick we only clone the array and patch
  // the last (forming) bar — avoids re-filtering/re-mapping ~1000 bars per tick.
  const candles = useMemo((): TradingCandle[] => {
    if (
      baseCandles.length === 0 ||
      !liveTick ||
      typeof liveTick.price !== "number"
    ) {
      return baseCandles;
    }
    const list = baseCandles.slice();
    const lastIdx = list.length - 1;
    const last = list[lastIdx]!;
    list[lastIdx] = {
      ...last,
      close: liveTick.price,
      high: Math.max(last.high, liveTick.price),
      low: Math.min(last.low, liveTick.price),
    };
    return list;
  }, [baseCandles, liveTick]);

  const chartModel = useMemo(() => {
    if (!series.data) {
      return {
        lines: [] as TradingLine[],
        levels: [] as TradingLevel[],
        panes: [] as TradingPane[],
      };
    }

    const candleData = series.data.candle.data;
    const ind = series.data.indicators;
    const overlay = ind.ema.overlay;
    const classicOverlay = ind.classic.overlay;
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

    // Bollinger Bands (price overlay)
    if (indicators.bb) {
      const upper: Array<{ time: number; value: number }> = [];
      const middle: Array<{ time: number; value: number }> = [];
      const lower: Array<{ time: number; value: number }> = [];
      for (let i = 0; i < candleData.length; i++) {
        const row = classicOverlay[i];
        const t = candleData[i]?.time;
        if (typeof t !== "number") continue;
        if (typeof row?.bbUpper === "number") upper.push({ time: t, value: row.bbUpper });
        if (typeof row?.bbMiddle === "number") middle.push({ time: t, value: row.bbMiddle });
        if (typeof row?.bbLower === "number") lower.push({ time: t, value: row.bbLower });
      }
      if (upper.length) lines.push({ key: "bb-upper", color: "rgba(148,163,184,0.7)", data: upper, lineWidth: 1 });
      if (middle.length) lines.push({ key: "bb-mid", color: "rgba(148,163,184,0.95)", data: middle, lineWidth: 1 });
      if (lower.length) lines.push({ key: "bb-lower", color: "rgba(148,163,184,0.7)", data: lower, lineWidth: 1 });
    }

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

    const boxes: TradingBox[] = [];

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

      const currentPrice = candleData.length > 0 ? candleData[candleData.length - 1]!.close : undefined;

      // 1. FVG Rectangular Boxes
      if (indicators.fvg && smc.data.fvg) {
        const activeFvgs = smc.data.fvg
          .filter((x) => !x.mitigated)
          .sort((a, b) => {
            if (!currentPrice) return 0;
            const midA = (a.top + a.bottom) / 2;
            const midB = (b.top + b.bottom) / 2;
            return Math.abs(midA - currentPrice) - Math.abs(midB - currentPrice);
          })
          .slice(0, 4);

        activeFvgs.forEach((f, i) => {
          const isBull = f.direction === "bull";
          boxes.push({
            id: `fvg-${i}`,
            top: f.top,
            bottom: f.bottom,
            startBarIndex: f.index ?? 0,
            color: isBull ? "rgba(245, 158, 11, 0.16)" : "rgba(244, 63, 94, 0.16)",
            borderColor: isBull ? "rgba(245, 158, 11, 0.7)" : "rgba(244, 63, 94, 0.7)",
            label: `FVG (${isBull ? "BULL" : "BEAR"})`,
          });
        });
      }

      // 2. Order Block Rectangular Boxes
      if (indicators.ob && smc.data.orderBlocks) {
        const activeObs = smc.data.orderBlocks
          .filter((x) => x.status === "active" || x.status === "breaker")
          .sort((a, b) => {
            if (!currentPrice) return 0;
            const midA = (a.top + a.bottom) / 2;
            const midB = (b.top + b.bottom) / 2;
            return Math.abs(midA - currentPrice) - Math.abs(midB - currentPrice);
          })
          .slice(0, 4);

        activeObs.forEach((o, i) => {
          const isBull = o.direction === "bull";
          boxes.push({
            id: `ob-${i}`,
            top: o.top,
            bottom: o.bottom,
            startBarIndex: o.index ?? 0,
            color: isBull ? "rgba(16, 185, 129, 0.16)" : "rgba(239, 68, 68, 0.16)",
            borderColor: isBull ? "rgba(16, 185, 129, 0.7)" : "rgba(239, 68, 68, 0.7)",
            label: `OB (${isBull ? "BULL" : "BEAR"})`,
          });
        });
      }

      // 3. Liquidity Pool Rectangular Boxes
      if (indicators.liq && smc.data.liquidity) {
        const activeLiq = smc.data.liquidity
          .filter((x) => !x.swept)
          .sort((a, b) => {
            if (!currentPrice) return 0;
            return Math.abs(a.level - currentPrice) - Math.abs(b.level - currentPrice);
          })
          .slice(0, 4);

        activeLiq.forEach((l, i) => {
          const isBuy = l.side === "buy_side";
          const margin = l.level * 0.0008;
          boxes.push({
            id: `liq-${i}`,
            top: l.level + margin,
            bottom: l.level - margin,
            startBarIndex: l.startIndex ?? 0,
            endBarIndex: l.endIndex,
            color: isBuy ? "rgba(59, 130, 246, 0.18)" : "rgba(168, 85, 247, 0.18)",
            borderColor: isBuy ? "rgba(59, 130, 246, 0.75)" : "rgba(168, 85, 247, 0.75)",
            label: isBuy ? "BSL (LIQUIDITY)" : "SSL (LIQUIDITY)",
          });
        });
      }
    }

    // Oscillator panes under price
    const panes: TradingPane[] = [];

    if (indicators.rsi) {
      const data: Array<{ time: number; value: number }> = [];
      for (let i = 0; i < candleData.length; i++) {
        const v = classicOverlay[i]?.rsi;
        const t = candleData[i]?.time;
        if (typeof v === "number" && typeof t === "number") {
          data.push({ time: t, value: v });
        }
      }
      if (data.length) {
        panes.push({
          id: "rsi",
          label: "RSI",
          stretch: 1,
          series: [
            {
              key: "rsi",
              color: "#f472b6",
              data,
              lineWidth: 2,
              lastValueVisible: true,
            },
          ],
          refs: [
            { value: 70, color: "rgba(248,113,113,0.55)", title: "70" },
            { value: 50, color: "rgba(148,163,184,0.35)", title: "50" },
            { value: 30, color: "rgba(52,211,153,0.55)", title: "30" },
          ],
        });
      }
    }

    if (indicators.macd) {
      const macdLine: Array<{ time: number; value: number }> = [];
      const signalLine: Array<{ time: number; value: number }> = [];
      const hist: Array<{ time: number; value: number; color?: string }> = [];
      for (let i = 0; i < candleData.length; i++) {
        const row = classicOverlay[i];
        const t = candleData[i]?.time;
        if (typeof t !== "number") continue;
        if (typeof row?.macd === "number") macdLine.push({ time: t, value: row.macd });
        if (typeof row?.macdSignal === "number") signalLine.push({ time: t, value: row.macdSignal });
        if (typeof row?.macdHist === "number") {
          hist.push({
            time: t,
            value: row.macdHist,
            color:
              row.macdHist >= 0
                ? "rgba(52,211,153,0.65)"
                : "rgba(248,113,113,0.65)",
          });
        }
      }
      if (macdLine.length || hist.length) {
        panes.push({
          id: "macd",
          label: "MACD",
          stretch: 1.1,
          series: [
            ...(hist.length
              ? [
                  {
                    key: "macd-hist",
                    color: "rgba(52,211,153,0.65)",
                    data: hist,
                    kind: "histogram" as const,
                  },
                ]
              : []),
            ...(macdLine.length
              ? [
                  {
                    key: "macd-line",
                    color: "#38bdf8",
                    data: macdLine,
                    lineWidth: 2 as const,
                    lastValueVisible: true,
                  },
                ]
              : []),
            ...(signalLine.length
              ? [
                  {
                    key: "macd-signal",
                    color: "#fbbf24",
                    data: signalLine,
                    lineWidth: 1 as const,
                  },
                ]
              : []),
          ],
          refs: [{ value: 0, color: "rgba(148,163,184,0.4)", title: "0" }],
        });
      }
    }

    if (indicators.adx) {
      const adx: Array<{ time: number; value: number }> = [];
      const pdi: Array<{ time: number; value: number }> = [];
      const mdi: Array<{ time: number; value: number }> = [];
      for (let i = 0; i < candleData.length; i++) {
        const row = classicOverlay[i];
        const t = candleData[i]?.time;
        if (typeof t !== "number") continue;
        if (typeof row?.adx === "number") adx.push({ time: t, value: row.adx });
        if (typeof row?.plusDi === "number") pdi.push({ time: t, value: row.plusDi });
        if (typeof row?.minusDi === "number") mdi.push({ time: t, value: row.minusDi });
      }
      if (adx.length) {
        panes.push({
          id: "adx",
          label: "ADX",
          stretch: 1,
          series: [
            {
              key: "adx",
              color: "#fbbf24",
              data: adx,
              lineWidth: 2,
              lastValueVisible: true,
            },
            ...(pdi.length
              ? [{ key: "plus-di", color: "#34d399", data: pdi, lineWidth: 1 as const }]
              : []),
            ...(mdi.length
              ? [{ key: "minus-di", color: "#f87171", data: mdi, lineWidth: 1 as const }]
              : []),
          ],
          refs: [
            { value: 25, color: "rgba(251,191,36,0.45)", title: "25" },
            { value: 50, color: "rgba(248,113,113,0.4)", title: "50" },
          ],
        });
      }
    }

    if (indicators.atr) {
      const data: Array<{ time: number; value: number }> = [];
      for (let i = 0; i < candleData.length; i++) {
        const v = classicOverlay[i]?.atr;
        const t = candleData[i]?.time;
        if (typeof v === "number" && typeof t === "number") {
          data.push({ time: t, value: v });
        }
      }
      if (data.length) {
        panes.push({
          id: "atr",
          label: "ATR",
          stretch: 0.9,
          series: [
            {
              key: "atr",
              color: "#a78bfa",
              data,
              lineWidth: 2,
              lastValueVisible: true,
            },
          ],
        });
      }
    }

    return { lines, levels, boxes, panes };
  }, [series.data, smc.data, indicators]);

  // Institutional Price Action markers on candlestick chart (Decisive Reversals at Key Zones only)
  // Uses baseCandles (completed bars) so the O(n) scan does NOT re-run on every
  // 3s live tick — pattern markers only depend on closed candles anyway.
  const paMarkers = useMemo(() => {
    if (!indicators.pa || !baseCandles.length || baseCandles.length < 10) return [];
    const markers: TradingMarker[] = [];
    const levels = chartModel.levels || [];

    // Helper: check if price is near any S/R level within 0.35%
    const isNearLevel = (price: number) => {
      if (!levels.length) return false;
      return levels.some((lvl) => Math.abs(price - lvl.price) / lvl.price <= 0.0035);
    };

    const LOOKBACK = 6;

    for (let i = LOOKBACK; i < baseCandles.length; i++) {
      const c = baseCandles[i]!;
      const prev = baseCandles[i - 1]!;
      const range = c.high - c.low;
      if (range <= 0) continue;

      const body = Math.abs(c.close - c.open);
      const upperShadow = c.high - Math.max(c.open, c.close);
      const lowerShadow = Math.min(c.open, c.close) - c.low;
      const isBullish = c.close >= c.open;
      const lowerPct = lowerShadow / range;
      const upperPct = upperShadow / range;
      const bodyPct = body / range;

      // Local swing extreme check (past LOOKBACK bars)
      let isLocalLow = true;
      let isLocalHigh = true;
      for (let k = 1; k <= LOOKBACK; k++) {
        const past = candles[i - k]!;
        if (c.low > past.low) isLocalLow = false;
        if (c.high < past.high) isLocalHigh = false;
      }

      // --- 1. Bullish Pinbar / Rejection ---
      // Strict criteria: Lower shadow >= 50% of range, upper shadow <= 20%, body <= 35%
      // Must occur at a local low OR near a Support level
      const isBullishPinbar = lowerPct >= 0.50 && upperPct <= 0.20 && bodyPct <= 0.35;
      if (isBullishPinbar && (isLocalLow || isNearLevel(c.low))) {
        markers.push({
          time: c.time,
          position: "belowBar",
          color: "#34d399",
          shape: "arrowUp",
          text: "Pinbar",
        });
        continue;
      }

      // --- 2. Bearish Pinbar / Rejection ---
      // Strict criteria: Upper shadow >= 50% of range, lower shadow <= 20%, body <= 35%
      // Must occur at a local high OR near a Resistance level
      const isBearishPinbar = upperPct >= 0.50 && lowerPct <= 0.20 && bodyPct <= 0.35;
      if (isBearishPinbar && (isLocalHigh || isNearLevel(c.high))) {
        markers.push({
          time: c.time,
          position: "aboveBar",
          color: "#f87171",
          shape: "arrowDown",
          text: "Pinbar",
        });
        continue;
      }

      // --- 3. Bullish Engulfing ---
      // Previous candle was bearish, current candle engulfs previous body (>= 1.1x) and closes above prev high/open
      // Must occur at a local low OR near Support
      const prevBody = Math.abs(prev.close - prev.open);
      const prevIsBearish = prev.close < prev.open;
      const isBullishEngulfing =
        isBullish &&
        prevIsBearish &&
        c.close >= prev.open &&
        c.open <= prev.close &&
        body >= prevBody * 1.1;

      if (isBullishEngulfing && (isLocalLow || isNearLevel(c.low))) {
        markers.push({
          time: c.time,
          position: "belowBar",
          color: "#38bdf8",
          shape: "arrowUp",
          text: "Engulfing",
        });
        continue;
      }

      // --- 4. Bearish Engulfing ---
      // Previous candle was bullish, current candle engulfs previous body (>= 1.1x) and closes below prev low/open
      // Must occur at a local high OR near Resistance
      const prevIsBullish = prev.close > prev.open;
      const isBearishEngulfing =
        !isBullish &&
        prevIsBullish &&
        c.close <= prev.open &&
        c.open >= prev.close &&
        body >= prevBody * 1.1;

      if (isBearishEngulfing && (isLocalHigh || isNearLevel(c.high))) {
        markers.push({
          time: c.time,
          position: "aboveBar",
          color: "#fb7185",
          shape: "arrowDown",
          text: "Engulfing",
        });
      }
    }
    return markers;
  }, [indicators.pa, baseCandles, chartModel.levels]);

  const combinedMarkers = paMarkers;

  const chartBars = series.data?.candle.data.length ?? 0;
  const totalBars = series.data?.snapshot.bars ?? 0;
  const lastUpdated = series.data?.fetchedAt
    ? new Date(series.data.fetchedAt).toLocaleTimeString()
    : null;

  return (
    <div className="flex flex-col space-y-2">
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
              className="h-8 border-border/60"
            >
              <RefreshCwIcon
                className={cn("size-3.5", loading && "animate-spin")}
                aria-hidden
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
          description={localizeError(series.error, locale)}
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
            last={liveTick?.price ?? series.data.snapshot.last}
            changePct={series.data.snapshot.changePct}
            trend={series.data.snapshot.trend}
            decimals={series.data.snapshot.decimals}
            bars={series.data.snapshot.bars}
            cached={series.data.snapshot.cached}
            smc={smc.data}
          />

          <DeskCard
            title={`${series.data.symbol} · ${series.data.timeframe.toUpperCase()}`}
            description={`${chartBars}${totalBars !== chartBars ? `/${totalBars}` : ""} ${t.snapshot.bars}${lastUpdated ? ` · updated ${lastUpdated}` : ""}${series.data.snapshot.cached ? " (cached)" : ""}`}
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
                  osc: t.analyze.indOsc,
                  levels: t.analyze.indLevels,
                  smc: "SMC",
                  clean: t.analyze.presetClean,
                  trend: t.analyze.presetTrend,
                  wave: t.analyze.presetWave,
                  levelsPreset: t.analyze.presetLevels,
                  presetPa: t.analyze.presetPa,
                  smcPreset: t.analyze.presetSmc,
                  full: t.analyze.presetFull,
                  more: t.analyze.overlays,
                }}
                className="max-w-[min(100%,56rem)] justify-end"
              />
            }
            bodyClassName="pt-1 sm:pt-1.5"
          >
            <TradingChart
              key={`${series.data.source}-${symbol}-${timeframe}`}
              candles={candles}
              lines={chartModel.lines}
              levels={chartModel.levels}
              boxes={chartModel.boxes}
              markers={combinedMarkers.length > 0 ? combinedMarkers : undefined}
              panes={chartModel.panes}
              height={540}
              decimals={series.data.snapshot.decimals}
              visibleBars={140}
              className="max-w-full"
            />
          </DeskCard>

          {smc.error && !smc.data ? (
            <EmptyState
              title={t.analyze.smcUnavailable}
              description={localizeError(smc.error, locale)}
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
              last={liveTick?.price ?? series.data.snapshot.last}
              decimals={series.data.snapshot.decimals}
              bars={candles}
              changePct={series.data.snapshot.changePct}
              trend={series.data.snapshot.trend}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}

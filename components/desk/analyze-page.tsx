"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Maximize2Icon,
  Minimize2Icon,
  MessageSquareIcon,
  RefreshCwIcon,
} from "lucide-react";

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
  const isVi = locale === "vi";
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

  // Fullscreen state & Portal height
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fsHeight, setFsHeight] = useState(650);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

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

  // Fullscreen resize & ESC key handler
  useEffect(() => {
    if (!isFullscreen) return;

    const updateFsHeight = () => {
      setFsHeight(Math.max(350, window.innerHeight - 85));
    };

    updateFsHeight();
    window.addEventListener("resize", updateFsHeight);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("resize", updateFsHeight);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isFullscreen]);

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
      }))
      .sort((a, b) => a.time - b.time);
  }, [series.data?.candle?.data]);

  // Fast live tick update: overlay ONLY the last bar close in O(1) time
  const candles = useMemo((): TradingCandle[] => {
    if (!baseCandles.length) return baseCandles;
    if (!liveTick?.price) return baseCandles;

    const copy = [...baseCandles];
    const lastIdx = copy.length - 1;
    const lastBar = copy[lastIdx]!;
    copy[lastIdx] = {
      ...lastBar,
      close: liveTick.price,
      high: Math.max(lastBar.high, liveTick.price),
      low: Math.min(lastBar.low, liveTick.price),
    };
    return copy;
  }, [baseCandles, liveTick]);

  // Derived indicators & overlays on closed candles
  const classicOverlay = useMemo(() => {
    if (!series.data?.indicators?.classic?.overlay) return [];
    return series.data.indicators.classic.overlay;
  }, [series.data?.indicators?.classic?.overlay]);

  // Transform raw indicator data into lightweight-charts options
  const chartModel = useMemo(() => {
    const lines: TradingLine[] = [];
    const candleData = candles;

    const emaOverlay = series.data?.indicators?.ema?.overlay;
    if (indicators.ema21 && Array.isArray(emaOverlay)) {
      const pts = emaOverlay
        .map((row, i) => ({ time: candleData[i]?.time, value: row.ema21 }))
        .filter((d): d is { time: number; value: number } => d.time != null && typeof d.value === "number");
      if (pts.length) lines.push({ key: "ema21", color: "#38bdf8", data: pts, lineWidth: 1.5 });
    }

    if (indicators.ema34 && Array.isArray(emaOverlay)) {
      const pts = emaOverlay
        .map((row, i) => ({ time: candleData[i]?.time, value: row.ema34 }))
        .filter((d): d is { time: number; value: number } => d.time != null && typeof d.value === "number");
      if (pts.length) lines.push({ key: "ema34", color: "#a78bfa", data: pts, lineWidth: 1.5 });
    }

    if (indicators.ema89 && Array.isArray(emaOverlay)) {
      const pts = emaOverlay
        .map((row, i) => ({ time: candleData[i]?.time, value: row.ema89 }))
        .filter((d): d is { time: number; value: number } => d.time != null && typeof d.value === "number");
      if (pts.length) lines.push({ key: "ema89", color: "#fbbf24", data: pts, lineWidth: 2 });
    }

    if (indicators.bb && classicOverlay.length) {
      const u = classicOverlay.map((row, i) => ({ time: candleData[i]?.time, value: row.bbUpper })).filter((d): d is { time: number; value: number } => d.time != null && typeof d.value === "number");
      const m = classicOverlay.map((row, i) => ({ time: candleData[i]?.time, value: row.bbMiddle })).filter((d): d is { time: number; value: number } => d.time != null && typeof d.value === "number");
      const l = classicOverlay.map((row, i) => ({ time: candleData[i]?.time, value: row.bbLower })).filter((d): d is { time: number; value: number } => d.time != null && typeof d.value === "number");
      if (u.length) lines.push({ key: "bb-upper", color: "rgba(148, 163, 184, 0.5)", data: u, lineWidth: 1 });
      if (m.length) lines.push({ key: "bb-middle", color: "rgba(148, 163, 184, 0.7)", data: m, lineWidth: 1 });
      if (l.length) lines.push({ key: "bb-lower", color: "rgba(148, 163, 184, 0.5)", data: l, lineWidth: 1 });
    }

    const levels: TradingLevel[] = [];

    if (indicators.pivot && series.data?.indicators?.pivot) {
      const p = series.data.indicators.pivot;

      if (p.history && p.history.length > 0) {
        for (let segIdx = 0; segIdx < p.history.length; segIdx++) {
          const seg = p.history[segIdx]!;
          const keys: Array<keyof typeof seg.levels> = ["r3", "r2", "r1", "pivot", "s1", "s2", "s3"];

          for (const key of keys) {
            const val = seg.levels[key];
            if (typeof val !== "number" || !Number.isFinite(val)) continue;

            const pts: Array<{ time: number; value: number }> = [];
            for (let i = seg.startIndex; i <= seg.endIndex && i < candleData.length; i++) {
              const t = candleData[i]?.time;
              if (typeof t === "number") {
                pts.push({ time: t, value: val });
              }
            }

            if (pts.length > 0) {
              const color = PIVOT_FIB_COLORS[key] || "rgba(148,163,184,0.6)";
              lines.push({
                key: `pp-${segIdx}-${key}`,
                color,
                data: pts,
                lineWidth: key === "pivot" ? 2 : 1,
                lineStyle: key === "pivot" ? 0 : 2,
              });
            }
          }
        }
      }
    }

    if (indicators.sr && series.data?.indicators?.sr?.levels) {
      for (const lvl of series.data.indicators.sr.levels) {
        levels.push({
          price: lvl.price,
          title: lvl.kind.toUpperCase(),
          color: lvl.kind === "resistance" ? "rgba(248,113,113,0.75)" : "rgba(52,211,153,0.75)",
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
  }, [series.data, smc.data, indicators, candles, classicOverlay]);

  // Institutional Price Action markers on candlestick chart (Decisive Reversals at Key Zones only)
  const paMarkers = useMemo(() => {
    if (!indicators.pa || !baseCandles.length || baseCandles.length < 10) return [];
    const markers: TradingMarker[] = [];
    const levels = chartModel.levels || [];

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

      let isLocalLow = true;
      let isLocalHigh = true;
      for (let k = 1; k <= LOOKBACK; k++) {
        const past = candles[i - k]!;
        if (c.low > past.low) isLocalLow = false;
        if (c.high < past.high) isLocalHigh = false;
      }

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
  }, [indicators.pa, baseCandles, candles, chartModel.levels]);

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
              <div className="flex flex-wrap items-center gap-1.5 justify-end">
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
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsFullscreen(true)}
                  className="h-6.5 text-[11px] gap-1 px-2 border-border/60 bg-background/60 hover:bg-accent"
                  title={isVi ? "Toàn màn hình" : "Fullscreen"}
                >
                  <Maximize2Icon className="size-3" />
                  <span className="hidden sm:inline">{isVi ? "Toàn màn hình" : "Fullscreen"}</span>
                </Button>
              </div>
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

      {/* Fullscreen React Portal Modal Overlay for Analyze Chart */}
      {isFullscreen && mounted && series.data ? (
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex flex-col bg-background p-3.5 h-screen w-screen space-y-2 overflow-hidden shadow-2xl"
            style={{
              backgroundColor: "var(--background, #09090b)",
              color: "var(--foreground, #f4f4f5)",
            }}
          >
            {/* Fullscreen Header: Symbol, Timeframe, Live Price, Indicator Toggles & Exit Button */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-2">
              <div className="flex items-center gap-2 font-mono text-sm font-bold">
                <span className="text-foreground">{series.data.symbol}</span>
                <span className="text-muted-foreground">·</span>
                <span className="text-primary">{series.data.timeframe.toUpperCase()}</span>
                <span className="text-xs font-semibold text-emerald-500 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-md">
                  {liveTick?.price ?? series.data.snapshot.last}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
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
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsFullscreen(false)}
                  className="h-7 text-xs gap-1.5 border-border/60 bg-background/60 hover:bg-accent"
                >
                  <Minimize2Icon className="size-3.5" />
                  <span>{isVi ? "Thu nhỏ (ESC)" : "Exit (ESC)"}</span>
                </Button>
              </div>
            </div>

            {/* Main Fullscreen TradingChart Canvas (Bounded fitContainerHeight=true to ensure sub-windows fit inside viewport) */}
            <div className="flex-1 w-full overflow-hidden rounded-xl border border-border/40 bg-background/60">
              <TradingChart
                key={`fs-${series.data.source}-${symbol}-${timeframe}`}
                candles={candles}
                lines={chartModel.lines}
                levels={chartModel.levels}
                boxes={chartModel.boxes}
                markers={combinedMarkers.length > 0 ? combinedMarkers : undefined}
                panes={chartModel.panes}
                height={fsHeight}
                fitContainerHeight={true}
                decimals={series.data.snapshot.decimals}
                visibleBars={160}
                className="max-w-full"
              />
            </div>
          </div>,
          document.body,
        )
      ) : null}
    </div>
  );
}

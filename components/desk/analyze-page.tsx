"use client";

import { useCallback, useEffect, useMemo, useRef, useState, lazy, Suspense } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  Maximize2Icon,
  Minimize2Icon,
  MessageSquareIcon,
  RefreshCwIcon,
} from "lucide-react";


import type {
  TradingBox,
  TradingCandle,
  TradingLevel,
  TradingLine,
  TradingMarker,
  TradingPane,
} from "@/components/charts/trading-chart";
import { DeskLoadingState } from "@/components/ui/dot-matrix-loader";

const LazyTradingChart = lazy(() =>
  import("@/components/charts/trading-chart").then((m) => ({
    default: m.TradingChart,
  })),
);

function TradingChart(props: React.ComponentProps<typeof LazyTradingChart>) {
  return (
    <Suspense fallback={<DeskLoadingState className="h-[460px]" />}>
      <LazyTradingChart {...props} />
    </Suspense>
  );
}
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
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = useMemo(
    () => new URLSearchParams(location.searchStr),
    [location.searchStr],
  );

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
      navigate({
        to: ".",
        search: (prev: any) => ({ ...prev, symbol: s, tf }),
        replace: true,
      });
    },
    [navigate],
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
      ? `${symbol} ${timeframe}: phân tích Pure Price Action full — cấu trúc nến, swings đỉnh đáy, cản ngang S/R, bẫy giá sweeps, đệm ATR.`
      : `${symbol} ${timeframe}: full Pure Price Action analysis — candle anatomy, swings, S/R levels, liquidity sweeps, ATR buffer.`;

  const [liveTick, setLiveTick] = useState<{ price: number; timestamp: number } | null>(null);

  // Subscribe to Realtime Live Tick SSE stream (3s interval)
  useEffect(() => {
    setLiveTick(null);
    let es: EventSource | null = null;
    let reconnectTimeout: NodeJS.Timeout | null = null;
    let isCancelled = false;

    const connectSse = () => {
      if (isCancelled) return;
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

        es.onerror = () => {
          if (es) {
            es.close();
            es = null;
          }
          if (!isCancelled && !reconnectTimeout) {
            reconnectTimeout = setTimeout(() => {
              reconnectTimeout = null;
              connectSse();
            }, 5000);
          }
        };
      } catch {
        /* ignore */
      }
    };

    connectSse();

    return () => {
      isCancelled = true;
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (es) es.close();
    };
  }, [symbol]);

  // Reset live tick when timeframe changes to avoid stale price on new series
  useEffect(() => {
    setLiveTick(null);
  }, [timeframe]);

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
  const atrOverlay = useMemo(() => {
    return series.data?.indicators?.atr?.overlay ?? [];
  }, [series.data?.indicators?.atr?.overlay]);

  // Transform raw indicator data into lightweight-charts options
  const chartModel = useMemo(() => {
    const lines: TradingLine[] = [];
    const candleData = candles;
    const currentPrice = candleData.length > 0 ? candleData[candleData.length - 1]!.close : undefined;

    const levels: TradingLevel[] = [];

    if (indicators.pivot && series.data?.indicators?.pivot) {
      const p = series.data.indicators.pivot;

      if (p.history && p.history.length > 0) {
        // Chỉ vẽ cho phân đoạn hiện tại/mới nhất để tránh tạo lưới dày đặc che khuất nến
        const segIdx = p.history.length - 1;
        const seg = p.history[segIdx]!;
        const keys: Array<keyof typeof seg.levels> = ["r3", "r2", "r1", "pivot", "s1", "s2", "s3"];
        const t0 = Math.floor(seg.startTs / 1000);
        const t1 = Math.max(t0 + 1, Math.floor(seg.endTs / 1000));

        for (const key of keys) {
          const val = seg.levels[key];
          if (typeof val !== "number" || !Number.isFinite(val)) continue;

          const color =
            (key === "pivot"
              ? PIVOT_FIB_COLORS.P
              : PIVOT_FIB_COLORS[key.toUpperCase() as keyof typeof PIVOT_FIB_COLORS]) ||
            "rgba(148,163,184,0.6)";

          lines.push({
            key: `pp-${segIdx}-${key}`,
            color,
            data: [
              { time: t0, value: val },
              { time: t1, value: val },
            ],
            lineWidth: key === "pivot" ? 2 : 1,
            lineStyle: key === "pivot" ? 0 : 2,
          });
        }
      }
    }

    if (indicators.sr && series.data?.indicators?.sr?.levels) {
      const allSr = series.data.indicators.sr.levels;
      if (currentPrice != null) {
        const resistances = allSr
          .filter((lvl) => lvl.kind === "resistance" || lvl.price >= currentPrice)
          .sort((a, b) => Math.abs(a.price - currentPrice) - Math.abs(b.price - currentPrice))
          .slice(0, 3);
        const supports = allSr
          .filter((lvl) => lvl.kind === "support" || lvl.price < currentPrice)
          .sort((a, b) => Math.abs(a.price - currentPrice) - Math.abs(b.price - currentPrice))
          .slice(0, 3);

        for (const lvl of [...resistances, ...supports]) {
          levels.push({
            price: lvl.price,
            title: lvl.kind.toUpperCase(),
            color: lvl.kind === "resistance" ? "rgba(248,113,113,0.75)" : "rgba(52,211,153,0.75)",
            dashed: true,
          });
        }
      } else {
        for (const lvl of allSr.slice(0, 6)) {
          levels.push({
            price: lvl.price,
            title: lvl.kind.toUpperCase(),
            color: lvl.kind === "resistance" ? "rgba(248,113,113,0.75)" : "rgba(52,211,153,0.75)",
            dashed: true,
          });
        }
      }
    }

    // SMC zone boxes — TradingView/LuxAlgo-style lifecycle:
    // active zones anchor at their origin candle and extend right until worked;
    // worked zones (filled FVG / mitigated OB / swept liquidity) terminate at the
    // candle that worked them, drawn dimmed underneath the active ones.
    const boxes: TradingBox[] = [];
    const endedBoxes: TradingBox[] = [];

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

      // currentPrice already initialized above

      // Helper to align server timestamps to client chart candles
      const findCandleIndex = (
        timestampOrIso?: number | string,
      ): { index?: number; sec?: number } => {
        if (!timestampOrIso || !candleData.length) return {};
        let sec: number;
        if (typeof timestampOrIso === "number") {
          sec = timestampOrIso > 1e11 ? Math.floor(timestampOrIso / 1000) : timestampOrIso;
        } else {
          const parsed = Date.parse(timestampOrIso);
          if (isNaN(parsed)) return {};
          sec = Math.floor(parsed / 1000);
        }

        let low = 0;
        let high = candleData.length - 1;
        if (sec <= candleData[0]!.time) return { index: 0, sec };
        if (sec >= candleData[high]!.time) return { index: high, sec };

        while (low <= high) {
          const mid = (low + high) >> 1;
          const t = candleData[mid]!.time;
          if (t === sec) return { index: mid, sec };
          if (t < sec) low = mid + 1;
          else high = mid - 1;
        }
        return { index: Math.max(0, high), sec };
      };

      const byPriceProximity = <T extends { top: number; bottom: number }>(a: T, b: T) => {
        if (!currentPrice) return 0;
        return (
          Math.abs((a.top + a.bottom) / 2 - currentPrice) -
          Math.abs((b.top + b.bottom) / 2 - currentPrice)
        );
      };

      const palettes = {
        fvg: {
          bull: { fill: "rgba(245, 158, 11, 0.14)", border: "rgba(245, 158, 11, 0.7)" },
          bear: { fill: "rgba(244, 63, 94, 0.14)", border: "rgba(244, 63, 94, 0.7)" },
        },
        ob: {
          bull: { fill: "rgba(16, 185, 129, 0.14)", border: "rgba(16, 185, 129, 0.7)" },
          bear: { fill: "rgba(239, 68, 68, 0.14)", border: "rgba(239, 68, 68, 0.7)" },
        },
        liq: {
          buy: { fill: "rgba(59, 130, 246, 0.16)", border: "rgba(59, 130, 246, 0.75)" },
          sell: { fill: "rgba(168, 85, 247, 0.16)", border: "rgba(168, 85, 247, 0.75)" },
        },
      };
      const withAlpha = (p: { fill: string; border: string }, alpha: string) => ({
        fill: p.fill.replace(/, [0.\d]+\)$/, `, ${alpha})`),
        border: p.border.replace(/, [0.\d]+\)$/, `, ${alpha})`),
      });
      const dimmed = (p: { fill: string; border: string }) => withAlpha(p, "0.06");
      const dimmedBorder = (p: { fill: string; border: string }) => withAlpha(p, "0.28");
      const breaker = (p: { fill: string; border: string }) => withAlpha(p, "0.5");

      // 1. FVG Rectangular Boxes — active gaps extend right with a CE (50%) midline;
      //    filled gaps terminate at the mitigation candle
      if (indicators.fvg && smc.data.fvg) {
        const activeFvgs = smc.data.fvg
          .filter((x) => !x.mitigated)
          .sort(byPriceProximity)
          .slice(0, 4);
        const filledFvgs = smc.data.fvg
          .filter((x) => x.mitigated && (x.mitigatedTimestamp || x.mitigatedTime))
          .sort((a, b) => (b.mitigatedTimestamp ?? 0) - (a.mitigatedTimestamp ?? 0))
          .slice(0, 2);

        activeFvgs.forEach((f, i) => {
          const isBull = f.direction === "bull";
          const pal = isBull ? palettes.fvg.bull : palettes.fvg.bear;
          const start = findCandleIndex(f.timestamp ?? f.time);
          boxes.push({
            id: `fvg-${i}`,
            top: f.top,
            bottom: f.bottom,
            startBarIndex: start.index,
            startTime: start.sec,
            color: pal.fill,
            borderColor: pal.border,
            label: `FVG (${isBull ? "BULL" : "BEAR"})`,
            midline: true,
          });
        });

        filledFvgs.forEach((f, i) => {
          const isBull = f.direction === "bull";
          const pal = isBull ? palettes.fvg.bull : palettes.fvg.bear;
          const start = findCandleIndex(f.timestamp ?? f.time);
          const end = findCandleIndex(f.mitigatedTimestamp ?? f.mitigatedTime);
          endedBoxes.push({
            id: `fvg-filled-${i}`,
            top: f.top,
            bottom: f.bottom,
            startBarIndex: start.index,
            endBarIndex: end.index,
            startTime: start.sec,
            endTime: end.sec,
            color: dimmed(pal).fill,
            borderColor: dimmedBorder(pal).border,
            label: `FVG (${isBull ? "BULL" : "BEAR"}) · FILL`,
          });
        });
      }

      // 2. Order Block Rectangular Boxes — active blocks extend right;
      //    breakers stay open-ended with a dashed border (flipped polarity level);
      //    mitigated blocks terminate at the first touch candle
      if (indicators.ob && smc.data.orderBlocks) {
        const activeObs = smc.data.orderBlocks
          .filter((x) => x.status === "active")
          .sort(byPriceProximity)
          .slice(0, 4);
        const breakerObs = smc.data.orderBlocks
          .filter((x) => x.status === "breaker")
          .sort(byPriceProximity)
          .slice(0, 2);
        const mitigatedObs = smc.data.orderBlocks
          .filter((x) => x.status === "mitigated" && (x.mitigatedTimestamp || x.mitigatedTime))
          .sort((a, b) => (b.mitigatedTimestamp ?? 0) - (a.mitigatedTimestamp ?? 0))
          .slice(0, 2);

        activeObs.forEach((o, i) => {
          const isBull = o.direction === "bull";
          const pal = isBull ? palettes.ob.bull : palettes.ob.bear;
          const start = findCandleIndex(o.timestamp ?? o.time);
          boxes.push({
            id: `ob-${i}`,
            top: o.top,
            bottom: o.bottom,
            startBarIndex: start.index,
            startTime: start.sec,
            color: pal.fill,
            borderColor: pal.border,
            label: `OB (${isBull ? "BULL" : "BEAR"})`,
          });
        });

        breakerObs.forEach((o, i) => {
          const isBull = o.direction === "bull";
          const pal = breaker(isBull ? palettes.ob.bull : palettes.ob.bear);
          const start = findCandleIndex(o.timestamp ?? o.time);
          boxes.push({
            id: `ob-breaker-${i}`,
            top: o.top,
            bottom: o.bottom,
            startBarIndex: start.index,
            startTime: start.sec,
            color: pal.fill,
            borderColor: pal.border,
            label: `BREAKER (${isBull ? "BULL" : "BEAR"})`,
            dashed: true,
          });
        });

        mitigatedObs.forEach((o, i) => {
          const isBull = o.direction === "bull";
          const pal = isBull ? palettes.ob.bull : palettes.ob.bear;
          const start = findCandleIndex(o.timestamp ?? o.time);
          const end = findCandleIndex(o.mitigatedTimestamp ?? o.mitigatedTime);
          endedBoxes.push({
            id: `ob-mit-${i}`,
            top: o.top,
            bottom: o.bottom,
            startBarIndex: start.index,
            endBarIndex: end.index,
            startTime: start.sec,
            endTime: end.sec,
            color: dimmed(pal).fill,
            borderColor: dimmedBorder(pal).border,
            label: `OB (${isBull ? "BULL" : "BEAR"}) · MIT`,
          });
        });
      }

      // 3. Liquidity Pool Rectangular Boxes — resting pools extend right until taken;
      //    swept pools terminate at the sweep candle
      if (indicators.liq && smc.data.liquidity) {
        const restingLiq = smc.data.liquidity
          .filter((x) => !x.swept)
          .sort((a, b) => {
            if (!currentPrice) return 0;
            return Math.abs(a.level - currentPrice) - Math.abs(b.level - currentPrice);
          })
          .slice(0, 4);
        const sweptPools = smc.data.liquidity
          .filter((x) => x.swept && (x.sweptTimestamp || x.sweptTime))
          .sort((a, b) => (b.sweptTimestamp ?? 0) - (a.sweptTimestamp ?? 0))
          .slice(0, 2);

        restingLiq.forEach((l, i) => {
          const isBuy = l.side === "buy_side";
          const pal = isBuy ? palettes.liq.buy : palettes.liq.sell;
          const margin = l.level * 0.0008;
          const start = findCandleIndex(l.timestamp ?? l.time);
          boxes.push({
            id: `liq-${i}`,
            top: l.level + margin,
            bottom: l.level - margin,
            startBarIndex: start.index,
            startTime: start.sec,
            color: pal.fill,
            borderColor: pal.border,
            label: isBuy ? "BSL (LIQUIDITY)" : "SSL (LIQUIDITY)",
          });
        });

        sweptPools.forEach((l, i) => {
          const isBuy = l.side === "buy_side";
          const pal = isBuy ? palettes.liq.buy : palettes.liq.sell;
          const margin = l.level * 0.0008;
          const start = findCandleIndex(l.timestamp ?? l.time);
          const end = findCandleIndex(l.sweptTimestamp ?? l.sweptTime);
          endedBoxes.push({
            id: `liq-swept-${i}`,
            top: l.level + margin,
            bottom: l.level - margin,
            startBarIndex: start.index,
            endBarIndex: end.index,
            startTime: start.sec,
            endTime: end.sec,
            color: dimmed(pal).fill,
            borderColor: dimmedBorder(pal).border,
            label: `${isBuy ? "BSL" : "SSL"} · SWEPT`,
          });
        });
      }
    }

    // Context & Volatility panes under price
    const panes: TradingPane[] = [];

    if (indicators.atr) {
      const data: Array<{ time: number; value: number }> = [];
      for (let i = 0; i < candleData.length; i++) {
        const v = atrOverlay[i]?.atr;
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

    // Worked (ended) zones paint first so active zones stay on top
    return { lines, levels, boxes: [...endedBoxes, ...boxes], panes };
  }, [series.data, smc.data, indicators, candles, atrOverlay]);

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
              <Link to="/chat" search={{ q: chatQ }}>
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
            candleData={candles}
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
                    levels: isVi ? "Mức Cản & Đệm Rủi Ro" : "Levels & Risk Buffer",
                    smc: isVi ? "Price Action Core" : "Price Action Core",
                    clean: isVi ? "Nến Trơn" : "Clean",
                    levelsPreset: isVi ? "Mức Cản" : "Key Levels",
                    smcPreset: isVi ? "Price Action" : "Price Action",
                    full: isVi ? "Tất Cả" : "Full",
                    more: isVi ? "Bộ Lọc Hiển Thị" : "Overlays",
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
                <span className="text-xs font-semibold text-bull bg-bull/10 border border-bull/20 px-2 py-0.5 rounded-md">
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
                    levels: isVi ? "Mức Cản & Đệm Rủi Ro" : "Levels & Risk Buffer",
                    smc: isVi ? "Price Action Core" : "Price Action Core",
                    clean: isVi ? "Nến Trơn" : "Clean",
                    levelsPreset: isVi ? "Mức Cản" : "Key Levels",
                    smcPreset: isVi ? "Price Action" : "Price Action",
                    full: isVi ? "Tất Cả" : "Full",
                    more: isVi ? "Bộ Lọc Hiển Thị" : "Overlays",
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

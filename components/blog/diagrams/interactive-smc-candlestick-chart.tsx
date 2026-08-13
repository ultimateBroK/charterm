"use client";

import { useEffect, useRef, useState, memo } from "react";
import {
  createChart,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  LineStyle,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
  type IPriceLine,
} from "lightweight-charts";
import {
  BarChart3Icon,
  LayersIcon,
  Maximize2Icon,
  RotateCcwIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TargetIcon,
  TrendingUpIcon,
  ZapIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

/* ------------------------------------------------------------------ */
/* Synthetic High-Quality SMC Candlestick Dataset                     */
/* ------------------------------------------------------------------ */

const SMC_CANDLE_DATA: Array<{
  time: UTCTimestamp;
  open: number;
  high: number;
  low: number;
  close: number;
}> = [
  // 1. Asian Range (Accumulation 1.0800 - 1.0825)
  { time: 1723600800 as UTCTimestamp, open: 1.0810, high: 1.0820, low: 1.0805, close: 1.0815 },
  { time: 1723604400 as UTCTimestamp, open: 1.0815, high: 1.0824, low: 1.0808, close: 1.0822 }, // EQH 1
  { time: 1723608000 as UTCTimestamp, open: 1.0822, high: 1.0825, low: 1.0812, close: 1.0816 },
  { time: 1723611600 as UTCTimestamp, open: 1.0816, high: 1.0821, low: 1.0802, close: 1.0806 }, // EQL 1
  { time: 1723615200 as UTCTimestamp, open: 1.0806, high: 1.0824, low: 1.0804, close: 1.0823 }, // EQH 2 (BSL Built)

  // 2. London Open Judas Swing (Manipulation: Sweep BSL at 1.0845, Reclaim)
  { time: 1723618800 as UTCTimestamp, open: 1.0823, high: 1.0848, low: 1.0818, close: 1.0820 }, // SWEEP WICK!
  { time: 1723622400 as UTCTimestamp, open: 1.0820, high: 1.0822, low: 1.0792, close: 1.0795 }, // CHoCH Breakdown!
  { time: 1723626000 as UTCTimestamp, open: 1.0795, high: 1.0798, low: 1.0770, close: 1.0774 }, // Big FVG Creation!

  // 3. Retracement to 50% CE of FVG & Bearish Order Block (1.0808)
  { time: 1723629600 as UTCTimestamp, open: 1.0774, high: 1.0790, low: 1.0772, close: 1.0788 },
  { time: 1723633200 as UTCTimestamp, open: 1.0788, high: 1.0810, low: 1.0785, close: 1.0805 }, // CE Retest Entry!

  // 4. New York Session Expansion (Distribution to 1.0720 SSL Target)
  { time: 1723636800 as UTCTimestamp, open: 1.0805, high: 1.0806, low: 1.0762, close: 1.0765 }, // BOS 1
  { time: 1723640400 as UTCTimestamp, open: 1.0765, high: 1.0768, low: 1.0740, close: 1.0745 }, // BOS 2
  { time: 1723644000 as UTCTimestamp, open: 1.0745, high: 1.0748, low: 1.0722, close: 1.0725 }, // SSL Hit!
  { time: 1723647600 as UTCTimestamp, open: 1.0725, high: 1.0735, low: 1.0718, close: 1.0730 },
];

export const InteractiveSmcCandlestickChart = memo(function InteractiveSmcCandlestickChart() {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);

  // Overlay Lines Refs
  const bslLineRef = useRef<IPriceLine | null>(null);
  const sslLineRef = useRef<IPriceLine | null>(null);
  const ceLineRef = useRef<IPriceLine | null>(null);

  const [showLiquidity, setShowLiquidity] = useState(true);
  const [showFvgCe, setShowFvgCe] = useState(true);
  const [activeCrosshair, setActiveCrosshair] = useState<{
    time: string;
    open: number;
    high: number;
    low: number;
    close: number;
  } | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const chart = createChart(container, {
      width: container.clientWidth,
      height: 380,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#a1a1aa",
        fontFamily: "var(--font-mono), monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: "rgba(255, 255, 255, 0.04)" },
        horzLines: { color: "rgba(255, 255, 255, 0.04)" },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: "rgba(245, 158, 11, 0.4)",
          width: 1,
          style: LineStyle.Dashed,
        },
        horzLine: {
          color: "rgba(245, 158, 11, 0.4)",
          width: 1,
          style: LineStyle.Dashed,
        },
      },
      rightPriceScale: {
        borderColor: "rgba(255, 255, 255, 0.1)",
        scaleMargins: { top: 0.15, bottom: 0.15 },
      },
      timeScale: {
        borderColor: "rgba(255, 255, 255, 0.1)",
        timeVisible: true,
        secondsVisible: false,
      },
    });

    chartRef.current = chart;

    const candlestickSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#10b981",
      downColor: "#ef4444",
      borderVisible: false,
      wickUpColor: "#10b981",
      wickDownColor: "#ef4444",
    });

    candlestickSeries.setData(SMC_CANDLE_DATA);
    seriesRef.current = candlestickSeries;

    // Price Lines
    bslLineRef.current = candlestickSeries.createPriceLine({
      price: 1.0848,
      color: "#ef4444",
      lineWidth: 2,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: "BSL Sweep (1.0848)",
    });

    ceLineRef.current = candlestickSeries.createPriceLine({
      price: 1.0810,
      color: "#f59e0b",
      lineWidth: 2,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: "FVG 50% CE Entry (1.0810)",
    });

    sslLineRef.current = candlestickSeries.createPriceLine({
      price: 1.0720,
      color: "#3b82f6",
      lineWidth: 2,
      lineStyle: LineStyle.Solid,
      axisLabelVisible: true,
      title: "Target SSL (1.0720)",
    });

    // Crosshair Subscriber
    chart.subscribeCrosshairMove((param) => {
      if (
        param.point === undefined ||
        !param.time ||
        param.point.x < 0 ||
        param.point.x > container.clientWidth ||
        param.point.y < 0 ||
        param.point.y > container.clientHeight
      ) {
        setActiveCrosshair(null);
      } else {
        const data = param.seriesData.get(candlestickSeries) as {
          open: number;
          high: number;
          low: number;
          close: number;
        };
        if (data) {
          const dateStr = new Date((param.time as number) * 1000).toLocaleTimeString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
          });
          setActiveCrosshair({
            time: dateStr,
            open: data.open,
            high: data.high,
            low: data.low,
            close: data.close,
          });
        }
      }
    });

    chart.timeScale().fitContent();

    // Resize observer
    const resizeObserver = new ResizeObserver((entries) => {
      if (entries.length > 0 && chartRef.current) {
        chartRef.current.applyOptions({ width: entries[0].contentRect.width });
      }
    });

    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
    };
  }, []);

  // Toggle Price Lines
  useEffect(() => {
    if (seriesRef.current) {
      if (bslLineRef.current) seriesRef.current.removePriceLine(bslLineRef.current);
      if (sslLineRef.current) seriesRef.current.removePriceLine(sslLineRef.current);

      if (showLiquidity) {
        bslLineRef.current = seriesRef.current.createPriceLine({
          price: 1.0848,
          color: "#ef4444",
          lineWidth: 2,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: "BSL Sweep (1.0848)",
        });
        sslLineRef.current = seriesRef.current.createPriceLine({
          price: 1.0720,
          color: "#3b82f6",
          lineWidth: 2,
          lineStyle: LineStyle.Solid,
          axisLabelVisible: true,
          title: "Target SSL (1.0720)",
        });
      }
    }
  }, [showLiquidity]);

  useEffect(() => {
    if (seriesRef.current) {
      if (ceLineRef.current) seriesRef.current.removePriceLine(ceLineRef.current);

      if (showFvgCe) {
        ceLineRef.current = seriesRef.current.createPriceLine({
          price: 1.0810,
          color: "#f59e0b",
          lineWidth: 2,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: "FVG 50% CE Entry (1.0810)",
        });
      }
    }
  }, [showFvgCe]);

  const fitChart = () => {
    chartRef.current?.timeScale().fitContent();
  };

  return (
    <div className="rounded-3xl border border-amber-500/30 bg-card/90 overflow-hidden shadow-xl space-y-3 p-4 sm:p-6">
      {/* Header with Title & Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/40 pb-3">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
            <BarChart3Icon className="size-4" />
          </span>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-foreground font-mono flex items-center gap-1.5">
              Biểu Đồ Nến Tương Tác SMC (Live Lightweight Charts)
            </h3>
            <span className="text-[10px] text-muted-foreground font-mono">
              Kịch Bản Thực Chiến: EUR/USD • H1 Order Flow Delivery
            </span>
          </div>
        </div>

        {/* Action Toggle Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button
            variant={showLiquidity ? "secondary" : "outline"}
            size="sm"
            onClick={() => setShowLiquidity(!showLiquidity)}
            className="h-7 text-[10px] font-mono gap-1 rounded-full"
          >
            <TargetIcon className="size-3 text-rose-500" />
            <span>{showLiquidity ? "Ẩn BSL/SSL" : "Hiện BSL/SSL"}</span>
          </Button>

          <Button
            variant={showFvgCe ? "secondary" : "outline"}
            size="sm"
            onClick={() => setShowFvgCe(!showFvgCe)}
            className="h-7 text-[10px] font-mono gap-1 rounded-full"
          >
            <ZapIcon className="size-3 text-amber-500" />
            <span>{showFvgCe ? "Ẩn FVG CE" : "Hiện FVG CE"}</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={fitChart}
            className="h-7 text-[10px] font-mono gap-1 rounded-full"
            title="Căn chỉnh khung nhìn"
          >
            <RotateCcwIcon className="size-3" />
            <span>Reset Zoom</span>
          </Button>
        </div>
      </div>

      {/* Real-time OHLC Metric Bar */}
      <div className="flex items-center justify-between flex-wrap gap-2 px-2 py-1 rounded-xl bg-muted/40 text-[11px] font-mono text-muted-foreground border border-border/30">
        {activeCrosshair ? (
          <div className="flex items-center gap-3 flex-wrap text-foreground">
            <span>Thời gian: <strong className="text-amber-500">{activeCrosshair.time}</strong></span>
            <span>O: <strong>{activeCrosshair.open.toFixed(4)}</strong></span>
            <span>H: <strong>{activeCrosshair.high.toFixed(4)}</strong></span>
            <span>L: <strong>{activeCrosshair.low.toFixed(4)}</strong></span>
            <span>C: <strong className={activeCrosshair.close >= activeCrosshair.open ? "text-emerald-500" : "text-rose-500"}>{activeCrosshair.close.toFixed(4)}</strong></span>
          </div>
        ) : (
          <span className="text-[10px] text-muted-foreground">
            💡 Di chuyển chuột / chạm vào nến để xem chi tiết thông số OHLC và các điểm xoay chiều.
          </span>
        )}
      </div>

      {/* The Lightweight Charts Container */}
      <div ref={containerRef} className="w-full relative" />

      {/* SMC Step Legend Badges */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-border/30 text-[10px] font-mono">
        <div className="p-2 rounded-lg bg-card border border-border/40">
          <span className="text-muted-foreground block">1. Accumulation:</span>
          <strong className="text-foreground">Asian Range 1.0805 - 1.0825</strong>
        </div>
        <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30">
          <span className="text-rose-500 block">2. Manipulation:</span>
          <strong className="text-foreground">Sweep BSL 1.0848 ➔ CHoCH</strong>
        </div>
        <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30">
          <span className="text-amber-500 block">3. Retest POI:</span>
          <strong className="text-foreground">50% CE FVG 1.0810 Entry</strong>
        </div>
        <div className="p-2 rounded-lg bg-blue-500/10 border border-blue-500/30">
          <span className="text-blue-500 block">4. Distribution:</span>
          <strong className="text-foreground">Hit SSL Target 1.0720</strong>
        </div>
      </div>
    </div>
  );
});

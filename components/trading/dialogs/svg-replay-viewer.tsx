"use client";

import * as React from "react";
import {
  Maximize2,
  Minimize2,
  RefreshCw,
  Copy,
  Check,
  Download,
  AlertTriangle,
  BarChart3,
} from "lucide-react";
import {
  CandlestickChart as PanelCandlestickChart,
  type CandlestickChartDatum,
} from "@/components/panelui/candlestick-chart";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Spinner } from "@/components/panelui/spinner";
import { useI18n } from "@/lib/i18n";
import type { OhlcBar, PositionChartLevels } from "@/lib/telegram/chart-image";
import { cn } from "@/lib/utils";

export interface SvgReplayViewerProps {
  svgContent: string | null;
  bars?: OhlcBar[] | null;
  levels?: PositionChartLevels | null;
  shadowTargetPrice?: number | null;
  shadowTargetLabel?: string;
  decimals?: number;
  loading: boolean;
  error?: string | null;
  onReload?: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  ticket?: number;
  symbol?: string;
  barSource?: string;
  onDownloadPng?: () => Promise<void> | void;
  title?: string;
  className?: string;
}

function getPriceDecimals(symbol?: string, samplePrice?: number, explicit?: number): number {
  if (typeof explicit === "number" && Number.isFinite(explicit)) return explicit;
  const s = (symbol ?? "").toUpperCase();
  if (s.includes("JPY")) return 3;
  if (s.includes("XAU") || s.includes("GOLD") || s.includes("BTC") || s.includes("ETH")) return 2;
  if (typeof samplePrice === "number" && Math.abs(samplePrice) >= 100) return 2;
  return 5;
}

function formatBarTimestamp(ts: number): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  const mo = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${day}/${mo} ${hh}:${mm}`;
}

function findNearestBarIndex(bars: readonly OhlcBar[], isoTime?: string): number {
  if (!isoTime || bars.length === 0) return -1;
  const target = new Date(isoTime).getTime();
  if (!Number.isFinite(target)) return -1;
  let bestIdx = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < bars.length; i++) {
    const diff = Math.abs(bars[i]!.timestamp - target);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function isExitLabelOverlapping(
  levels?: PositionChartLevels | null,
  bars?: OhlcBar[] | null,
): boolean {
  if (!levels || !levels.currentPrice || levels.currentPrice <= 0 || !bars || bars.length === 0) {
    return false;
  }
  let lo = Infinity;
  let hi = -Infinity;
  for (const b of bars) {
    if (b.low < lo) lo = b.low;
    if (b.high > hi) hi = b.high;
  }
  for (const p of [levels.openPrice, levels.sl, levels.tp]) {
    if (p > 0) {
      lo = Math.min(lo, p);
      hi = Math.max(hi, p);
    }
  }
  const priceSpan = Math.max(0, hi - lo);
  if (priceSpan <= 0) return false;
  const threshold = priceSpan * 0.055;
  return [levels.openPrice, levels.sl, levels.tp].some(
    (p) => p > 0 && Math.abs(p - levels.currentPrice!) < threshold,
  );
}

export function SvgReplayViewer({
  svgContent,
  bars,
  levels,
  shadowTargetPrice,
  shadowTargetLabel = "SHADOW",
  decimals: explicitDecimals,
  loading,
  error,
  onReload,
  isFullscreen = false,
  onToggleFullscreen,
  ticket,
  symbol,
  barSource,
  onDownloadPng,
  title,
  className,
}: SvgReplayViewerProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const resolvedTitle = title ?? (isVi ? "Biểu đồ nến M30" : "M30 Candlestick Review");
  const [copied, setCopied] = React.useState(false);
  const [downloading, setDownloading] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(-1);
  const viewportRef = React.useRef<HTMLDivElement>(null);
  const [viewportHeight, setViewportHeight] = React.useState(360);
  const [viewportWidth, setViewportWidth] = React.useState(640);

  React.useEffect(() => {
    const node = viewportRef.current;
    if (!node) return;
    const update = () => {
      const cs = getComputedStyle(node);
      const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
      // Measure the header slot specifically (Header renders after plotRef in DOM, so :first-child was plotRef).
      const headerEl = node.querySelector<HTMLElement>('[data-replay-header="true"]');
      const headerH = headerEl ? headerEl.offsetHeight : 64;
      const h = Math.max(150, Math.floor(node.clientHeight - padY - headerH));
      const w = Math.max(280, Math.floor(node.clientWidth));
      setViewportHeight((prev) => (Math.abs(prev - h) < 2 ? prev : h));
      setViewportWidth((prev) => (Math.abs(prev - w) < 24 ? prev : w));
    };
    update();
    const rafId = requestAnimationFrame(update);
    const ro = new ResizeObserver(update);
    ro.observe(node);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [isFullscreen, bars?.length]);

  const xAxisTicks = Math.max(4, Math.min(6, Math.floor(viewportWidth / 120)));

  const hasBars = Boolean(bars && bars.length > 0);
  const samplePrice = bars?.[0]?.close ?? levels?.openPrice;
  const decimals = React.useMemo(
    () => getPriceDecimals(symbol, samplePrice, explicitDecimals),
    [symbol, samplePrice, explicitDecimals],
  );

  const chartData = React.useMemo<CandlestickChartDatum[]>(() => {
    if (!bars || bars.length === 0) return [];
    return bars.map((b) => ({
      t: formatBarTimestamp(b.timestamp),
      timestamp: b.timestamp,
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
    }));
  }, [bars]);

  const exitLabelOverlap = React.useMemo(
    () => isExitLabelOverlapping(levels, bars),
    [levels, bars],
  );

  const entryBarIdx = React.useMemo(
    () => (bars ? findNearestBarIndex(bars, levels?.openTime) : -1),
    [bars, levels?.openTime],
  );
  const exitBarIdx = React.useMemo(
    () => (bars && levels?.isClosed ? findNearestBarIndex(bars, levels?.closeTime) : -1),
    [bars, levels?.isClosed, levels?.closeTime],
  );
  const markersClose =
    entryBarIdx >= 0 && exitBarIdx >= 0 && Math.abs(exitBarIdx - entryBarIdx) <= 4;

  const handleActiveIndexChange = React.useCallback((idx: number) => {
    setActiveIndex(idx);
  }, []);

  const formatPrice = React.useCallback((v: number) => v.toFixed(decimals), [decimals]);
  const formatX = React.useCallback((d: CandlestickChartDatum) => String(d.t ?? ""), []);

  const lastBar = chartData.length > 0 ? chartData[chartData.length - 1] : null;
  const activeBar =
    activeIndex >= 0 && activeIndex < chartData.length ? chartData[activeIndex]! : lastBar;
  const activeOpen = typeof activeBar?.open === "number" ? activeBar.open : null;
  const activeHigh = typeof activeBar?.high === "number" ? activeBar.high : null;
  const activeLow = typeof activeBar?.low === "number" ? activeBar.low : null;
  const activeClose = typeof activeBar?.close === "number" ? activeBar.close : null;
  const activeChange = activeClose !== null && activeOpen !== null ? activeClose - activeOpen : 0;
  const activePct = activeOpen !== null && activeOpen !== 0 ? (activeChange / activeOpen) * 100 : 0;

  const handleCopySvg = async () => {
    if (!svgContent) return;
    try {
      await navigator.clipboard.writeText(svgContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback if clipboard fails
    }
  };

  const defaultDownloadPng = async () => {
    if (!ticket) return;
    setDownloading(true);
    try {
      if (onDownloadPng) {
        await onDownloadPng();
      } else {
        const res = await fetch(`/api/mt5/trade-chart?ticket=${ticket}&format=png&language=${locale}`);
        if (!res.ok) throw new Error("Failed to download PNG chart");
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${symbol ?? "trade"}-ticket-${ticket}-m30.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch (err: unknown) {
      console.error(err);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      data-slot="svg-replay-viewer"
      className={cn(
        "relative rounded-2xl overflow-hidden h-full flex flex-col border border-foreground/[0.12] dark:border-white/[0.14] bg-foreground/[0.015] dark:bg-black shadow-none",
        className,
      )}
    >
      {/* Viewer Action Toolbar */}
      <div className="flex flex-nowrap items-center justify-between gap-2 px-3 sm:px-4 py-2 border-b border-foreground/[0.08] dark:border-white/[0.09] bg-transparent shrink-0 min-w-0">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <BarChart3 className="size-4 text-muted-foreground shrink-0" />
          <span className="text-xs font-semibold text-foreground truncate">
            <span className="sm:hidden">{isVi ? "Nến M30" : "M30 Review"}</span>
            <span className="hidden sm:inline">{resolvedTitle}</span>
          </span>
          <span className="hidden sm:inline text-micro px-2 py-0.5 rounded-full bg-foreground/[0.05] dark:bg-white/[0.06] text-muted-foreground font-mono shrink-0">
            M30
          </span>
          {barSource && (
            <span className="inline-flex items-center gap-1.5 text-micro px-2 py-0.5 rounded-full font-mono bg-foreground/[0.05] dark:bg-white/[0.06] text-muted-foreground shrink-0">
              <span
                className={cn(
                  "size-1.5 rounded-full shrink-0",
                  barSource === "mt5_native_history" ? "bg-bull" : "bg-foreground/45",
                )}
              />
              {barSource === "mt5_native_history" ? "MT5 Direct" : barSource}
            </span>
          )}
        </div>

        <ButtonGroup aria-label={isVi ? "Thao tác biểu đồ" : "Chart actions"} className="shrink-0">
          {onToggleFullscreen && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={onToggleFullscreen}
              className="gap-1 px-2 text-micro font-sans"
              title={
                isFullscreen
                  ? (isVi ? "Thu gọn" : "Exit fullscreen")
                  : (isVi ? "Phóng to biểu đồ" : "Expand chart")
              }
            >
              {isFullscreen ? (
                <Minimize2 className="size-3.5" />
              ) : (
                <Maximize2 className="size-3.5" />
              )}
              <span className="hidden sm:inline">
                {isFullscreen
                  ? (isVi ? "Thu gọn" : "Collapse")
                  : (isVi ? "Phóng to" : "Expand")}
              </span>
            </Button>
          )}
          {onReload && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={onReload}
              disabled={loading}
              className="gap-1 px-2 text-micro font-sans"
              title={isVi ? "Tải lại biểu đồ" : "Reload chart"}
            >
              {loading ? (
                <Spinner variant="dither" size="sm" aria-hidden="true" role={undefined} />
              ) : (
                <RefreshCw className="size-3.5" />
              )}
            </Button>
          )}
          {svgContent && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={handleCopySvg}
              className="gap-1 px-2 text-micro font-mono"
              title={isVi ? "Sao chép mã SVG" : "Copy SVG markup"}
            >
              {copied ? (
                <Check className="size-3.5" />
              ) : (
                <Copy className="size-3.5" />
              )}
              <span className="hidden sm:inline">
                {copied ? (isVi ? "Đã chép" : "Copied") : "SVG"}
              </span>
            </Button>
          )}
          {(ticket || onDownloadPng) && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={defaultDownloadPng}
              disabled={downloading}
              className="gap-1 px-2 text-micro font-mono text-primary hover:not-disabled:text-primary"
              title={isVi ? "Tải ảnh PNG" : "Download PNG"}
            >
              <Download className="size-3.5" />
              <span className="hidden sm:inline">{downloading ? "..." : "PNG"}</span>
            </Button>
          )}
        </ButtonGroup>
      </div>

      {/* Viewer Canvas Area */}
      <div
        ref={viewportRef}
        className="flex-1 min-h-0 relative flex flex-col bg-background/80 p-2 sm:p-3 overflow-hidden"
      >
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 text-muted-foreground p-8">
            <Spinner variant="dither" size="lg" className="text-primary" />
            <span className="text-xs font-sans">
              {isVi ? "Đang dựng biểu đồ nến M30..." : "Rendering M30 candlestick chart..."}
            </span>
          </div>
        ) : error ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center max-w-sm mx-auto p-6">
            <AlertTriangle className="size-8" />
            <p className="text-xs text-muted-foreground font-sans">{error}</p>
            {onReload && (
              <Button type="button" variant="outline" size="xs" onClick={onReload} className="font-sans">
                {isVi ? "Thử lại" : "Retry"}
              </Button>
            )}
          </div>
        ) : hasBars ? (
          <div className="w-full flex-1 min-h-0 flex flex-col">
            <PanelCandlestickChart
              data={chartData}
              xDataKey="t"
              height={viewportHeight}
              fitOverlays
              onActiveIndexChange={handleActiveIndexChange}
              label={`${symbol ?? "Trade"} M30 candlestick chart`}
              className="h-full flex-1 min-h-0 grid-rows-[auto_minmax(0,1fr)] [&>[data-slot=candlestick-chart-plot]]:h-full!"
            >
              <PanelCandlestickChart.Header
                data-replay-header="true"
                className="pb-1.5"
                title={activeBar ? String(activeBar.t ?? "") : undefined}
                value={
                  activeClose !== null ? (
                    <span className="inline-flex items-baseline gap-2 font-mono text-sm sm:text-base font-bold tabular-nums">
                      <span className="tabular-nums">{activeClose.toFixed(decimals)}</span>
                      <span
                        className={cn(
                          "text-micro font-medium",
                          activeChange >= 0 ? "text-bull" : "text-bear",
                        )}
                      >
                        {activeChange >= 0 ? "+" : ""}
                        {activePct.toFixed(2)}%
                      </span>
                    </span>
                  ) : undefined
                }
                caption={
                  activeOpen !== null && activeHigh !== null && activeLow !== null && activeClose !== null ? (
                    <span className="inline-flex flex-wrap items-baseline gap-x-2 font-mono text-micro tabular-nums">
                      <span>O {activeOpen.toFixed(decimals)}</span>
                      <span>H {activeHigh.toFixed(decimals)}</span>
                      <span>L {activeLow.toFixed(decimals)}</span>
                      <span>C {activeClose.toFixed(decimals)}</span>
                    </span>
                  ) : undefined
                }
                legend
                risingLabel={isVi ? "Tăng" : "Up"}
                fallingLabel={isVi ? "Giảm" : "Down"}
              />

              <PanelCandlestickChart.Grid rows={4} opacity={0.5} />
              <PanelCandlestickChart.Candles />

              {levels && levels.openPrice > 0 ? (
                <PanelCandlestickChart.ReferenceLine
                  y={levels.openPrice}
                  color="info"
                  dashArray="4 3"
                  label={`ENTRY ${levels.openPrice.toFixed(decimals)}`}
                />
              ) : null}

              {levels && levels.sl > 0 && !(shadowTargetPrice && Math.abs(levels.sl - shadowTargetPrice) < 1e-4) ? (
                <PanelCandlestickChart.ReferenceLine
                  y={levels.sl}
                  color="destructive"
                  dashArray="4 3"
                  label={`SL ${levels.sl.toFixed(decimals)}`}
                />
              ) : null}

              {levels && levels.tp > 0 && !(shadowTargetPrice && Math.abs(levels.tp - shadowTargetPrice) < 1e-4) ? (
                <PanelCandlestickChart.ReferenceLine
                  y={levels.tp}
                  color="success"
                  dashArray="4 3"
                  label={`TP ${levels.tp.toFixed(decimals)}`}
                />
              ) : null}

              {levels && levels.currentPrice && levels.currentPrice > 0 ? (
                <PanelCandlestickChart.ReferenceLine
                  y={levels.currentPrice}
                  color="warning"
                  dashArray="2 2"
                  label={
                    exitLabelOverlap
                      ? undefined
                      : `${levels.isClosed ? "EXIT" : "NOW"} ${levels.currentPrice.toFixed(decimals)}`
                  }
                />
              ) : null}

              {shadowTargetPrice && shadowTargetPrice > 0 ? (
                <PanelCandlestickChart.ReferenceLine
                  y={shadowTargetPrice}
                  color="primary"
                  dashArray="6 3"
                  label={`${shadowTargetLabel} ${shadowTargetPrice.toFixed(decimals)}`}
                />
              ) : null}

              {entryBarIdx >= 0 ? (
                <PanelCandlestickChart.Marker
                  index={entryBarIdx}
                  color="info"
                  label={
                    markersClose && exitBarIdx !== entryBarIdx
                      ? `${levels?.type ?? "ENTRY"} → EXIT`
                      : (levels?.type ?? "ENTRY")
                  }
                />
              ) : null}

              {exitBarIdx >= 0 && exitBarIdx !== entryBarIdx ? (
                <PanelCandlestickChart.Marker
                  index={exitBarIdx}
                  color="warning"
                  label={markersClose ? undefined : "EXIT"}
                />
              ) : null}

              <PanelCandlestickChart.XAxis ticks={xAxisTicks} />
              <PanelCandlestickChart.YAxis ticks={4} format={formatPrice} />
              <PanelCandlestickChart.Tooltip
                formatValue={formatPrice}
                formatX={formatX}
                showChange
              />
            </PanelCandlestickChart>
          </div>
        ) : svgContent ? (
          <div
            className="w-full h-full flex items-center justify-center [&>svg]:w-full [&>svg]:h-full [&>svg]:max-h-full [&>svg]:object-contain [&>svg]:rounded-lg"
            dangerouslySetInnerHTML={{ __html: svgContent }}
          />
        ) : (
          <span className="text-xs font-mono text-muted-foreground">
            {isVi ? "Không có dữ liệu biểu đồ" : "No chart data available"}
          </span>
        )}
      </div>
    </div>
  );
}

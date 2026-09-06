"use client";

import { memo, useMemo, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { LineStyle } from "lightweight-charts";
import { Maximize2Icon, Minimize2Icon, SlidersHorizontalIcon } from "lucide-react";

import type { DeskForecastResponse } from "@/lib/desk/forecast";
import type { CandleDatum } from "@/lib/forex/candle";
import type { AutoRegressionResult } from "@/lib/forex/indicators";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/reui/dropdown-menu";
import type {
  TradingCandle,
  TradingLine,
  TradingLevel,
  TradingBox,
} from "./trading-chart";

const TradingChart = dynamic(
  () => import("@/components/charts/trading-chart").then((m) => m.TradingChart),
  { ssr: false }
);

export type ForecastChartProps = {
  id: string;
  data: CandleDatum[];
  result: AutoRegressionResult;
  hybrid?: DeskForecastResponse["hybrid"];
  className?: string;
  height?: number;
  upColor?: string;
  downColor?: string;
  maxDisplayBars?: number;
};

export type ForecastPreset = "full" | "confluence" | "quant" | "smc" | "minimal" | "custom";

export type VisibleForecastLayers = {
  fit: boolean;
  forecast: boolean;
  confidence: boolean;
  kalman: boolean;
  monteCarlo: boolean;
  smcBoxes: boolean;
  smcTargets: boolean;
};

/**
 * Preset Configurations:
 * - Full: True Full (ALL 7 tools & layers enabled).
 * - Confluence: Smart Confluence (Forecast wave + Monte Carlo Median + Kalman + SMC zones).
 * - Quant & Probability: Full mathematical quant layers (Fit + Wave + UCL/LCL + Kalman + Monte Carlo).
 * - SMC Order Flow: Clean price candles + Forecast Wave + SMC Fair Value Gaps & Liquidity.
 * - Minimal: Pure candles + Forecast Wave + Target Price level.
 */
const PRESET_MAP: Record<Exclude<ForecastPreset, "custom">, VisibleForecastLayers> = {
  full: {
    fit: true,
    forecast: true,
    confidence: true,
    kalman: true,
    monteCarlo: true,
    smcBoxes: true,
    smcTargets: true,
  },
  confluence: {
    fit: false,
    forecast: true,
    confidence: false,
    kalman: true,
    monteCarlo: true,
    smcBoxes: true,
    smcTargets: true,
  },
  quant: {
    fit: true,
    forecast: true,
    confidence: true,
    kalman: true,
    monteCarlo: true,
    smcBoxes: false,
    smcTargets: true,
  },
  smc: {
    fit: false,
    forecast: true,
    confidence: false,
    kalman: false,
    monteCarlo: false,
    smcBoxes: true,
    smcTargets: true,
  },
  minimal: {
    fit: false,
    forecast: true,
    confidence: false,
    kalman: false,
    monteCarlo: false,
    smcBoxes: false,
    smcTargets: true,
  },
};

// Harmonized Professional Color Palette (Soft, non-glaring tones)
const FORECAST_COLOR = "#c084fc"; // Purple-400 — Main forecast wave (Solid 3px)
const KALMAN_COLOR = "#38bdf8"; // Sky-400 — Smooth Kalman trend (Solid 1.5px)
const FIT_COLOR = "#64748b"; // Slate-500 — Subtle linear regression fit (Dashed 1px)
const UCL_COLOR = "#a855f7"; // Soft Purple-500 — Upper confidence bound (Dashed 1px)
const LCL_COLOR = "#a855f7"; // Soft Purple-500 — Lower confidence bound (Dashed 1px)
const MC_MEDIAN_COLOR = "#f472b6"; // Pink-400 — Monte Carlo Q50 Median path (Dashed 2px)
const MC_BOUNDS_COLOR = "#f472b6"; // Pink-400 — Monte Carlo Q10/Q90 bounds (Dotted 1px)

function formatTick(v: number) {
  if (Math.abs(v) >= 1000) return v.toFixed(0);
  if (Math.abs(v) >= 100) return v.toFixed(2);
  return v.toFixed(4);
}

/**
 * Interactive TradingView forecast chart with Layer & Preset controls and Portal Fullscreen Modal:
 * - Presets: Full (True All), Confluence, Quant & Probabilistic, SMC Order Flow, Minimal.
 * - Portal-based React Fullscreen mode (Zero black-screen bugs, supports ESC, dynamic height recalculation).
 */
export const ForecastChart = memo(function ForecastChart({
  id,
  data,
  result,
  hybrid,
  className,
  height = 540,
  maxDisplayBars = 120,
}: ForecastChartProps) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";

  const [preset, setPreset] = useState<ForecastPreset>("full");
  const [layers, setLayers] = useState<VisibleForecastLayers>(PRESET_MAP.full);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fsHeight, setFsHeight] = useState(650);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handlePresetChange = (p: ForecastPreset) => {
    setPreset(p);
    if (p !== "custom") {
      setLayers(PRESET_MAP[p]);
    }
  };

  const handleToggleLayer = (key: keyof VisibleForecastLayers) => {
    const next = { ...layers, [key]: !layers[key] };
    setLayers(next);

    let matchedPreset: ForecastPreset = "custom";
    for (const [pKey, pVal] of Object.entries(PRESET_MAP)) {
      if (
        Object.keys(pVal).every(
          (k) =>
            pVal[k as keyof VisibleForecastLayers] ===
            next[k as keyof VisibleForecastLayers],
        )
      ) {
        matchedPreset = pKey as ForecastPreset;
        break;
      }
    }
    setPreset(matchedPreset);
  };

  // Dynamic height recalculation & ESC key handling for Fullscreen Portal
  useEffect(() => {
    if (!isFullscreen) return;

    const updateFsHeight = () => {
      setFsHeight(Math.max(400, window.innerHeight - 110));
    };

    updateFsHeight();
    window.addEventListener("resize", updateFsHeight);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    // Lock body scroll when in fullscreen overlay
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("resize", updateFsHeight);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isFullscreen]);

  // Convert CandleDatum to TradingCandle
  const candles: TradingCandle[] = useMemo(() => {
    return data
      .filter((d) => d && typeof d.open === "number" && Number.isFinite(d.open))
      .map((d) => {
        const timeSec =
          d.time ??
          (d.timestamp
            ? d.timestamp > 1e12
              ? Math.floor(d.timestamp / 1000)
              : Math.floor(d.timestamp)
            : 0);
        return {
          time: timeSec,
          open: d.open,
          high: d.high,
          low: d.low,
          close: d.close,
        };
      })
      .filter((c) => c.time > 0);
  }, [data]);

  // Infer timeframe step in seconds
  const intervalSec = useMemo(() => {
    if (candles.length < 2) return 3600;
    const diff = candles[candles.length - 1]!.time - candles[candles.length - 2]!.time;
    return diff > 0 ? diff : 3600;
  }, [candles]);

  // Decimal precision based on price magnitude
  const decimals = useMemo(() => {
    const sample = candles[candles.length - 1]?.close ?? 0;
    const a = Math.abs(sample);
    if (a >= 1000) return 2;
    if (a >= 100) return 2;
    if (a >= 1) return 4;
    return 5;
  }, [candles]);

  // Construct lines and boxes for TradingView chart based on active toggles
  const { lines, levels, boxes } = useMemo(() => {
    if (!data.length || !candles.length) return { lines: [], levels: [], boxes: [] };

    const lastCandle = candles[candles.length - 1]!;
    const lastTime = lastCandle.time;

    // 1. Fit line (linear regression over fit window)
    const fitData: Array<{ time: number; value: number }> = [];
    if (layers.fit) {
      for (const p of result.fit) {
        const bar = data[p.index];
        if (bar) {
          const timeSec =
            bar.time ??
            (bar.timestamp
              ? bar.timestamp > 1e12
                ? Math.floor(bar.timestamp / 1000)
                : Math.floor(bar.timestamp)
              : 0);
          if (timeSec > 0) {
            fitData.push({
              time: timeSec,
              value: p.value,
            });
          }
        }
      }
    }

    const lastFitPt =
      fitData.length > 0
        ? fitData[fitData.length - 1]!
        : { time: lastTime, value: lastCandle.close };

    const linesList: TradingLine[] = [];

    // 1. Linear Fit Line (Subtle slate dashed)
    if (layers.fit && fitData.length) {
      linesList.push({
        key: "fit",
        color: FIT_COLOR,
        data: fitData,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        autoscale: true,
      });
    }

    // 2. Forecast projection line (purple solid highlight)
    if (layers.forecast) {
      const forecastData: Array<{ time: number; value: number }> = [];
      if (lastFitPt) forecastData.push(lastFitPt);
      result.forecast.forEach((p, j) => {
        forecastData.push({
          time: lastTime + (j + 1) * intervalSec,
          value: p.value,
        });
      });
      linesList.push({
        key: "forecast",
        color: FORECAST_COLOR,
        data: forecastData,
        lineWidth: 3,
        lineStyle: LineStyle.Solid,
        lastValueVisible: true,
        autoscale: true,
      });
    }

    // 3. Confidence Bands (UCL/LCL soft purple dashed)
    if (layers.confidence) {
      const uclData: Array<{ time: number; value: number }> = [];
      const lclData: Array<{ time: number; value: number }> = [];
      if (lastFitPt) {
        uclData.push(lastFitPt);
        lclData.push(lastFitPt);
      }
      result.ucl.forEach((p, j) => {
        uclData.push({
          time: lastTime + (j + 1) * intervalSec,
          value: p.value,
        });
      });
      result.lcl.forEach((p, j) => {
        lclData.push({
          time: lastTime + (j + 1) * intervalSec,
          value: p.value,
        });
      });

      linesList.push({
        key: "ucl",
        color: UCL_COLOR,
        data: uclData,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        autoscale: true,
      });
      linesList.push({
        key: "lcl",
        color: LCL_COLOR,
        data: lclData,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        autoscale: true,
      });
    }

    // 4. Optional Kalman Filter Trend Overlay
    if (layers.kalman && hybrid?.kalmanPoints && hybrid.kalmanPoints.length) {
      const kalmanData: Array<{ time: number; value: number }> = [];
      for (const p of hybrid.kalmanPoints) {
        const bar = data[p.index];
        if (bar) {
          const timeSec =
            bar.time ??
            (bar.timestamp
              ? bar.timestamp > 1e12
                ? Math.floor(bar.timestamp / 1000)
                : Math.floor(bar.timestamp)
              : 0);
          if (timeSec > 0) {
            kalmanData.push({ time: timeSec, value: p.value });
          }
        }
      }
      if (kalmanData.length) {
        linesList.push({
          key: "kalman",
          color: KALMAN_COLOR,
          data: kalmanData,
          lineWidth: 1.5,
          lineStyle: LineStyle.Solid,
          autoscale: true,
        });
      }
    }

    // 5. Monte Carlo Quantile lines (Q90 Upper, Q50 Median, Q10 Lower)
    if (
      layers.monteCarlo &&
      hybrid?.monteCarlo?.points &&
      hybrid.monteCarlo.points.length > 0
    ) {
      const mcQ90Data: Array<{ time: number; value: number }> = [];
      const mcQ50Data: Array<{ time: number; value: number }> = [];
      const mcQ10Data: Array<{ time: number; value: number }> = [];

      if (lastFitPt) {
        mcQ90Data.push(lastFitPt);
        mcQ50Data.push(lastFitPt);
        mcQ10Data.push(lastFitPt);
      }

      hybrid.monteCarlo.points.forEach((p, j) => {
        const time = lastTime + (j + 1) * intervalSec;
        mcQ90Data.push({ time, value: p.q90 });
        mcQ50Data.push({ time, value: p.q50 });
        mcQ10Data.push({ time, value: p.q10 });
      });

      linesList.push({
        key: "mcQ90",
        color: MC_BOUNDS_COLOR,
        data: mcQ90Data,
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        autoscale: true,
      });
      linesList.push({
        key: "mcQ50",
        color: MC_MEDIAN_COLOR,
        data: mcQ50Data,
        lineWidth: 2,
        lineStyle: LineStyle.Dashed,
        lastValueVisible: true,
        autoscale: true,
      });
      linesList.push({
        key: "mcQ10",
        color: MC_BOUNDS_COLOR,
        data: mcQ10Data,
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        autoscale: true,
      });
    }

    // SMC Target Level Line
    const lastFc = result.forecast.length
      ? result.forecast[result.forecast.length - 1]
      : null;

    const levelList: TradingLevel[] =
      layers.smcTargets && lastFc
        ? [
            {
              price: lastFc.value,
              title: `Target: ${formatTick(lastFc.value)}`,
              color: FORECAST_COLOR,
              dashed: true,
            },
          ]
        : [];

    // SMC Fair Value Gap & Liquidity Rectangular Boxes
    const boxList: TradingBox[] = layers.smcBoxes
      ? (hybrid?.smcBoxes || []).map((b) => ({
          id: b.id,
          top: b.top,
          bottom: b.bottom,
          startBarIndex: b.startBarIndex,
          endBarIndex: b.endBarIndex,
          startTime: b.startTime,
          endTime: b.endTime,
          color: b.color,
          borderColor: b.borderColor,
          label: b.label,
        }))
      : [];

    return { lines: linesList, levels: levelList, boxes: boxList };
  }, [data, candles, result, hybrid, intervalSec, layers]);

  const lastCandle = candles.length ? candles[candles.length - 1] : null;
  const lastForecast = result.forecast.length
    ? result.forecast[result.forecast.length - 1]
    : null;
  const lastUcl = result.ucl.length ? result.ucl[result.ucl.length - 1] : null;
  const lastLcl = result.lcl.length ? result.lcl[result.lcl.length - 1] : null;

  const activeToolCount = Object.values(layers).filter(Boolean).length;

  // Filter Monte Carlo hit probabilities with non-zero values for neat inline display
  const activeMcHits = useMemo(() => {
    if (!hybrid?.monteCarlo?.targetHitProbabilities) return [];
    return hybrid.monteCarlo.targetHitProbabilities
      .filter((h) => h.hitProbability > 0)
      .slice(0, 3);
  }, [hybrid]);

  const effectiveHeight = isFullscreen ? fsHeight : height;

  const chartContent = (
    <div
      className={cn(
        "w-full space-y-2 transition-all bg-background text-foreground",
        isFullscreen
          ? "fixed inset-0 z-[9999] flex flex-col h-screen w-screen p-3 space-y-2 overflow-hidden shadow-2xl"
          : className,
      )}
      style={{
        backgroundColor: "var(--background, #09090b)",
        color: "var(--foreground, #f4f4f5)",
      }}
      data-tool-ui-id={id}
      data-slot="forecast-chart"
    >
      {/* Preset & Grouped Layer Toolbar */}
      <div className="glass-chip flex flex-wrap items-center justify-between gap-2 rounded-xl p-2 text-xs">
        {/* Presets Selection Chips */}
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[11px] font-semibold text-muted-foreground mr-1">Preset:</span>
          <button
            type="button"
            onClick={() => handlePresetChange("full")}
            className={cn(
              "rounded-md px-2.5 py-1 text-[11px] font-medium transition-all touch-manipulation",
              preset === "full"
                ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
            )}
          >
            {isVi ? "Full (Tất cả)" : "Full (All)"}
          </button>
          <button
            type="button"
            onClick={() => handlePresetChange("confluence")}
            className={cn(
              "rounded-md px-2.5 py-1 text-[11px] font-medium transition-all touch-manipulation",
              preset === "confluence"
                ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
            )}
          >
            {isVi ? "Hợp lưu (Gọn)" : "Confluence"}
          </button>
          <button
            type="button"
            onClick={() => handlePresetChange("quant")}
            className={cn(
              "rounded-md px-2.5 py-1 text-[11px] font-medium transition-all touch-manipulation",
              preset === "quant"
                ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
            )}
          >
            {isVi ? "Quant & Xác suất" : "Quant & Probability"}
          </button>
          <button
            type="button"
            onClick={() => handlePresetChange("smc")}
            className={cn(
              "rounded-md px-2.5 py-1 text-[11px] font-medium transition-all touch-manipulation",
              preset === "smc"
                ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
            )}
          >
            SMC Order Flow
          </button>
          <button
            type="button"
            onClick={() => handlePresetChange("minimal")}
            className={cn(
              "rounded-md px-2.5 py-1 text-[11px] font-medium transition-all touch-manipulation",
              preset === "minimal"
                ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
            )}
          >
            {isVi ? "Tối giản" : "Minimal"}
          </button>
        </div>

        {/* Action Controls: Tools Dropdown + Fullscreen Toggle */}
        <div className="flex items-center gap-1.5">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs gap-1.5 border-border/60 bg-background/60 hover:bg-accent"
                >
                  <SlidersHorizontalIcon className="size-3.5" />
                  <span>{isVi ? `Công cụ (${activeToolCount}/7)` : `Tools (${activeToolCount}/7)`}</span>
                </Button>
              }
            />
            <DropdownMenuContent align="end" className="w-60 p-2 space-y-1.5">
              <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {isVi ? "Mô hình & Trend" : "Model & Trend"}
              </div>
              <DropdownMenuCheckboxItem
                checked={layers.fit}
                onCheckedChange={() => handleToggleLayer("fit")}
              >
                {isVi ? "Hồi quy Tuyến tính (Fit)" : "Linear Regression Fit"}
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={layers.forecast}
                onCheckedChange={() => handleToggleLayer("forecast")}
              >
                {isVi ? "Dự báo Sóng hài (Wave)" : "Harmonic Forecast Wave"}
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={layers.confidence}
                onCheckedChange={() => handleToggleLayer("confidence")}
              >
                {isVi ? "Dải tin cậy UCL / LCL" : "UCL / LCL Confidence Bands"}
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={layers.kalman}
                onCheckedChange={() => handleToggleLayer("kalman")}
              >
                Adaptive Kalman Filter
              </DropdownMenuCheckboxItem>

              <DropdownMenuSeparator />

              <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-primary font-semibold">
                {isVi ? "Mô phỏng Xác suất" : "Probability Simulation"}
              </div>
              <DropdownMenuCheckboxItem
                checked={layers.monteCarlo}
                onCheckedChange={() => handleToggleLayer("monteCarlo")}
              >
                Monte Carlo (Q10/Q50/Q90)
              </DropdownMenuCheckboxItem>

              <DropdownMenuSeparator />

              <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-warn font-semibold">
                {isVi ? "Cấu trúc Thị trường SMC" : "SMC Market Structure"}
              </div>
              <DropdownMenuCheckboxItem
                checked={layers.smcBoxes}
                onCheckedChange={() => handleToggleLayer("smcBoxes")}
              >
                {isVi ? "Vùng FVG & Liquidity Boxes" : "FVG & Liquidity Boxes"}
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={layers.smcTargets}
                onCheckedChange={() => handleToggleLayer("smcTargets")}
              >
                {isVi ? "Mức Giá Mục Tiêu SMC" : "SMC Price Targets"}
              </DropdownMenuCheckboxItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Fullscreen Toggle Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="h-7 gap-1.5 px-2 text-xs border-border/60 bg-background/60 hover:bg-accent"
            title={isFullscreen ? (isVi ? "Thoát toàn màn hình (ESC)" : "Exit Fullscreen (ESC)") : (isVi ? "Toàn màn hình" : "Fullscreen")}
          >
            {isFullscreen ? (
              <Minimize2Icon className="size-3.5" />
            ) : (
              <Maximize2Icon className="size-3.5" />
            )}
            <span className="hidden sm:inline">
              {isFullscreen ? (isVi ? "Thu nhỏ" : "Exit") : (isVi ? "Toàn màn hình" : "Fullscreen")}
            </span>
          </Button>
        </div>
      </div>

      {/* TradingView interactive canvas */}
      <div className={cn("glass-surface overflow-hidden rounded-xl shadow-inner", isFullscreen && "flex-1")}>
        <TradingChart
          candles={candles}
          lines={lines}
          levels={levels}
          boxes={boxes}
          height={effectiveHeight}
          decimals={decimals}
          visibleBars={maxDisplayBars}
          extraRightBars={result.forecast.length + 5}
        />
      </div>

      {/* Legend & Summary Readout */}
      <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 text-[11px] text-muted-foreground/80">
        {hybrid ? (
          <span className="inline-flex items-center gap-1 font-semibold text-bull dark:text-bull">
            Confluence {hybrid.confluenceScore}% ({hybrid.confluenceBias.toUpperCase()})
          </span>
        ) : null}

        {layers.fit ? (
          <span className="inline-flex items-center gap-1.5 font-medium opacity-80">
            <span
              className="inline-block h-1 w-3 rounded-full"
              style={{ background: FIT_COLOR }}
            />
            R² {formatTick(result.r2)}
          </span>
        ) : null}

        {layers.kalman && hybrid?.kalmanPoints?.length ? (
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span
              className="inline-block h-1 w-3 rounded-full"
              style={{ background: KALMAN_COLOR }}
            />
            Kalman
          </span>
        ) : null}

        {layers.forecast ? (
          <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
            <span
              className="inline-block h-1 w-3 rounded-full"
              style={{ background: FORECAST_COLOR }}
            />
            {t.forecast.forecastZone}
          </span>
        ) : null}

        {layers.confidence ? (
          <>
            <span className="inline-flex items-center gap-1.5 font-medium opacity-80">
              <span
                className="inline-block h-1 w-3 rounded-full"
                style={{ background: UCL_COLOR }}
              />
              UCL
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium opacity-80">
              <span
                className="inline-block h-1 w-3 rounded-full"
                style={{ background: LCL_COLOR }}
              />
              LCL
            </span>
          </>
        ) : null}

        {layers.monteCarlo && hybrid?.monteCarlo ? (
          <span className="inline-flex items-center gap-1.5 font-medium text-primary">
            <span
              className="inline-block h-1.5 w-3 rounded-full"
              style={{ background: MC_MEDIAN_COLOR }}
            />
            Monte Carlo 1k
          </span>
        ) : null}

        {/* Inline Monte Carlo Active Hit Probabilities */}
        {layers.monteCarlo && activeMcHits.length > 0 ? (
          <div className="inline-flex flex-wrap items-center gap-1">
            {activeMcHits.map((h, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1 rounded bg-primary/10 px-1.5 py-0.2 text-[10px] font-mono text-foreground border border-primary/20"
              >
                <span>{h.label}:</span>
                <strong className="text-primary font-bold">
                  {Math.round(h.hitProbability * 100)}%
                </strong>
              </span>
            ))}
          </div>
        ) : null}

        {hybrid?.garch ? (
          <span className="font-mono tabular-nums opacity-80">
            GARCH: {hybrid.garch.regime.toUpperCase()} ({hybrid.garch.volatilityRatio.toFixed(2)}x)
          </span>
        ) : null}

        {hybrid?.dxyCorrelation !== null && hybrid?.dxyCorrelation !== undefined ? (
          <span className="font-mono tabular-nums opacity-80">
            DXY r: {hybrid.dxyCorrelation.toFixed(2)}
          </span>
        ) : null}

        {lastCandle ? (
          <span className="font-mono tabular-nums opacity-75">
            C {formatTick(lastCandle.close)}
          </span>
        ) : null}

        {lastForecast && lastUcl && lastLcl ? (
          <span className="font-mono tabular-nums opacity-75">
            → {formatTick(lastForecast.value)} ({formatTick(lastLcl.value)}–{formatTick(lastUcl.value)})
          </span>
        ) : null}
      </div>
    </div>
  );

  if (isFullscreen && mounted) {
    return createPortal(chartContent, document.body);
  }

  return chartContent;
});

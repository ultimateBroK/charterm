"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  TimelineMark,
  TradingBand,
  TradingBox,
  TradingCandle,
  TradingLevel,
  TradingLine,
  TradingMarker,
  TradingPolyline,
  TradingSegment,
} from "@/lib/charts/types";
import {
  buildPlaybookChartOverlays,
  type PlaybookChartLayer,
} from "@/components/desk/playbook/playbook-chart-overlays";
import { usePlaybookSignal } from "@/components/desk/playbook/use-playbook-signal";
import {
  mapReplayMarkersToTradingMarkers,
  filterPrimitivesForReplay,
  type UseBarReplayReturn,
} from "./use-bar-replay";

const CHART_PLAYBOOK_OVERLAY_KEY = "charterm:chart-playbook-overlay";
const CHART_PLAYBOOK_LAYER_KEY = "charterm:chart-playbook-overlay-layer";
const PLAYBOOK_LAYER_ORDER: PlaybookChartLayer[] = ["execution", "poi", "structure", "all"];

function isPlaybookChartLayer(v: unknown): v is PlaybookChartLayer {
  return v === "execution" || v === "poi" || v === "structure" || v === "all";
}

export type UseTerminalPlaybookPipelineParams = {
  symbol: string;
  accountBalance: number | undefined;
  candles: TradingCandle[];
  isVi: boolean;
  isDark: boolean;
  barReplay: UseBarReplayReturn;
  chartBoxes: TradingBox[];
  chartBands: TradingBand[];
  combinedLevels: TradingLevel[];
  combinedSegments: TradingSegment[];
  combinedMarkers: TradingMarker[];
  chartLines: TradingLine[];
  chartPolylines: TradingPolyline[];
  timelineMarks: TimelineMark[];
};

export function useTerminalPlaybookPipeline({
  symbol,
  accountBalance,
  candles,
  isVi,
  isDark,
  barReplay,
  chartBoxes,
  chartBands,
  combinedLevels,
  combinedSegments,
  combinedMarkers,
  chartLines,
  chartPolylines,
  timelineMarks,
}: UseTerminalPlaybookPipelineParams) {
  const [playbookOverlayEnabled, setPlaybookOverlayEnabled] = useState(false);
  const [playbookOverlayLayer, setPlaybookOverlayLayer] = useState<PlaybookChartLayer>("execution");

  useEffect(() => {
    try {
      const savedOverlay = window.localStorage.getItem(CHART_PLAYBOOK_OVERLAY_KEY);
      if (savedOverlay === "1" || savedOverlay === "true") {
        setPlaybookOverlayEnabled(true);
      }
      const savedLayer = window.localStorage.getItem(CHART_PLAYBOOK_LAYER_KEY);
      if (isPlaybookChartLayer(savedLayer)) {
        setPlaybookOverlayLayer(savedLayer);
      }
    } catch {
      /* ignore storage access errors */
    }
  }, []);

  const togglePlaybookOverlay = useCallback(() => {
    setPlaybookOverlayEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(CHART_PLAYBOOK_OVERLAY_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const cyclePlaybookOverlayLayer = useCallback(() => {
    setPlaybookOverlayLayer((prev) => {
      const idx = PLAYBOOK_LAYER_ORDER.indexOf(prev);
      const next = PLAYBOOK_LAYER_ORDER[(idx + 1) % PLAYBOOK_LAYER_ORDER.length] ?? "execution";
      try {
        window.localStorage.setItem(CHART_PLAYBOOK_LAYER_KEY, next);
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const playbookSignal = usePlaybookSignal({
    symbol,
    enabled: playbookOverlayEnabled,
    accountBalance,
  });
  const playbookOverlayReport = playbookSignal.report;
  const playbookOverlays = useMemo(() => {
    if (
      !playbookOverlayEnabled ||
      !playbookOverlayReport ||
      playbookOverlayReport.symbol.toUpperCase() !== symbol.toUpperCase() ||
      candles.length === 0
    ) {
      return null;
    }
    return buildPlaybookChartOverlays(
      playbookOverlayReport,
      candles,
      isVi,
      playbookOverlayLayer,
      { isDark },
    );
  }, [
    playbookOverlayEnabled,
    playbookOverlayReport,
    symbol,
    candles,
    isVi,
    playbookOverlayLayer,
    isDark,
  ]);
  const playbookHasLiveSignal = Boolean(
    playbookOverlayReport?.topVerdict?.executable ||
    (playbookOverlayReport?.trackedSignal && !playbookOverlayReport.trackedSignal.isTerminal),
  );
  const playbookStance = useMemo<"buy" | "sell" | "wait" | null>(() => {
    const tracked = playbookOverlayReport?.trackedSignal;
    if (tracked && tracked.isValid) {
      return tracked.stance === "buy" ? "buy" : "sell";
    }
    const stance = playbookOverlayReport?.topVerdict?.stance;
    if (!stance) return null;
    return stance === "buy" ? "buy" : stance === "sell" ? "sell" : "wait";
  }, [playbookOverlayReport]);
  const playbookStanceLabel =
    playbookStance === "buy"
      ? isVi
        ? "MUA"
        : "BUY"
      : playbookStance === "sell"
        ? isVi
          ? "BÁN"
          : "SELL"
        : playbookStance === "wait"
          ? isVi
            ? "CHỜ"
            : "WAIT"
          : null;
  const playbookLayerLabel =
    playbookOverlayLayer === "execution"
      ? isVi
        ? "Lệnh"
        : "Exec"
      : playbookOverlayLayer === "poi"
        ? "POI"
        : playbookOverlayLayer === "structure"
          ? isVi
            ? "Cấu trúc"
            : "Struct"
          : isVi
            ? "Tất cả"
            : "All";
  const playbookTooltip = `Playbook H1→M5${playbookOverlayReport?.topVerdict && playbookStanceLabel
    ? ` · ${playbookStanceLabel} ${playbookOverlayReport.topVerdict.totalScore}/9`
    : ""
    } · ${playbookLayerLabel}`;

  const effectiveChartOverlays = useMemo(() => {
    const baseBoxes = playbookOverlays ? [...chartBoxes, ...playbookOverlays.boxes] : chartBoxes;
    const baseBands = playbookOverlays ? [...chartBands, ...playbookOverlays.bands] : chartBands;
    const baseLevels = playbookOverlays ? [...combinedLevels, ...playbookOverlays.levels] : combinedLevels;
    const baseSegments = playbookOverlays ? [...combinedSegments, ...playbookOverlays.segments] : combinedSegments;
    const baseMarkers = playbookOverlays
      ? [...combinedMarkers, ...playbookOverlays.markers].sort((a, b) => a.time - b.time)
      : combinedMarkers;
    const mergedMarkers = barReplay.isReplayActive
      ? [...baseMarkers, ...mapReplayMarkersToTradingMarkers(barReplay.replayMarkers)]
      : baseMarkers;
    if (!barReplay.isReplayActive) {
      return {
        boxes: baseBoxes,
        lines: chartLines,
        segments: baseSegments,
        polylines: chartPolylines,
        bands: baseBands,
        markers: mergedMarkers,
        marks: timelineMarks,
        levels: baseLevels,
      };
    }
    return filterPrimitivesForReplay({
      cursorTime: barReplay.currentReplayCandle?.time,
      boxes: baseBoxes,
      lines: chartLines,
      segments: baseSegments,
      polylines: chartPolylines,
      bands: baseBands,
      markers: mergedMarkers,
      marks: timelineMarks,
      levels: baseLevels,
    });
  }, [
    barReplay.isReplayActive,
    barReplay.currentReplayCandle?.time,
    barReplay.replayMarkers,
    playbookOverlays,
    chartBoxes,
    chartLines,
    combinedSegments,
    chartPolylines,
    chartBands,
    combinedMarkers,
    timelineMarks,
    combinedLevels,
  ]);

  return {
    playbookOverlayEnabled,
    playbookOverlayLayer,
    togglePlaybookOverlay,
    cyclePlaybookOverlayLayer,
    playbookSignal,
    playbookOverlayReport,
    playbookHasLiveSignal,
    playbookStance,
    playbookStanceLabel,
    playbookLayerLabel,
    playbookTooltip,
    effectiveChartOverlays,
  };
}

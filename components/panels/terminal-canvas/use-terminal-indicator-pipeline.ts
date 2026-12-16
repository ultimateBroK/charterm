"use client";

import { useMemo } from "react";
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
  mapReplayMarkersToTradingMarkers,
  filterPrimitivesForReplay,
  type UseBarReplayReturn,
} from "./use-bar-replay";

export type UseTerminalIndicatorPipelineParams = {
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

export function useTerminalIndicatorPipeline({
  barReplay,
  chartBoxes,
  chartBands,
  combinedLevels,
  combinedSegments,
  combinedMarkers,
  chartLines,
  chartPolylines,
  timelineMarks,
}: UseTerminalIndicatorPipelineParams) {
  const effectiveChartOverlays = useMemo(() => {
    const mergedMarkers = barReplay.isReplayActive
      ? [...combinedMarkers, ...mapReplayMarkersToTradingMarkers(barReplay.replayMarkers)]
      : combinedMarkers;
    if (!barReplay.isReplayActive) {
      return {
        boxes: chartBoxes,
        lines: chartLines,
        segments: combinedSegments,
        polylines: chartPolylines,
        bands: chartBands,
        markers: mergedMarkers,
        marks: timelineMarks,
        levels: combinedLevels,
      };
    }
    return filterPrimitivesForReplay({
      cursorTime: barReplay.currentReplayCandle?.time,
      boxes: chartBoxes,
      lines: chartLines,
      segments: combinedSegments,
      polylines: chartPolylines,
      bands: chartBands,
      markers: mergedMarkers,
      marks: timelineMarks,
      levels: combinedLevels,
    });
  }, [
    barReplay.isReplayActive,
    barReplay.currentReplayCandle?.time,
    barReplay.replayMarkers,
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
    effectiveChartOverlays,
  };
}

"use client";

import { useMemo } from "react";
import type {
  TimelineMark,
  BandOverlay,
  BoxOverlay,
  Candle,
  PriceLevel,
  LineOverlay,
  MarkerOverlay,
  PolylineOverlay,
  SegmentOverlay,
} from "@/lib/charts/types";
import {
  mapReplayMarkersToTradingMarkers,
  filterPrimitivesForReplay,
  type UseBarReplayReturn,
} from "./use-bar-replay";

export type UseTerminalIndicatorPipelineParams = {
  barReplay: UseBarReplayReturn;
  chartBoxes: BoxOverlay[];
  chartBands: BandOverlay[];
  combinedLevels: PriceLevel[];
  combinedSegments: SegmentOverlay[];
  combinedMarkers: MarkerOverlay[];
  chartLines: LineOverlay[];
  chartPolylines: PolylineOverlay[];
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

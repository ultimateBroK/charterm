"use client";

import { useMemo } from "react";
import type {
  TimelineMark,
  TradingBand,
  TradingBox,
  TradingLevel,
  TradingLine,
  TradingMarker,
  TradingPane,
  TradingPolyline,
  TradingSegment,
} from "@/lib/charts/types";
import { toUnixSeconds } from "@/lib/forex/candle";
import {
  mapReplayMarkersToTradingMarkers,
  filterPrimitivesForReplay,
  type UseBarReplayReturn,
} from "./use-bar-replay";

const EMPTY_PANES: TradingPane[] = [];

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
  chartPanes?: TradingPane[];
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
  chartPanes = EMPTY_PANES,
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
        panes: chartPanes,
      };
    }
    const filtered = filterPrimitivesForReplay({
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
    const cursorSec =
      barReplay.currentReplayCandle?.time != null
        ? toUnixSeconds(barReplay.currentReplayCandle.time)
        : null;
    const filteredPanes =
      cursorSec == null
        ? chartPanes
        : chartPanes.map((pane) => ({
            ...pane,
            series: pane.series.map((s) => ({
              ...s,
              data: s.data.filter((pt) => toUnixSeconds(pt.time) <= cursorSec),
            })),
          }));

    return {
      ...filtered,
      panes: filteredPanes,
    };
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
    chartPanes,
  ]);

  return {
    effectiveChartOverlays,
  };
}

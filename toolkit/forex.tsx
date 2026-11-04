"use client";

import type { Toolkit } from "@assistant-ui/react";
import { TOOLS } from "@/lib/ai/prompts/constants";
import {
  EconomicCalendarRender,
  ForexAnalyzeRender,
  ForexCompareRender,
  ForexCorrelationRender,
  ForexFullRender,
  ForexInterpretRender,
  ForexSessionRender,
  ForexSmcRender,
  ForexWebAnalysisRender,
  BatchScanWorkflowRender,
} from "./forex/renders";
import {
  RiskExposureRender,
  CalculatePositionSizeRender,
  TradeAnalyticsRender,
  ExportTradeJournalRender,
  EvaluatePlanRender,
} from "./forex/trading-tool-renders";
import { TradeMemoryRender } from "./forex/memory-render";

export const forexToolkit: Toolkit = {
  [TOOLS.analyzeForex]: {
    type: "backend",
    display: "standalone",
    render: ForexAnalyzeRender,
  },
  [TOOLS.compareForex]: {
    type: "backend",
    display: "standalone",
    render: ForexCompareRender,
  },
  [TOOLS.economicCalendar]: {
    type: "backend",
    display: "standalone",
    render: EconomicCalendarRender,
  },
  [TOOLS.forexSession]: {
    type: "backend",
    display: "standalone",
    render: ForexSessionRender,
  },
  [TOOLS.forexSmc]: {
    type: "backend",
    display: "standalone",
    render: ForexSmcRender,
  },
  [TOOLS.forexFull]: {
    type: "backend",
    display: "standalone",
    render: ForexFullRender,
  },
  [TOOLS.forexCorrelation]: {
    type: "backend",
    display: "standalone",
    render: ForexCorrelationRender,
  },
  [TOOLS.forexInterpret]: {
    type: "backend",
    display: "standalone",
    render: ForexInterpretRender,
  },
  [TOOLS.forexWebAnalysis]: {
    type: "backend",
    display: "standalone",
    render: ForexWebAnalysisRender,
  },
  [TOOLS.getRiskExposure]: {
    type: "backend",
    display: "standalone",
    render: RiskExposureRender,
  },
  [TOOLS.calculatePositionSize]: {
    type: "backend",
    display: "standalone",
    render: CalculatePositionSizeRender,
  },
  [TOOLS.getTradeAnalytics]: {
    type: "backend",
    display: "standalone",
    render: TradeAnalyticsRender,
  },
  [TOOLS.exportTradeJournal]: {
    type: "backend",
    display: "standalone",
    render: ExportTradeJournalRender,
  },
  [TOOLS.evaluatePlan]: {
    type: "backend",
    display: "standalone",
    render: EvaluatePlanRender,
  },
  [TOOLS.tradeMemory]: {
    type: "backend",
    display: "standalone",
    render: TradeMemoryRender,
  },
  [TOOLS.batchScanWorkflow]: {
    type: "backend",
    display: "standalone",
    render: BatchScanWorkflowRender,
  },
};

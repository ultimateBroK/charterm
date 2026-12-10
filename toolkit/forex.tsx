"use client";

import type { Toolkit } from "@assistant-ui/react";
import { TOOLS } from "@/lib/ai/prompts/constants";
import {
  BatchScanWorkflowRender,
  EconomicCalendarRender,
  ForexSessionRender,
  ForexWebAnalysisRender,
  MarketAnalyzeRender,
  MarketCompareRender,
  MarketPlaybookRender,
  MarketSmcRender,
} from "./forex/renders";
import {
  AccountJournalRender,
  CalculatePositionSizeRender,
  RiskExposureRender,
} from "./forex/trading-tool-renders";
import { ProprAccountRender } from "./forex/propr-render";
import { TradeMemoryRender } from "./forex/memory-render";

export const forexToolkit: Toolkit = {
  [TOOLS.marketAnalyze]: {
    type: "backend",
    display: "standalone",
    render: MarketAnalyzeRender,
  },
  [TOOLS.marketSmc]: {
    type: "backend",
    display: "standalone",
    render: MarketSmcRender,
  },
  [TOOLS.marketPlaybook]: {
    type: "backend",
    display: "standalone",
    render: MarketPlaybookRender,
  },
  [TOOLS.marketCompare]: {
    type: "backend",
    display: "standalone",
    render: MarketCompareRender,
  },
  [TOOLS.marketScan]: {
    type: "backend",
    display: "standalone",
    render: BatchScanWorkflowRender,
  },
  [TOOLS.marketSession]: {
    type: "backend",
    display: "standalone",
    render: ForexSessionRender,
  },
  [TOOLS.marketCalendar]: {
    type: "backend",
    display: "standalone",
    render: EconomicCalendarRender,
  },
  [TOOLS.marketNews]: {
    type: "backend",
    display: "standalone",
    render: ForexWebAnalysisRender,
  },
  [TOOLS.accountSize]: {
    type: "backend",
    display: "standalone",
    render: CalculatePositionSizeRender,
  },
  [TOOLS.accountRisk]: {
    type: "backend",
    display: "standalone",
    render: RiskExposureRender,
  },
  [TOOLS.accountJournal]: {
    type: "backend",
    display: "standalone",
    render: AccountJournalRender,
  },
  [TOOLS.proprAccount]: {
    type: "backend",
    display: "standalone",
    render: ProprAccountRender,
  },
  [TOOLS.tradeMemory]: {
    type: "backend",
    display: "standalone",
    render: TradeMemoryRender,
  },
};

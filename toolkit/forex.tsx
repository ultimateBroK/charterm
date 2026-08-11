"use client";

import type { Toolkit } from "@assistant-ui/react";
import { TOOLS } from "@/lib/ai/prompts/constants";
import {
  EconomicCalendarRender,
  ForexAnalyzeRender,
  ForexCompareRender,
  ForexCorrelationRender,
  ForexForecastRender,
  ForexFullRender,
  ForexSessionRender,
  ForexSmcRender,
  ForexWebAnalysisRender,
} from "./forex/renders";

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
  [TOOLS.forexForecast]: {
    type: "backend",
    display: "standalone",
    render: ForexForecastRender,
  },
  [TOOLS.forexWebAnalysis]: {
    type: "backend",
    display: "standalone",
    render: ForexWebAnalysisRender,
  },
};

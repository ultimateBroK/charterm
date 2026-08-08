"use client";

import type { Toolkit } from "@assistant-ui/react";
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
  analyze_forex: {
    type: "backend",
    display: "standalone",
    render: ForexAnalyzeRender,
  },
  compare_forex: {
    type: "backend",
    display: "standalone",
    render: ForexCompareRender,
  },
  economic_calendar: {
    type: "backend",
    display: "standalone",
    render: EconomicCalendarRender,
  },
  forex_session: {
    type: "backend",
    display: "standalone",
    render: ForexSessionRender,
  },
  forex_smc: {
    type: "backend",
    display: "standalone",
    render: ForexSmcRender,
  },
  forex_full: {
    type: "backend",
    display: "standalone",
    render: ForexFullRender,
  },
  forex_correlation: {
    type: "backend",
    display: "standalone",
    render: ForexCorrelationRender,
  },
  forex_forecast: {
    type: "backend",
    display: "standalone",
    render: ForexForecastRender,
  },
  forex_web_analysis: {
    type: "backend",
    display: "standalone",
    render: ForexWebAnalysisRender,
  },
};

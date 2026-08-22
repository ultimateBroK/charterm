import { frontendTools } from "@assistant-ui/react-ai-sdk";
import type { JSONSchema7 } from "ai";
import { TOOLS } from "@/lib/ai/prompts";
import { analyzeForexTool } from "@/lib/tools/analyze-forex";
import { compareForexTool } from "@/lib/tools/compare-forex";
import { economicCalendarTool } from "@/lib/tools/economic-calendar";
import { forexCorrelationTool } from "@/lib/tools/forex-correlation";
import { forexForecastTool } from "@/lib/tools/forex-forecast";
import { forexInterpretTool } from "@/lib/tools/forex-interpret";
import { forexSessionTool } from "@/lib/tools/forex-session";
import { forexFullTool } from "@/lib/tools/forex-full";
import { forexSmcTool } from "@/lib/tools/forex-smc";
import { forexWebAnalysisTool } from "@/lib/tools/forex-news-analysis";
import { showPlanTool } from "@/lib/tools/show-plan";
import { evaluatePlanTool } from "@/lib/tools/evaluate-plan";
import { getWeatherTool } from "@/lib/tools/get-weather";
import { calculatePositionSizeTool } from "@/lib/tools/calculate-position-size";
import { getRiskExposureTool } from "@/lib/tools/get-risk-exposure";
import { getTradeAnalyticsTool } from "@/lib/tools/get-trade-analytics";
import { exportTradeJournalTool } from "@/lib/tools/export-trade-journal";
import { tradeMemoryTool } from "@/lib/tools/trade-memory";

export function getChatTools(clientTools?: Record<string, { description?: string; parameters: JSONSchema7 }>) {
  return {
    ...frontendTools(clientTools ?? {}),
    [TOOLS.getWeather]: getWeatherTool,
    [TOOLS.analyzeForex]: analyzeForexTool,
    [TOOLS.compareForex]: compareForexTool,
    [TOOLS.economicCalendar]: economicCalendarTool,
    [TOOLS.forexSession]: forexSessionTool,
    [TOOLS.forexSmc]: forexSmcTool,
    [TOOLS.forexFull]: forexFullTool,
    [TOOLS.forexCorrelation]: forexCorrelationTool,
    [TOOLS.forexForecast]: forexForecastTool,
    [TOOLS.forexInterpret]: forexInterpretTool,
    [TOOLS.forexWebAnalysis]: forexWebAnalysisTool,
    [TOOLS.showPlan]: showPlanTool,
    [TOOLS.evaluatePlan]: evaluatePlanTool,
    [TOOLS.calculatePositionSize]: calculatePositionSizeTool,
    [TOOLS.getRiskExposure]: getRiskExposureTool,
    [TOOLS.getTradeAnalytics]: getTradeAnalyticsTool,
    [TOOLS.exportTradeJournal]: exportTradeJournalTool,
    [TOOLS.tradeMemory]: tradeMemoryTool,
  };
}

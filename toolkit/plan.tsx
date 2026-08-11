"use client";

import React from "react";
import type { Toolkit } from "@assistant-ui/react";
import { useAuiState } from "@assistant-ui/react";
import { TOOLS } from "@/lib/ai/prompts/constants";
import { PlanView } from "@/components/tool-ui/plan/plan";
import { safeParseSerializablePlan, type StepStatus } from "@/components/tool-ui/plan/schema";
import { DotMatrixLoader } from "@/components/loaders/dot-matrix";

function LoadingRow({ label }: { label: string }) {
  return (
    <div className="my-2 flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-background/60 px-4 py-3 text-sm text-muted-foreground">
      <DotMatrixLoader
        pattern="stream"
        className="size-7 shrink-0 text-emerald-400"
        label={label}
      />
      <span>{label}</span>
    </div>
  );
}

function isSynthesisOrTextStep(name?: string): boolean {
  if (!name) return true;
  const raw = name.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_");
  return (
    raw === "synthesis" ||
    raw === "synthesis_step" ||
    raw === "synthesize" ||
    raw === "summary" ||
    raw === "summarize" ||
    raw === "report" ||
    raw === "overview" ||
    raw === "conclusion" ||
    raw === "text" ||
    raw === "chat" ||
    raw === "response" ||
    raw === "answer" ||
    raw === "final" ||
    raw === "final_plan" ||
    raw === "plan_synthesis" ||
    raw === "generate" ||
    raw === "output" ||
    raw === "none" ||
    raw === "llm" ||
    raw.includes("synthesis") ||
    raw.includes("tong_hop") ||
    raw.includes("tonghop")
  );
}

function normalizeToolName(name?: string): string | undefined {
  if (!name || isSynthesisOrTextStep(name)) return undefined;
  const raw = name.trim();
  const snake = raw
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/_+/g, "_");

  if (
    snake === "forex_web_analysis" ||
    snake === "forexwebanalysis" ||
    snake === "forex_news_analysis" ||
    snake === "web_analysis" ||
    snake === "news_analysis" ||
    snake === "forex_web_news" ||
    snake === "web_news" ||
    snake === "news" ||
    snake === "fetch_news"
  ) {
    return TOOLS.forexWebAnalysis;
  }
  if (
    snake === "economic_calendar" ||
    snake === "economiccalendar" ||
    snake === "economic_news" ||
    snake === "calendar"
  ) {
    return TOOLS.economicCalendar;
  }
  if (
    snake === "get_weather" ||
    snake === "getweather" ||
    snake === "weather"
  ) {
    return TOOLS.getWeather;
  }
  if (
    snake === "forex_smc" ||
    snake === "forexsmc" ||
    snake === "smc"
  ) {
    return TOOLS.forexSmc;
  }
  if (
    snake === "forex_session" ||
    snake === "forexsession" ||
    snake === "session" ||
    snake === "sessions"
  ) {
    return TOOLS.forexSession;
  }
  if (
    snake === "forex_full" ||
    snake === "forexfull" ||
    snake === "full" ||
    snake === "forex_full_ict"
  ) {
    return TOOLS.forexFull;
  }
  if (
    snake === "analyze_forex" ||
    snake === "analyzeforex" ||
    snake === "analyze" ||
    snake === "forex_analyze"
  ) {
    return TOOLS.analyzeForex;
  }
  if (
    snake === "compare_forex" ||
    snake === "compareforex" ||
    snake === "compare"
  ) {
    return TOOLS.compareForex;
  }
  if (
    snake === "forex_correlation" ||
    snake === "forexcorrelation" ||
    snake === "correlation"
  ) {
    return TOOLS.forexCorrelation;
  }
  if (
    snake === "show_plan" ||
    snake === "showplan" ||
    snake === "plan"
  ) {
    return TOOLS.showPlan;
  }
  return snake;
}

function PlanRender({
  result,
  status,
}: {
  result?: unknown;
  status: { type: string };
}) {
  const parts = useAuiState((s) => s.message?.parts || []);
  const messageStatus = useAuiState((s) => s.message?.status);
  const isMessageRunning = messageStatus?.type === "running";

  // Filter tool call parts in this message
  const toolCallParts = parts.filter(
    (p): p is Extract<typeof p, { type: "tool-call" }> => p.type === "tool-call",
  );

  // Check for show_plan tool calls
  const planToolCalls = toolCallParts.filter(
    (p) => normalizeToolName(p.toolName) === "show_plan",
  );

  // Deduplication: Only render the FIRST show_plan call in the message
  if (planToolCalls.length > 1) {
    const currentToolCallId = (result as { id?: string })?.id;
    const firstCallId = (planToolCalls[0]?.result as { id?: string })?.id;
    if (currentToolCallId && firstCallId && currentToolCallId !== firstCallId) {
      return null;
    }
  }

  if (status.type === "running") {
    return <LoadingRow label="Đang lập kế hoạch xử lý vấn đề..." />;
  }

  const basePlan = safeParseSerializablePlan(result);
  if (!basePlan) return null;

  // Dynamically resolve step statuses based on all tool call statuses in the message
  const dynamicSteps = basePlan.steps.map((step) => {
    let resolvedStatus: StepStatus = "pending";
    const normStepTool = normalizeToolName(step.tool);

    if (normStepTool === "show_plan") {
      resolvedStatus = "completed";
    } else if (normStepTool) {
      const isSubToolOfFull =
        normStepTool === TOOLS.forexSmc ||
        normStepTool === TOOLS.forexSession ||
        normStepTool === TOOLS.economicCalendar ||
        normStepTool === TOOLS.analyzeForex;

      const matchingCalls = toolCallParts.filter((p) => {
        const normName = normalizeToolName(p.toolName);
        if (normName === normStepTool) return true;
        if (isSubToolOfFull && normName === TOOLS.forexFull) return true;
        return false;
      });

      if (matchingCalls.length > 0) {
        const outcomes = matchingCalls.map((matchedCall) => {
          const callStatus = matchedCall.status?.type;
          if (callStatus === "running") {
            return "running";
          }
          if (callStatus === "complete") {
            const res = matchedCall.result as any;
            let isToolFailed = false;

            if (matchedCall.isError) {
              // Check if forex_web_analysis actually returned valid articles despite an isError flag
              if (
                res &&
                typeof res === "object" &&
                res.kind === "forex_web_analysis" &&
                (res.totalArticles > 0 || (Array.isArray(res.articles) && res.articles.length > 0))
              ) {
                isToolFailed = false;
              } else {
                isToolFailed = true;
              }
            } else if (res && typeof res === "object") {
              if ("error" in res && typeof res.error === "string") {
                const isWebAnalysisWithArticles =
                  res.kind === "forex_web_analysis" &&
                  (res.totalArticles > 0 || (Array.isArray(res.articles) && res.articles.length > 0));
                if (!isWebAnalysisWithArticles) {
                  isToolFailed = true;
                }
              } else if (res.isError === true) {
                isToolFailed = true;
              } else if (
                res.kind === "forex_web_analysis" &&
                res.totalArticles === 0 &&
                typeof res.modelBrief === "string" &&
                res.modelBrief.includes("[LỖI CÔNG CỤ")
              ) {
                isToolFailed = true;
              }
            }

            return isToolFailed ? "failed" : "completed";
          }
          if (
            callStatus === "incomplete" ||
            callStatus === "requires-action" ||
            callStatus === "error"
          ) {
            return "failed";
          }
          return "pending";
        });

        if (outcomes.some((st) => st === "completed")) {
          resolvedStatus = "completed";
        } else if (outcomes.some((st) => st === "running")) {
          resolvedStatus = "in_progress";
        } else if (outcomes.every((st) => st === "failed")) {
          resolvedStatus = "failed";
        } else {
          resolvedStatus = "pending";
        }
      } else {
        // Associated tool has not been invoked yet in the message stream
        if (!isMessageRunning) {
          resolvedStatus = "failed";
        } else {
          resolvedStatus = "pending";
        }
      }
    } else {
      if (!isMessageRunning) {
        resolvedStatus = "completed";
      } else {
        resolvedStatus = step.status === "completed" ? "completed" : "in_progress";
      }
    }

    return {
      ...step,
      status: resolvedStatus,
    };
  });

  const dynamicPlan = {
    ...basePlan,
    steps: dynamicSteps,
  };

  return <PlanView plan={dynamicPlan} />;
}

export const planToolkit: Toolkit = {
  [TOOLS.showPlan]: {
    type: "backend",
    display: "standalone",
    render: PlanRender,
  },
};


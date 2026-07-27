"use client";

import React from "react";
import type { Toolkit } from "@assistant-ui/react";
import { useAuiState } from "@assistant-ui/react";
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

function PlanRender({
  result,
  status,
}: {
  result?: unknown;
  status: { type: string };
}) {
  const parts = useAuiState((s) => s.message?.parts || []);

  // Filter tool call parts in this message
  const toolCallParts = parts.filter(
    (p): p is Extract<typeof p, { type: "tool-call" }> => p.type === "tool-call",
  );

  // Check for show_plan tool calls
  const planToolCalls = toolCallParts.filter((p) => p.toolName === "show_plan");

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
  let activeFound = false;

  const dynamicSteps = basePlan.steps.map((step, idx) => {
    let resolvedStatus: StepStatus = "pending";

    if (idx === 0 || step.tool === "show_plan") {
      resolvedStatus = "completed";
    } else if (step.tool) {
      const matchedCall = toolCallParts.find((p) => p.toolName === step.tool);
      if (matchedCall) {
        const callStatus = matchedCall.status?.type;
        if (callStatus === "running") {
          resolvedStatus = "in_progress";
          activeFound = true;
        } else if (callStatus === "complete") {
          resolvedStatus = "completed";
        } else if (callStatus === "incomplete" || callStatus === "requires-action") {
          resolvedStatus = "failed";
        }
      } else {
        // Associated tool has not been invoked yet in the message stream
        resolvedStatus = "pending";
      }
    } else {
      resolvedStatus = step.status === "completed" ? "completed" : "pending";
    }

    if (!activeFound && resolvedStatus === "pending") {
      const activeRunningTool = toolCallParts.find((p) => p.status?.type === "running");
      if (activeRunningTool) {
        resolvedStatus = "in_progress";
        activeFound = true;
      }
    }

    const allToolsFinished =
      toolCallParts.length > 1 &&
      toolCallParts.every((p) => p.status?.type === "complete");

    if (allToolsFinished) {
      resolvedStatus = "completed";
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
  show_plan: {
    type: "backend",
    display: "standalone",
    render: PlanRender,
  },
};

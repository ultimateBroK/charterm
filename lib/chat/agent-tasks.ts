import { TOOLS } from "@/lib/ai/prompts/constants";
import { safeParseSerializablePlan } from "@/lib/tool-ui/plan/schema";
import type { Locale } from "@/lib/i18n";

export type AgentTaskStatus = "pending" | "active" | "done" | "error";

export type AgentTaskItem = {
  id: string;
  label: string;
  status: AgentTaskStatus;
};

export type AgentTaskSummary = {
  title: string;
  items: AgentTaskItem[];
  hasErrors: boolean;
};

export type MessagePartLike = {
  type?: string;
  toolName?: string;
  toolCallId?: string;
  args?: unknown;
  argsText?: string;
  result?: unknown;
  isError?: boolean;
  status?: { type?: string; reason?: string };
};

export type ThreadMessageLike = {
  id?: string;
  role: string;
  status?: { type?: string; reason?: string };
  content: readonly MessagePartLike[];
};

const TOOL_LABELS: Record<string, { en: string; vi: string }> = {
  [TOOLS.analyzeForex]: { en: "Price & Technical Analysis", vi: "Phân tích giá & kỹ thuật" },
  [TOOLS.compareForex]: { en: "Performance Comparison", vi: "So sánh hiệu suất" },
  [TOOLS.economicCalendar]: { en: "Economic Calendar", vi: "Lịch kinh tế" },
  [TOOLS.forexSession]: { en: "Trading Sessions & Killzones", vi: "Phiên giao dịch & Killzones" },
  [TOOLS.forexSmc]: { en: "SMC Structure Scan", vi: "Quét cấu trúc SMC" },
  [TOOLS.forexFull]: { en: "Full Multi-Factor Scan", vi: "Quét đa yếu tố tổng hợp" },
  [TOOLS.forexCorrelation]: { en: "Correlation Matrix", vi: "Ma trận tương quan" },
  [TOOLS.forexInterpret]: { en: "Confluence Scoring", vi: "Chấm điểm hợp lưu" },
  [TOOLS.forexWebAnalysis]: { en: "Web & Macro News Scan", vi: "Quét tin tức Web & Vĩ mô" },
  [TOOLS.showPlan]: { en: "Workflow Plan", vi: "Lập kế hoạch xử lý" },
  [TOOLS.evaluatePlan]: { en: "Trade Plan Evaluation", vi: "Thẩm định kế hoạch lệnh" },
  [TOOLS.calculatePositionSize]: { en: "Position Sizing", vi: "Tính khối lượng lệnh" },
  [TOOLS.getRiskExposure]: { en: "MT5 Risk Exposure", vi: "Kiểm tra rủi ro MT5" },
  [TOOLS.getTradeAnalytics]: { en: "Trade Performance Analytics", vi: "Thống kê hiệu suất giao dịch" },
  [TOOLS.exportTradeJournal]: { en: "Export Trade Journal", vi: "Xuất nhật ký giao dịch" },
  [TOOLS.tradeMemory]: { en: "Trade Memory Lookup", vi: "Tra cứu bộ nhớ giao dịch" },
  [TOOLS.batchScanWorkflow]: { en: "Multi-Pair Batch Scan", vi: "Quét đồng loạt đa cặp" },
};

const FOREX_FULL_SUBTOOLS = new Set<string>([
  TOOLS.forexSmc,
  TOOLS.forexSession,
  TOOLS.economicCalendar,
  TOOLS.analyzeForex,
]);

function normalizeToolName(raw?: string): string {
  if (!raw) return "";
  const cleaned = raw.trim().replace(/^.*[:.]/, "");
  const snake = cleaned
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[-\s]+/g, "_")
    .toLowerCase();

  if (snake === "forexfull" || snake === "full" || snake === "forex_full_ict") return TOOLS.forexFull;
  if (snake === "analyzeforex" || snake === "analyze" || snake === "forex_analyze") return TOOLS.analyzeForex;
  if (snake === "compareforex" || snake === "compare") return TOOLS.compareForex;
  if (snake === "forexcorrelation" || snake === "correlation") return TOOLS.forexCorrelation;
  if (snake === "showplan" || snake === "plan") return TOOLS.showPlan;
  return snake;
}

function parseToolArgs(part: MessagePartLike): Record<string, unknown> | null {
  if (part.args && typeof part.args === "object") {
    return part.args as Record<string, unknown>;
  }
  if (typeof part.argsText === "string" && part.argsText.trim().startsWith("{")) {
    try {
      const parsed = JSON.parse(part.argsText);
      return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
  return null;
}

function formatToolLabel(part: MessagePartLike, locale: Locale): string {
  const norm = normalizeToolName(part.toolName);
  const entry = TOOL_LABELS[norm];
  const base = entry ? entry[locale] : (part.toolName || "Tool");
  const args = parseToolArgs(part);
  if (!args) return base;

  const symbol = typeof args.symbol === "string" ? args.symbol.trim().toUpperCase() : "";
  const tf = typeof args.timeframe === "string" ? args.timeframe.trim().toUpperCase() : "";
  const suffix = [symbol, tf].filter(Boolean).join(" ");
  return suffix ? `${base} · ${suffix}` : base;
}

function resolveToolCallOutcome(
  part: MessagePartLike,
  isRunning: boolean,
): AgentTaskStatus {
  const statusType = part.status?.type;
  if (statusType === "running" || (part.result === undefined && isRunning && !statusType)) {
    return "active";
  }

  const res = part.result as Record<string, unknown> | undefined;
  const isWebAnalysisWithArticles =
    res &&
    typeof res === "object" &&
    res.kind === "forex_web_analysis" &&
    (Number(res.totalArticles) > 0 || (Array.isArray(res.articles) && res.articles.length > 0));

  if (part.isError) {
    return isWebAnalysisWithArticles ? "done" : "error";
  }

  if (statusType === "incomplete" || statusType === "requires-action" || statusType === "error") {
    return "error";
  }

  if (res && typeof res === "object") {
    if (typeof res.error === "string" && !isWebAnalysisWithArticles) {
      return "error";
    }
    if (res.isError === true) {
      return "error";
    }
    if (
      res.kind === "forex_web_analysis" &&
      Number(res.totalArticles) === 0 &&
      typeof res.modelBrief === "string" &&
      res.modelBrief.includes("[LỖI CÔNG CỤ")
    ) {
      return "error";
    }
  }

  if (statusType === "complete" || part.result !== undefined) {
    return "done";
  }

  return isRunning ? "active" : "done";
}

function hasMessageError(msg: ThreadMessageLike | undefined): boolean {
  return Boolean(
    msg?.status?.type === "incomplete" && msg?.status?.reason === "error",
  );
}

/**
 * Derives live Prompt.Tasks items for the current/latest assistant turn from
 * @assistant-ui/react thread messages (either `show_plan` steps or live
 * reasoning / tool-call / synthesis parts).
 */
export function deriveAgentTasks(
  messages: readonly ThreadMessageLike[],
  isRunning: boolean,
  locale: Locale,
): AgentTaskSummary | null {
  const isVi = locale === "vi";
  if (messages.length === 0) return null;

  const lastUserIdx = messages.map((m) => m.role).lastIndexOf("user");
  const latestAssistant = messages
    .slice(lastUserIdx + 1)
    .reverse()
    .find((m) => m.role === "assistant");

  if (!latestAssistant) {
    if (!isRunning) return null;
    const label = isVi ? "Đang kết nối mô hình" : "Connecting to model";
    return {
      title: label,
      items: [{ id: "connecting", label, status: "active" }],
      hasErrors: false,
    };
  }

  const content = latestAssistant.content ?? [];
  const msgErrored = hasMessageError(latestAssistant);
  const toolCalls = content.filter((p) => p.type === "tool-call");

  // Case A: show_plan workflow exists with parseable plan payload
  const planPart = toolCalls.find((p) => normalizeToolName(p.toolName) === TOOLS.showPlan);
  const parsedPlan = planPart ? safeParseSerializablePlan(planPart.result) : null;

  if (parsedPlan) {
    const items: AgentTaskItem[] = parsedPlan.steps.map((step, idx) => {
      const normStepTool = normalizeToolName(step.tool);

      if (normStepTool === TOOLS.showPlan) {
        return { id: step.id || `plan-step-${idx}`, label: step.title, status: "done" };
      }

      if (normStepTool) {
        const isSubOfFull = FOREX_FULL_SUBTOOLS.has(normStepTool);
        const matching = toolCalls.filter((p) => {
          const norm = normalizeToolName(p.toolName);
          return norm === normStepTool || (isSubOfFull && norm === TOOLS.forexFull);
        });

        if (matching.length > 0) {
          const outcomes = matching.map((p) => resolveToolCallOutcome(p, isRunning));
          let status: AgentTaskStatus = "pending";
          if (outcomes.includes("active")) status = "active";
          else if (outcomes.includes("done")) status = "done";
          else if (outcomes.every((s) => s === "error")) status = "error";
          return { id: step.id || `plan-step-${idx}`, label: step.title, status };
        }
      }

      // Steps without an invoked matching tool (e.g. final synthesis step)
      let status: AgentTaskStatus = "pending";
      if (step.status === "completed") status = "done";
      else if (step.status === "failed") status = "error";
      else if (step.status === "in_progress" && isRunning) status = "active";

      return { id: step.id || `plan-step-${idx}`, label: step.title, status };
    });

    // Finalize/activate un-tooled steps coherently
    const hasText = content.some((p) => p.type === "text");
    for (let i = 0; i < items.length; i++) {
      const item = items[i]!;
      const step = parsedPlan.steps[i]!;
      if (item.status !== "pending") continue;
      const priorAllDone = items.slice(0, i).every((prev) => prev.status === "done" || prev.status === "error");
      if (!isRunning) {
        item.status = msgErrored ? "error" : "done";
      } else if (!step.tool && priorAllDone && hasText) {
        item.status = "active";
      }
    }

    return {
      title: parsedPlan.title,
      items,
      hasErrors: msgErrored || items.some((it) => it.status === "error"),
    };
  }

  // Case B: Derive from live reasoning / tool-call / text parts
  if (isRunning && content.length === 0) {
    const label = isVi ? "Đang kết nối mô hình" : "Connecting to model";
    return {
      title: label,
      items: [{ id: "connecting", label, status: "active" }],
      hasErrors: false,
    };
  }

  const lastPart = content.at(-1);
  const items: AgentTaskItem[] = [];

  const hasReasoning = content.some((p) => p.type === "reasoning");
  if (hasReasoning) {
    items.push({
      id: "reasoning",
      label: isVi ? "Phân tích & suy luận" : "Reasoning & analysis",
      status: isRunning && lastPart?.type === "reasoning" ? "active" : "done",
    });
  }

  let toolIdx = 0;
  for (const part of toolCalls) {
    const norm = normalizeToolName(part.toolName);
    if (norm === TOOLS.showPlan) {
      items.push({
        id: part.toolCallId || `tool-${toolIdx++}`,
        label: TOOL_LABELS[TOOLS.showPlan]![locale],
        status: resolveToolCallOutcome(part, isRunning),
      });
      continue;
    }
    items.push({
      id: part.toolCallId || `tool-${toolIdx++}`,
      label: formatToolLabel(part, locale),
      status: resolveToolCallOutcome(part, isRunning),
    });
  }

  const hasText = content.some((p) => p.type === "text");
  const hasTools = toolCalls.length > 0;
  if (hasText || (isRunning && hasTools)) {
    let textStatus: AgentTaskStatus;
    if (isRunning) {
      textStatus = lastPart?.type === "text" ? "active" : "pending";
    } else {
      textStatus = msgErrored ? "error" : "done";
    }
    items.push({
      id: "response",
      label: isVi ? "Tổng hợp câu trả lời" : "Synthesizing response",
      status: textStatus,
    });
  }

  if (items.length === 0) return null;
  if (!isRunning && items.length < 2) return null;

  const hasErrors = msgErrored || items.some((it) => it.status === "error");
  const activeItem = items.find((it) => it.status === "active");

  const title = isRunning
    ? activeItem?.label || (isVi ? "Đang xử lý yêu cầu" : "Working on request")
    : hasErrors
      ? isVi
        ? "Hoàn tất có cảnh báo"
        : "Completed with issues"
      : isVi
        ? "Đã hoàn tất tác vụ"
        : "Tasks completed";

  return { title, items, hasErrors };
}

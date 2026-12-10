import { TOOLS } from "@/lib/ai/prompts/constants";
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
  [TOOLS.marketAnalyze]: { en: "Price & Technical Analysis", vi: "Phân tích giá & kỹ thuật" },
  [TOOLS.marketSmc]: { en: "SMC & Confluence Scan", vi: "Quét SMC & Hợp lưu" },
  [TOOLS.marketPlaybook]: { en: "Playbook 2026 & Quant Audit", vi: "Playbook 2026 & Backtest" },
  [TOOLS.marketCompare]: { en: "Compare & Correlation", vi: "So sánh & Tương quan" },
  [TOOLS.marketScan]: { en: "Multi-Pair Market Scan", vi: "Quét đồng loạt đa cặp" },
  [TOOLS.marketSession]: { en: "Sessions & Killzones", vi: "Phiên giao dịch & Killzones" },
  [TOOLS.marketCalendar]: { en: "Economic Calendar", vi: "Lịch kinh tế" },
  [TOOLS.marketNews]: { en: "Web & Macro News Scan", vi: "Quét tin tức Web & Vĩ mô" },
  [TOOLS.accountSize]: { en: "Position Sizing", vi: "Tính khối lượng lệnh" },
  [TOOLS.accountRisk]: { en: "Account Risk Exposure", vi: "Kiểm tra rủi ro tài khoản" },
  [TOOLS.accountJournal]: { en: "Analytics & Trade Journal", vi: "Thống kê & Nhật ký giao dịch" },
  [TOOLS.proprAccount]: { en: "Propr Prop-Firm Inspector", vi: "Soi tài khoản quỹ Propr" },
  [TOOLS.tradeMemory]: { en: "Trade Memory Lookup", vi: "Tra cứu bộ nhớ giao dịch" },
};

function normalizeToolName(raw?: string): string {
  if (!raw) return "";
  const cleaned = raw.trim().replace(/^.*[:.]/, "");
  return cleaned
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[-\s]+/g, "_")
    .toLowerCase();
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
 * @assistant-ui/react thread messages (live reasoning / tool-call / synthesis parts).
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

import { SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { buildDynamicContext, formatSessionNowLine } from "@/lib/ai/prompts/dynamic-context";
import { buildLivePriceSnapshot } from "@/lib/ai/prompts/live-price-snapshot";
import { buildChatAnalysisContext } from "@/lib/ai/prompts/chat-analysis-context";
import { loadUpcomingHighImpactNewsLine } from "@/lib/ai/prompts/upcoming-news";
import { buildSessionNow } from "@/lib/desk/session-now";
import { getSymbolMemoryBrief, detectSymbolFromText } from "@/lib/memory/trade-memory";
import { getPatternStatsBrief } from "@/lib/memory/pattern-engine";
import { getAssetProfileBrief } from "@/lib/memory/asset-profiles";
import { resolveForexSymbol } from "@/lib/forex/instruments";
import type { UIMessage } from "ai";

/**
 * 100% immutable system prompt prefix anchored strictly at byte 0.
 * In DeepSeek, prompt caching requires exact byte-for-byte prefix matching.
 */
export const STATIC_SYSTEM_PROMPT = SYSTEM_PROMPT;

export function getImmutableSystemPrompt(): string {
  return STATIC_SYSTEM_PROMPT;
}

export interface AssembleRequestContextOptions {
  lastUserText: string;
  supportsTools: boolean;
  clientSystem?: string;
  defaultSymbol?: string;
  defaultTimeframe?: string;
}

/**
 * Assembles volatile, ephemeral runtime facts (MT5 server time, live bid/ask,
 * active killzone, upcoming news, symbol memory briefs, chat analysis) into
 * a structured trailing user-context block (DeepSeek Harness `request/context` pattern).
 */
export async function assembleDynamicRequestContext({
  lastUserText,
  supportsTools,
  clientSystem,
  defaultSymbol,
  defaultTimeframe,
}: AssembleRequestContextOptions): Promise<string> {
  const now = new Date();

  const resolvedDefaultSym = defaultSymbol ? resolveForexSymbol(defaultSymbol) || defaultSymbol.toUpperCase() : null;
  const activeDeskLine = resolvedDefaultSym
    ? `Symbol đang chọn trên Desk: ${resolvedDefaultSym}${defaultTimeframe ? ` | Khung: ${defaultTimeframe.toUpperCase()}` : ""} (nếu người dùng không nêu tên cặp cụ thể, ưu tiên phân tích ${resolvedDefaultSym}).`
    : null;

  const [priceSnapshotText, newsLine, chatAnalysisText] = await Promise.all([
    buildLivePriceSnapshot(lastUserText, defaultSymbol),
    loadUpcomingHighImpactNewsLine(now),
    buildChatAnalysisContext({
      userText: lastUserText,
      supportsTools,
      defaultSymbol: resolvedDefaultSym ?? undefined,
    }),
  ]);

  const detectedSym =
    detectSymbolFromText(lastUserText) ||
    (defaultSymbol ? resolveForexSymbol(defaultSymbol) : null);
  const tradeMemoryBrief = detectedSym ? getSymbolMemoryBrief(detectedSym) : null;
  const patternStatsBrief = detectedSym ? getPatternStatsBrief(detectedSym) : null;
  const assetProfileBrief = detectedSym ? getAssetProfileBrief(detectedSym) : null;

  const dynamicContext = buildDynamicContext(now, {
    activeDeskLine,
    priceSnapshot: priceSnapshotText,
    killzonesLine: formatSessionNowLine(buildSessionNow(now)),
    newsLine,
    tradeMemoryBrief,
    patternStatsBrief,
    assetProfileBrief,
    clientSystem,
  });

  const sections: string[] = [];
  if (dynamicContext.trim()) {
    sections.push(dynamicContext.trim());
  }
  if (chatAnalysisText?.trim()) {
    sections.push(chatAnalysisText.trim());
  }

  if (sections.length === 0) {
    return "";
  }

  return `\n\n[CONTEXT: REQUEST_METADATA]\n${sections.join("\n\n")}\n[/CONTEXT]`;
}

/**
 * Injects trailing runtime context into the latest user message.
 * In DeepSeek KV caching, past messages in conversation history remain frozen
 * and unchanged. Appending volatile runtime context ONLY to the active (latest)
 * user turn keeps all previous turn tokens identical in the cache.
 */
export function injectTrailingRequestContext(
  messages: UIMessage[],
  trailingContext: string,
): UIMessage[] {
  if (!trailingContext.trim() || messages.length === 0) {
    return messages;
  }

  const lastUserIdx = messages.map((m) => m.role).lastIndexOf("user");
  if (lastUserIdx === -1) {
    return messages;
  }

  return messages.map((msg, idx) => {
    if (idx !== lastUserIdx) return msg;

    const updated: UIMessage = { ...msg };
    const parts = Array.isArray(updated.parts) ? [...updated.parts] : [];
    const lastTextPartIdx = parts.findLastIndex(
      (p): p is { type: "text"; text: string } =>
        typeof p === "object" && p !== null && "type" in p && p.type === "text",
    );

    if (lastTextPartIdx !== -1) {
      const existing = parts[lastTextPartIdx] as { type: "text"; text?: string };
      parts[lastTextPartIdx] = {
        ...existing,
        type: "text",
        text: `${existing.text || ""}${trailingContext}`,
      };
      updated.parts = parts;
    } else {
      parts.push({ type: "text", text: trailingContext });
      updated.parts = parts;
    }
    if ("content" in updated && typeof (updated as Record<string, unknown>).content === "string") {
      (updated as Record<string, unknown>).content = `${String((updated as Record<string, unknown>).content)}${trailingContext}`;
    }

    return updated;
  });
}


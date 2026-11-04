import { SECTION_DIVIDER } from "@/lib/ai/prompts/constants";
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
import { SWARM_COMMITTEE_SYSTEM_PROMPT } from "@/lib/ai/prompts/swarm-committee";
import type { UIMessage } from "ai";

/**
 * 100% immutable system prompt prefix anchored strictly at byte 0.
 * In DeepSeek V3/R1, prompt caching requires exact byte-for-byte prefix matching.
 * By unifying institutional system prompt + swarm committee specifications into
 * an immutable byte-0 block, every turn across every session achieves high cache hit rates.
 */
export const STATIC_SYSTEM_PROMPT = [
  SYSTEM_PROMPT,
  SECTION_DIVIDER,
  SWARM_COMMITTEE_SYSTEM_PROMPT,
].join("\n\n");

export function getImmutableSystemPrompt(): string {
  return STATIC_SYSTEM_PROMPT;
}

export interface AssembleRequestContextOptions {
  lastUserText: string;
  supportsTools: boolean;
  clientSystem?: string;
  deskMode?: "solo" | "swarm";
  defaultSymbol?: string;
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
  deskMode,
  defaultSymbol,
}: AssembleRequestContextOptions): Promise<string> {
  const now = new Date();

  const [priceSnapshotText, newsLine, chatAnalysisText] = await Promise.all([
    buildLivePriceSnapshot(lastUserText, defaultSymbol),
    loadUpcomingHighImpactNewsLine(now),
    buildChatAnalysisContext({ userText: lastUserText, supportsTools }),
  ]);

  const detectedSym =
    detectSymbolFromText(lastUserText) ||
    (defaultSymbol ? resolveForexSymbol(defaultSymbol) : null);
  const tradeMemoryBrief = detectedSym ? getSymbolMemoryBrief(detectedSym) : null;
  const patternStatsBrief = detectedSym ? getPatternStatsBrief(detectedSym) : null;
  const assetProfileBrief = detectedSym ? getAssetProfileBrief(detectedSym) : null;

  const dynamicContext = buildDynamicContext(now, {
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

  const isSwarmRequested =
    deskMode === "swarm" ||
    /\b(swarm|hội đồng|committee|desk\s*swarm|4\s*chuyên viên|4\s*agent)\b/i.test(lastUserText) ||
    Boolean(clientSystem && /swarm/i.test(clientSystem));

  if (isSwarmRequested) {
    sections.push("[DIRECTIVE: TRADING DESK SWARM COMMITTEE ACTIVE - Execute 4-specialist consensus]");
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

/**
 * Legacy adapter. Returns immutable system prompt anchored at byte 0.
 * Dynamic context is now attached to trailing user message.
 */
export async function buildChatSystemPrompt(
  _lastUserText?: string,
  _supportsTools?: boolean,
  _clientSystem?: string,
): Promise<string> {
  return STATIC_SYSTEM_PROMPT;
}

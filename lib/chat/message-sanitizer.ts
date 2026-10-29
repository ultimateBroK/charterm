import type { UIMessage } from "ai";
import type { ProviderId } from "@/lib/ai/providers";

/**
 * Sanitize messages for providers based on their capabilities:
 * - LM Studio: Local text models without tool calling schemas: drops tool calls/results and flattens
 *   to pure text user/assistant messages.
 * - DeepSeek / other text-only (non-vision) models: Supports OpenAI-compatible tool calling natively.
 *   MUST preserve tool calls, tool results, and role: "tool" messages for multi-turn conversations.
 *   Only strips non-text media (images/files) if the model does not support vision.
 */
type MessagePartLike = {
  type: string;
  text?: string;
  [key: string]: unknown;
};

type MessageLike = {
  id: string;
  role: string;
  content?: string;
  parts?: MessagePartLike[];
};

function isTextPart(p: unknown): p is { type: "text"; text: string } {
  return (
    typeof p === "object" &&
    p !== null &&
    "type" in p &&
    p.type === "text" &&
    "text" in p &&
    typeof p.text === "string" &&
    p.text.trim().length > 0
  );
}

function isMediaPart(p: unknown): boolean {
  if (typeof p !== "object" || p === null || !("type" in p)) return false;
  return p.type === "image" || p.type === "file";
}

export async function sanitizeMessagesForTextProviders(
  normalizedMessages: UIMessage[],
  provider: ProviderId,
  modelId: string,
): Promise<UIMessage[]> {
  const isVisionModel = Boolean(
    modelId?.toLowerCase().includes("vision") ||
      modelId?.toLowerCase().includes("vl") ||
      modelId?.toLowerCase().includes("multimodal"),
  );

  // 1. LM Studio: strictly text-only without tool support
  if (provider === "lmstudio") {
    const cleanedMessages: UIMessage[] = [];

    for (const raw of normalizedMessages) {
      const m = raw as unknown as MessageLike;
      if (m.role === "user") {
        const parts = Array.isArray(m.parts) ? m.parts.filter(isTextPart) : [];
        const textContent =
          parts.map((p) => p.text).join("\n").trim() ||
          (typeof m.content === "string" ? m.content : "");
        if (textContent.trim()) {
          cleanedMessages.push({
            id: m.id,
            role: "user",
            parts: [{ type: "text", text: textContent }],
          } as UIMessage);
        }
      } else if (m.role === "assistant") {
        let textContent = typeof m.content === "string" ? m.content : "";
        if (Array.isArray(m.parts)) {
          const textParts = m.parts
            .filter(isTextPart)
            .map((p) => p.text)
            .join("\n");
          if (textParts) textContent = textParts;
        }
        if (textContent.trim()) {
          cleanedMessages.push({
            id: m.id,
            role: "assistant",
            parts: [{ type: "text", text: textContent }],
          } as UIMessage);
        }
      }
    }

    return cleanedMessages;
  }

  // 2. Non-vision models (e.g. DeepSeek V3/R1): preserve all tool calls and tool results,
  // but strip image/file parts from user messages to prevent API errors.
  if (!isVisionModel) {
    const hasMediaParts = normalizedMessages.some((raw) => {
      const m = raw as unknown as MessageLike;
      return (
        m.role === "user" &&
        Array.isArray(m.parts) &&
        m.parts.some(isMediaPart)
      );
    });

    if (!hasMediaParts) {
      return normalizedMessages;
    }

    return normalizedMessages.map((raw) => {
      const m = raw as unknown as MessageLike;
      if (m.role === "user" && Array.isArray(m.parts)) {
        const nonMediaParts = m.parts.filter((p) => !isMediaPart(p));
        return {
          ...raw,
          parts: nonMediaParts.length > 0 ? nonMediaParts : [{ type: "text", text: "" }],
        } as UIMessage;
      }
      return raw;
    });
  }

  return normalizedMessages;
}

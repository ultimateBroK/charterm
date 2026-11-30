import type { UIMessage } from "ai";
import { isModelVisionCapable, type ProviderId } from "@/lib/ai/providers";

/**
 * Sanitize messages for providers based on their capabilities:
 * - LM Studio: Local text models without tool calling schemas: drops tool calls/results and flattens
 *   to pure text user/assistant messages.
 * - DeepSeek / other text-only (non-vision) models: Supports OpenAI-compatible tool calling natively.
 *   MUST preserve tool calls, tool results, and role: "tool" messages for multi-turn conversations.
 *   For vision-capable models (e.g. deepseek-flash), preserves supported image parts (JPEG/PNG/GIF/WebP)
 *   while stripping unsupported non-image files. For non-vision models, strips all media parts.
 */
const SUPPORTED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
  "image/webp",
]);

type MessagePartLike = {
  type: string;
  text?: string;
  mediaType?: string;
  mimeType?: string;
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

function isSupportedImagePart(p: unknown): boolean {
  if (typeof p !== "object" || p === null || !("type" in p)) return false;
  const part = p as MessagePartLike;
  if (part.type === "image") return true;
  if (part.type === "file") {
    const mime = (part.mediaType ?? part.mimeType ?? "").toLowerCase();
    return SUPPORTED_IMAGE_MIME_TYPES.has(mime);
  }
  return false;
}

export async function sanitizeMessagesForTextProviders(
  normalizedMessages: UIMessage[],
  provider: ProviderId,
  modelId: string,
): Promise<UIMessage[]> {
  const isVisionModel = isModelVisionCapable(provider, modelId);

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

  // 2. Non-vision models: preserve all tool calls and tool results,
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

  // 3. Vision-capable models (e.g. deepseek-flash): keep supported image parts,
  // but strip unsupported non-image files (e.g. PDF, DOCX) so the provider doesn't throw.
  const hasUnsupportedMedia = normalizedMessages.some((raw) => {
    const m = raw as unknown as MessageLike;
    return (
      m.role === "user" &&
      Array.isArray(m.parts) &&
      m.parts.some((p) => isMediaPart(p) && !isSupportedImagePart(p))
    );
  });

  if (!hasUnsupportedMedia) {
    return normalizedMessages;
  }

  return normalizedMessages.map((raw) => {
    const m = raw as unknown as MessageLike;
    if (m.role === "user" && Array.isArray(m.parts)) {
      const validParts = m.parts.filter(
        (p) => !isMediaPart(p) || isSupportedImagePart(p),
      );
      return {
        ...raw,
        parts: validParts.length > 0 ? validParts : [{ type: "text", text: "" }],
      } as UIMessage;
    }
    return raw;
  });
}

import type { UIMessage } from "ai";
import type { ProviderId } from "@/lib/ai/providers";

/**
 * Flatten messages to pure text parts for text-only providers (deepseek,
 * lmstudio): non-text parts (images, files, tool payloads) are dropped so the
 * upstream API never receives unsupported content types.
 */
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
  const isTextOnlyProvider = !isVisionModel && (provider === "deepseek" || provider === "lmstudio");

  if (!isTextOnlyProvider) {
    return normalizedMessages;
  }

  const cleanedMessages: UIMessage[] = [];

  for (const m of normalizedMessages) {
    if (m.role === "user") {
      const parts = ((m as any).parts || []).filter(
        (p: any) => p.type === "text" && typeof p.text === "string" && p.text.trim().length > 0,
      );
      const textContent =
        parts.map((p: any) => p.text).join("\n").trim() ||
        (typeof (m as any).content === "string" ? (m as any).content : "");
      if (textContent.trim()) {
        cleanedMessages.push({
          id: m.id,
          role: "user",
          parts: [{ type: "text", text: textContent }],
        } as UIMessage);
      }
    } else if (m.role === "assistant") {
      let textContent = typeof (m as any).content === "string" ? (m as any).content : "";
      if (Array.isArray((m as any).parts)) {
        const textParts = (m as any).parts
          .filter((p: any) => p.type === "text" && typeof p.text === "string" && p.text.trim().length > 0)
          .map((p: any) => p.text)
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

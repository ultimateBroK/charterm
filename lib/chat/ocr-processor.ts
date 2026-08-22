import type { UIMessage } from "ai";
import type { ProviderId } from "@/lib/ai/providers";
import { parseImageWithMinerU } from "@/lib/ocr/mineru";

export async function processMessagesForOcrAndSanitization(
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

  const lastUserIdx = normalizedMessages.map((m, i) => ({ role: m.role, i }))
    .filter(({ role }) => role === "user")
    .at(-1)?.i ?? -1;

  const cleanedMessages: UIMessage[] = [];

  for (let idx = 0; idx < normalizedMessages.length; idx++) {
    const m = normalizedMessages[idx];

    if (m.role === "user") {
      let parts = (m as any).parts || [];

      if (idx === lastUserIdx) {
        const imagesToParse: string[] = [];

        const isImageData = (str: any) => {
          if (typeof str !== "string") return false;
          if (str.startsWith("data:image/")) return true;
          if (/\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(str)) return true;
          return false;
        };

        const walkForImages = (obj: any) => {
          if (!obj) return;
          if (typeof obj === "string") {
            if (isImageData(obj)) imagesToParse.push(obj);
            return;
          }
          if (Array.isArray(obj)) {
            obj.forEach(walkForImages);
            return;
          }
          if (typeof obj === "object") {
            if (obj.type === "image" && obj.image) walkForImages(obj.image);
            else if (obj.type === "file" && (obj.mimeType?.startsWith("image/") || obj.mediaType?.startsWith("image/"))) {
              walkForImages(obj.data || obj.url);
            } else if (obj.contentType?.startsWith("image/")) {
              walkForImages(obj.url || obj.content);
            } else {
              if (obj.content) walkForImages(obj.content);
              if (obj.parts) walkForImages(obj.parts);
              if (obj.attachments) walkForImages(obj.attachments);
              if (obj.experimental_attachments) walkForImages(obj.experimental_attachments);
            }
          }
        };

        walkForImages(m);

        const uniqueImages = Array.from(new Set(imagesToParse));
        if (uniqueImages.length > 0) {
          console.log(`[chat] Found ${uniqueImages.length} image(s) in current message, processing with MinerU...`);
          for (const imgData of uniqueImages) {
            const mineruRes = await parseImageWithMinerU(imgData);
            if (mineruRes.success && mineruRes.markdown) {
              console.log(`[chat] MinerU extracted ${mineruRes.markdown.length} chars of Markdown content`);
              parts.push({
                type: "text",
                text: `\n\n[Thông tin bảng biểu & nội dung trích xuất từ ảnh đính kèm bằng MinerU OCR]:\n${mineruRes.markdown}\n`,
              });
            } else {
              console.warn(`[chat] MinerU extraction failed or empty:`, mineruRes.error || "No content");
            }
          }
        }
      }

      parts = parts.filter(
        (p: any) => p.type === "text" && typeof p.text === "string" && p.text.trim().length > 0,
      );
      const textContent = parts.map((p: any) => p.text).join("\n").trim() || (typeof (m as any).content === "string" ? (m as any).content : "");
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

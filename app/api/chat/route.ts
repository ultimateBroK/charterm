export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;

import { frontendTools } from "@assistant-ui/react-ai-sdk";
import {
  type JSONSchema7,
  streamText,
  convertToModelMessages,
  type UIMessage,
  stepCountIs,
  createUIMessageStreamResponse,
  toUIMessageStream,
} from "ai";

import {
  getModel,
  getProviderOptions,
  DEEPSEEK_MODEL,
  getDeepSeekProviderOptions,
  getReasoningEffort,
  getChatModel,
} from "@/lib/ai/model";
import { getProvider, PROVIDERS, type ProviderId } from "@/lib/ai/providers";
import { MAX_TOOL_STEPS, SYSTEM_PROMPT, TOOLS } from "@/lib/ai/prompts";
import { buildDynamicContext, formatSessionNowLine } from "@/lib/ai/prompts/dynamic-context";
import { buildLivePriceSnapshot } from "@/lib/ai/prompts/live-price-snapshot";
import { buildChatAnalysisContext } from "@/lib/ai/prompts/chat-analysis-context";
import { loadUpcomingHighImpactNewsLine } from "@/lib/ai/prompts/upcoming-news";
import { unwrapMarkdownStream } from "@/lib/ai/stream-unwrapper";
import { buildSessionNow } from "@/lib/desk/session-now";
import { analyzeForexTool } from "@/lib/tools/analyze-forex";
import { compareForexTool } from "@/lib/tools/compare-forex";
import { economicCalendarTool } from "@/lib/tools/economic-calendar";
import { forexCorrelationTool } from "@/lib/tools/forex-correlation";
import { forexForecastTool } from "@/lib/tools/forex-forecast";
import { forexInterpretTool } from "@/lib/tools/forex-interpret";
import { forexSessionTool } from "@/lib/tools/forex-session";
import { forexFullTool } from "@/lib/tools/forex-full";
import { forexSmcTool } from "@/lib/tools/forex-smc";
import { forexWebAnalysisTool } from "@/lib/tools/forex-news-analysis";
import { showPlanTool } from "@/lib/tools/show-plan";
import { evaluatePlanTool } from "@/lib/tools/evaluate-plan";
import { getWeatherTool } from "@/lib/tools/get-weather";
import { calculatePositionSizeTool } from "@/lib/tools/calculate-position-size";
import { getRiskExposureTool } from "@/lib/tools/get-risk-exposure";
import { getTradeAnalyticsTool } from "@/lib/tools/get-trade-analytics";
import { exportTradeJournalTool } from "@/lib/tools/export-trade-journal";
import { tradeMemoryTool } from "@/lib/tools/trade-memory";
import { getSymbolMemoryBrief, detectSymbolFromText } from "@/lib/memory/trade-memory";
import { getPatternStatsBrief } from "@/lib/memory/pattern-engine";
import { getAssetProfileBrief } from "@/lib/memory/asset-profiles";
import { parseImageWithMinerU } from "@/lib/ocr/mineru";

export const maxDuration = 90;

function isLocalhostRequest(req: Request): boolean {
  const host = req.headers.get("host") || "";
  const forwardedFor = req.headers.get("x-forwarded-for");
  const realIp = req.headers.get("x-real-ip");

  const cleanHost = host.split(":")[0].toLowerCase();
  const isHostLocal =
    cleanHost === "localhost" ||
    cleanHost === "127.0.0.1" ||
    cleanHost === "::1" ||
    cleanHost === "[::1]";

  if (forwardedFor) {
    const clientIp = forwardedFor.split(",")[0].trim().toLowerCase();
    if (
      clientIp !== "127.0.0.1" &&
      clientIp !== "::1" &&
      clientIp !== "::ffff:127.0.0.1" &&
      clientIp !== "localhost"
    ) {
      return false;
    }
  }

  if (
    realIp &&
    realIp !== "127.0.0.1" &&
    realIp !== "::1" &&
    realIp !== "::ffff:127.0.0.1" &&
    realIp !== "localhost"
  ) {
    return false;
  }

  return isHostLocal;
}

export async function POST(req: Request) {
  let body: {
    messages: UIMessage[];
    system?: string;
    tools?: Record<string, { description?: string; parameters: JSONSchema7 }>;
    thinking?: boolean;
    /** Client-selected provider */
    provider?: ProviderId;
    /** Client-selected model ID */
    modelId?: string;
    /** Client API key (sent per-request, never stored on server) */
    apiKey?: string;
  };

  try {
    body = await req.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON body", code: "VALIDATION" },
      { status: 400 },
    );
  }

  const { messages, system, tools, thinking } = body;
  const clientProvider =
    body.provider ||
    (req.headers.get("x-ai-provider") as ProviderId | null) ||
    undefined;

  const clientModelId =
    body.modelId ||
    req.headers.get("x-ai-model") ||
    undefined;

  const apiKey =
    body.apiKey?.trim() ||
    req.headers.get("x-api-key")?.trim() ||
    req.headers.get("x-provider-key")?.trim() ||
    (req.headers.get("authorization")?.startsWith("Bearer ")
      ? req.headers.get("authorization")?.slice(7).trim()
      : "") ||
    "";

  if (!Array.isArray(messages)) {
    return Response.json(
      { error: "messages must be an array", code: "VALIDATION" },
      { status: 400 },
    );
  }

  // ── LAN Protection & API Key Authorization ──────────────────
  const isLocal = isLocalhostRequest(req);
  const lanPinHeader = req.headers.get("x-lan-pin");
  const isPinAuthorized = Boolean(
    process.env.LAN_ACCESS_PIN &&
      lanPinHeader &&
      lanPinHeader === process.env.LAN_ACCESS_PIN,
  );
  const allowServerKeys = isLocal || isPinAuthorized;

  if (!allowServerKeys && !apiKey) {
    return Response.json(
      {
        error:
          "Truy cập từ thiết bị ngoài LAN yêu cầu nhập API key riêng trong Cài đặt (Settings) để sử dụng.",
        code: "API_KEY_REQUIRED",
      },
      { status: 401 },
    );
  }

  // Normalize messages so convertToModelMessages never fails with "reading 'map'"
  const normalizedMessages: UIMessage[] = messages.map((m: any, index: number) => {
    const id = m.id || String(index);
    const role = m.role || "user";
    let parts = m.parts;
    if (!Array.isArray(parts) || parts.length === 0) {
      const textContent =
        typeof m.content === "string"
          ? m.content
          : typeof m.text === "string"
            ? m.text
            : Array.isArray(m.content)
              ? m.content.map((c: any) => (typeof c === "string" ? c : c.text || "")).join("")
              : "";
      parts = [{ type: "text", text: textContent }];
    }
    return {
      ...m,
      id,
      role,
      content: typeof m.content === "string" ? m.content : "",
      parts,
    };
  });

  // ── Resolve & sanitize provider / model on server ──────────────
  const rawProvider = clientProvider;
  const isKnownProvider = Boolean(rawProvider && PROVIDERS[rawProvider as ProviderId]);
  const provider: ProviderId = isKnownProvider ? (rawProvider as ProviderId) : "deepseek";

  const providerDef = getProvider(provider);
  let modelId = clientModelId?.trim() || "";

  // If model is unspecified or does not belong to provider's curated list, sanitize to default
  if (providerDef) {
    if (providerDef.models.length > 0) {
      const isValidModel = providerDef.models.some((m) => m.id === modelId);
      if (!isValidModel) {
        if (modelId) {
          console.warn(
            `[chat] Model "${modelId}" does not belong to provider "${provider}". Re-routing to provider default: "${providerDef.defaultModel}".`,
          );
        }
        modelId = providerDef.defaultModel || providerDef.models[0]?.id || "deepseek-v4-flash";
      }
    } else if (!modelId) {
      modelId = providerDef.defaultModel || "local-model";
    }
  } else {
    modelId = modelId || "deepseek-v4-flash";
  }

  // Default: thinking ON. Client can pass thinking:false.
  const envThinking = process.env.DEEPSEEK_THINKING;
  const thinkingEnabled =
    envThinking === "disabled"
      ? false
      : envThinking === "enabled"
        ? true
        : thinking !== false;

  console.log(
    `[chat] incoming request -> provider="${provider}" (${providerDef?.name ?? provider}), modelId="${modelId}", thinking=${thinkingEnabled}`,
  );



  // Inject today's date in DD/MM/YYYY and current time (UTC & UTC+7), MT5
  // server time with DST detection, market status, live price snapshot,
  // active killzones + upcoming news (all in lib/ai/prompts/dynamic-context).
  const now = new Date();

  const lastUserMsg = normalizedMessages.filter((m) => m.role === "user").at(-1);
  let lastUserText = "";
  if (lastUserMsg) {
    const parts = (lastUserMsg as any).parts;
    if (Array.isArray(parts)) {
      lastUserText = parts
        .filter((p: any) => p.type === "text" && typeof p.text === "string")
        .map((p: any) => p.text)
        .join("\n");
    } else if (typeof (lastUserMsg as any).content === "string") {
      lastUserText = (lastUserMsg as any).content;
    }
  }

  // LM Studio local models generally do not support OpenAI tool calling schemas (causing "Invalid type for input")
  const supportsTools = provider !== "lmstudio";

  const [priceSnapshotText, newsLine, chatAnalysisText] = await Promise.all([
    buildLivePriceSnapshot(lastUserText),
    loadUpcomingHighImpactNewsLine(now),
    buildChatAnalysisContext({ userText: lastUserText, supportsTools }),
  ]);

  const detectedSym = detectSymbolFromText(lastUserText);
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
    clientSystem: system,
  });

  const systemWithDate = `${SYSTEM_PROMPT}\n\n${dynamicContext}${chatAnalysisText ? `\n\n${chatAnalysisText}` : ""}`;



  // ── MinerU Image Parsing & Message Normalization for DeepSeek / LM Studio / text-only models ──
  const isVisionModel = Boolean(
    modelId?.toLowerCase().includes("vision") ||
    modelId?.toLowerCase().includes("vl") ||
    modelId?.toLowerCase().includes("multimodal"),
  );
  const isTextOnlyProvider = !isVisionModel && (provider === "deepseek" || provider === "lmstudio");

  // Find the LAST user message index — only this one is the current turn.
  // All earlier messages in history do NOT need re-OCR (the OCR result was never
  // persisted to client-side storage, so checking alreadyParsed is unreliable).
  const lastUserIdx = normalizedMessages.map((m, i) => ({ role: m.role, i }))
    .filter(({ role }) => role === "user")
    .at(-1)?.i ?? -1;

  const cleanedMessages: UIMessage[] = [];

  for (let idx = 0; idx < normalizedMessages.length; idx++) {
    const m = normalizedMessages[idx];

    if (isTextOnlyProvider) {
      if (m.role === "user") {
        let parts = (m as any).parts || [];

        if (idx === lastUserIdx) {
          // ── Current (last) user message: extract images and run MinerU OCR ──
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

        // Keep text parts only for text-only / local models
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
      // Note: Skip raw tool-response / system messages in history to prevent schema errors in LM Studio
    } else {
      cleanedMessages.push(m);
    }
  }

  try {
    const providerDef = getProvider(provider);
    const envVarName = providerDef?.envKey;
    let serverKey = "";
    if (allowServerKeys && envVarName) {
      serverKey = process.env[envVarName] || "";
    }
    // LM Studio runs locally and typically does not require an API key
    if (provider === "lmstudio" && !apiKey && !serverKey) {
      serverKey = "lm-studio";
    }
    const effectiveKey = apiKey || serverKey;

    console.log(
      `[chat] executing chat -> provider="${provider}" (${providerDef?.name ?? provider}), modelId="${modelId}", thinking=${thinkingEnabled}, key=${effectiveKey ? `[present len=${effectiveKey.length}]` : "[EMPTY]"} (source: ${apiKey ? "client" : serverKey ? "server-env" : "none"})`,
    );

    if (!effectiveKey) {
      const providerLabel = providerDef?.label || providerDef?.name || provider;
      const envHint = envVarName ? ` hoặc cấu hình ${envVarName} trong file .env.local` : "";
      return Response.json(
        {
          error: `Thiếu API Key cho provider "${providerLabel}". Vui lòng mở Cài đặt (Settings ⚙️) để nhập API Key${envHint}.`,
          code: "API_KEY_REQUIRED",
          hint: `Mở Cài đặt ⚙️ -> chọn provider "${providerLabel}" -> nhập API Key.`,
        },
        { status: 400 },
      );
    }

    const model = getModel(
      provider,
      modelId,
      effectiveKey,
    );
    const providerOpts = getProviderOptions(provider, thinkingEnabled);

    const streamOpts: Parameters<typeof streamText>[0] = {
      model,
      messages: await convertToModelMessages(cleanedMessages.length > 0 ? cleanedMessages : normalizedMessages),
      system: systemWithDate,
      stopWhen: stepCountIs(MAX_TOOL_STEPS),
      ...(supportsTools
        ? {
            tools: {
              ...frontendTools(tools ?? {}),
              [TOOLS.getWeather]: getWeatherTool,
              [TOOLS.analyzeForex]: analyzeForexTool,
              [TOOLS.compareForex]: compareForexTool,
              [TOOLS.economicCalendar]: economicCalendarTool,
              [TOOLS.forexSession]: forexSessionTool,
              [TOOLS.forexSmc]: forexSmcTool,
              [TOOLS.forexFull]: forexFullTool,
              [TOOLS.forexCorrelation]: forexCorrelationTool,
              [TOOLS.forexForecast]: forexForecastTool,
              [TOOLS.forexInterpret]: forexInterpretTool,
              [TOOLS.forexWebAnalysis]: forexWebAnalysisTool,
              [TOOLS.showPlan]: showPlanTool,
              [TOOLS.evaluatePlan]: evaluatePlanTool,
              [TOOLS.calculatePositionSize]: calculatePositionSizeTool,
              [TOOLS.getRiskExposure]: getRiskExposureTool,
              [TOOLS.getTradeAnalytics]: getTradeAnalyticsTool,
              [TOOLS.exportTradeJournal]: exportTradeJournalTool,
              [TOOLS.tradeMemory]: tradeMemoryTool,
            },
          }
        : {}),
      onError: ({ error }) => {
        console.error(
          `[chat] stream error provider=${provider} model=${modelId} thinking=${thinkingEnabled}`,
          error,
        );
      },
    };

    if (providerOpts) {
      (streamOpts as Record<string, unknown>).providerOptions = providerOpts;
    }

    const result = streamText(streamOpts);

    return createUIMessageStreamResponse({
      headers: {
        "x-ai-provider": provider,
        "x-ai-model": modelId,
      },
      stream: toUIMessageStream({
        stream: result.stream.pipeThrough(unwrapMarkdownStream()),
        onError: (error) => {
          console.error("[chat] UI stream error", error);
          let rawMsg = "";
          if (error instanceof Error) {
            rawMsg = error.message;
          } else if (typeof error === "string") {
            rawMsg = error;
          } else if (typeof error === "object" && error !== null) {
            const errObj = error as Record<string, any>;
            rawMsg =
              errObj.message ||
              errObj.error?.message ||
              (typeof errObj.error === "string" ? errObj.error : "") ||
              JSON.stringify(error);
          } else {
            rawMsg = String(error);
          }

          if (
            rawMsg.includes("Unauthorized") ||
            rawMsg.includes("401") ||
            rawMsg.includes("invalid_api_key") ||
            rawMsg.includes("Authentication")
          ) {
            const providerLabel = providerDef?.label || providerDef?.name || provider;
            return `[Lỗi Xác Thực 401] API Key không hợp lệ hoặc đã hết hạn cho provider "${providerLabel}". Vui lòng kiểm tra lại API Key trong Cài đặt (Settings ⚙️) hoặc file .env.local.`;
          }

          if (
            rawMsg.toLowerCase().includes("context size") ||
            rawMsg.toLowerCase().includes("context length") ||
            rawMsg.toLowerCase().includes("exceeds the available context") ||
            rawMsg.toLowerCase().includes("too many tokens")
          ) {
            return `[Lỗi Context Size trong LM Studio] Request vượt quá Context Size hiện tại của mô hình (${rawMsg}).\n👉 Cách khắc phục: Trong LM Studio -> Model Settings -> Tăng Context Length (n_ctx) lên 16384 hoặc 32768 tokens rồi Reload lại model.`;
          }

          if (
            rawMsg.includes("Invalid type for 'input'") ||
            rawMsg.includes("invalid_union")
          ) {
            return `[Lỗi Định Dạng LM Studio] LM Studio từ chối định dạng input (${rawMsg}).\n👉 Nguyên nhân & Cách khắc phục:\n1. Model đang nạp trong LM Studio có thể là model Embedding hoặc không hỗ trợ định dạng Chat.\n2. Vui lòng đảm bảo bạn đang nạp một mô hình Chat LLM (ví dụ: Qwen2.5-Instruct, Llama-3.1-Instruct, DeepSeek-R1-Distill) trong LM Studio.\n3. Hãy thử tạo một đoạn chat mới (New Chat ➕) để làm mới ngữ cảnh gửi sang LM Studio.`;
          }

          return rawMsg || "An error occurred.";
        },
      }),
    });
  } catch (error) {
    console.error("[chat] request failed", error);
    const message =
      error instanceof Error ? error.message : "Unexpected chat error";
    return Response.json(
      {
        error: message,
        code: "UPSTREAM",
        hint: `Kiểm tra lại API key, Endpoint URL và Model ID "${modelId}" cho provider "${provider}".`,
      },
      { status: 502 },
    );
  }
}

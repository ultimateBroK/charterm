
import {
  type JSONSchema7,
  streamText,
  convertToModelMessages,
  type UIMessage,
  stepCountIs,
  createUIMessageStreamResponse,
  toUIMessageStream,
} from "ai";
import { frontendTools } from "@assistant-ui/react-ai-sdk";

import {
  getModel,
  getProviderOptions,
} from "@/lib/ai/model";
import { getProvider, PROVIDERS, type ProviderId } from "@/lib/ai/providers";
import { MAX_TOOL_STEPS, TOOLS } from "@/lib/ai/prompts";
import { unwrapMarkdownStream } from "@/lib/ai/stream-unwrapper";
import { verifyLanAccess } from "@/lib/auth/api-guard";
import {
  getImmutableSystemPrompt,
  assembleDynamicRequestContext,
  injectTrailingRequestContext,
} from "@/lib/chat/chat-context-builder";
import { sanitizeMessagesForTextProviders } from "@/lib/chat/message-sanitizer";

import { analyzeForexTool } from "@/lib/tools/analyze-forex";
import { compareForexTool } from "@/lib/tools/compare-forex";
import { economicCalendarTool } from "@/lib/tools/economic-calendar";
import { forexCorrelationTool } from "@/lib/tools/forex-correlation";
import { forexInterpretTool } from "@/lib/tools/forex-interpret";
import { forexSessionTool } from "@/lib/tools/forex-session";
import { forexFullTool } from "@/lib/tools/forex-full";
import { forexSmcTool } from "@/lib/tools/forex-smc";
import { forexWebAnalysisTool } from "@/lib/tools/forex-news-analysis";
import { showPlanTool } from "@/lib/tools/show-plan";
import { evaluatePlanTool } from "@/lib/tools/evaluate-plan";
import { calculatePositionSizeTool } from "@/lib/tools/calculate-position-size";
import { getRiskExposureTool } from "@/lib/tools/get-risk-exposure";
import { getTradeAnalyticsTool } from "@/lib/tools/get-trade-analytics";
import { exportTradeJournalTool } from "@/lib/tools/export-trade-journal";
import { tradeMemoryTool } from "@/lib/tools/trade-memory";
import { batchScanWorkflowTool } from "@/lib/tools/batch-scan-workflow";

const SERVER_CHAT_TOOLS = {
  [TOOLS.analyzeForex]: analyzeForexTool,
  [TOOLS.compareForex]: compareForexTool,
  [TOOLS.economicCalendar]: economicCalendarTool,
  [TOOLS.forexSession]: forexSessionTool,
  [TOOLS.forexSmc]: forexSmcTool,
  [TOOLS.forexFull]: forexFullTool,
  [TOOLS.forexCorrelation]: forexCorrelationTool,
  [TOOLS.forexInterpret]: forexInterpretTool,
  [TOOLS.forexWebAnalysis]: forexWebAnalysisTool,
  [TOOLS.showPlan]: showPlanTool,
  [TOOLS.evaluatePlan]: evaluatePlanTool,
  [TOOLS.calculatePositionSize]: calculatePositionSizeTool,
  [TOOLS.getRiskExposure]: getRiskExposureTool,
  [TOOLS.getTradeAnalytics]: getTradeAnalyticsTool,
  [TOOLS.exportTradeJournal]: exportTradeJournalTool,
  [TOOLS.tradeMemory]: tradeMemoryTool,
  [TOOLS.batchScanWorkflow]: batchScanWorkflowTool,
};

export async function POST(req: Request) {
  let body: {
    messages: UIMessage[];
    system?: string;
    tools?: Record<string, { description?: string; parameters: JSONSchema7 }>;
    thinking?: boolean;
    provider?: ProviderId;
    modelId?: string;
    apiKey?: string;
    deskMode?: "solo" | "swarm";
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
  const lanCheck = verifyLanAccess(req);
  const allowServerKeys = lanCheck.authorized;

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

  if (providerDef) {
    if (providerDef.models.length > 0) {
      const isValidModel = providerDef.models.some((m) => m.id === modelId);
      if (!isValidModel) {
        if (modelId) {
          console.warn(
            `[chat] Model "${modelId}" does not belong to provider "${provider}". Re-routing to provider default: "${providerDef.defaultModel}".`,
          );
        }
        modelId = providerDef.defaultModel || providerDef.models[0]?.id || "deepseek-flash";
      }
    } else if (!modelId) {
      modelId = providerDef.defaultModel || "local-model";
    }
  } else {
    modelId = modelId || "deepseek-flash";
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

  // LM Studio local models generally do not support OpenAI tool calling schemas
  const supportsTools = provider !== "lmstudio";

  const isSwarmMode =
    body.deskMode === "swarm" ||
    req.headers.get("x-desk-mode") === "swarm";

  const activeSymbol =
    ((body as Record<string, unknown>).activeSymbol as string | undefined) ||
    ((body as Record<string, unknown>).symbol as string | undefined) ||
    req.headers.get("x-active-symbol") ||
    req.headers.get("x-symbol") ||
    undefined;

  const cleanedMessages = await sanitizeMessagesForTextProviders(
    normalizedMessages,
    provider,
    modelId,
  );

  const immutableSystem = getImmutableSystemPrompt();
  const trailingContext = await assembleDynamicRequestContext({
    lastUserText,
    supportsTools,
    clientSystem: isSwarmMode ? `${system || ""}\n[Mode: desk-swarm]` : system,
    deskMode: isSwarmMode ? "swarm" : "solo",
    defaultSymbol: activeSymbol,
  });
  const baseMessages = cleanedMessages.length > 0 ? cleanedMessages : normalizedMessages;
  const messagesWithContext = injectTrailingRequestContext(baseMessages, trailingContext);

  try {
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
      messages: await convertToModelMessages(messagesWithContext),
      system: immutableSystem,
      stopWhen: stepCountIs(MAX_TOOL_STEPS),
      ...(supportsTools
        ? {
            tools: {
              ...frontendTools(tools ?? {}),
              ...SERVER_CHAT_TOOLS,
            },
          }
        : {}),
      onError: ({ error }) => {
        console.error(
          `[chat] stream error provider=${provider} model=${modelId} thinking=${thinkingEnabled}`,
          error,
        );
      },
      onFinish: ({ usage, providerMetadata }) => {
        const deepseekMeta = (providerMetadata?.deepseek || {}) as Record<string, unknown>;
        const promptCacheHitTokens =
          typeof deepseekMeta.promptCacheHitTokens === "number"
            ? deepseekMeta.promptCacheHitTokens
            : typeof (usage as unknown as Record<string, unknown>)?.promptCacheHitTokens === "number"
              ? (usage as unknown as Record<string, unknown>).promptCacheHitTokens
              : 0;
        const promptCacheMissTokens =
          typeof deepseekMeta.promptCacheMissTokens === "number"
            ? deepseekMeta.promptCacheMissTokens
            : typeof (usage as unknown as Record<string, unknown>)?.promptCacheMissTokens === "number"
              ? (usage as unknown as Record<string, unknown>).promptCacheMissTokens
              : 0;
        console.log(
          `[chat] completed stream -> inputTokens=${usage?.inputTokens}, outputTokens=${usage?.outputTokens}, cacheHitTokens=${promptCacheHitTokens}, cacheMissTokens=${promptCacheMissTokens}`,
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

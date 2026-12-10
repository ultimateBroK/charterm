import {
  type JSONSchema7,
  streamText,
  convertToModelMessages,
  type UIMessage,
  stepCountIs,
  createUIMessageStream,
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
import { resolveInstantSlashReply } from "@/lib/desk/slash-commands";
import {
  getImmutableSystemPrompt,
  assembleDynamicRequestContext,
  injectTrailingRequestContext,
} from "@/lib/chat/chat-context-builder";
import { sanitizeMessagesForTextProviders } from "@/lib/chat/message-sanitizer";

import { accountJournalTool } from "@/lib/tools/account-journal";
import { accountRiskTool } from "@/lib/tools/account-risk";
import { accountSizeTool } from "@/lib/tools/account-size";
import { marketAnalyzeTool } from "@/lib/tools/market-analyze";
import { marketCalendarTool } from "@/lib/tools/market-calendar";
import { marketCompareTool } from "@/lib/tools/market-compare";
import { marketNewsTool } from "@/lib/tools/market-news";
import { marketPlaybookTool } from "@/lib/tools/market-playbook";
import { marketScanTool } from "@/lib/tools/market-scan";
import { marketSessionTool } from "@/lib/tools/market-session";
import { marketSmcTool } from "@/lib/tools/market-smc";
import { proprAccountTool } from "@/lib/tools/propr-account";
import { tradeMemoryTool } from "@/lib/tools/trade-memory";

const SERVER_CHAT_TOOLS = {
  [TOOLS.marketAnalyze]: marketAnalyzeTool,
  [TOOLS.marketSmc]: marketSmcTool,
  [TOOLS.marketPlaybook]: marketPlaybookTool,
  [TOOLS.marketCompare]: marketCompareTool,
  [TOOLS.marketScan]: marketScanTool,
  [TOOLS.marketSession]: marketSessionTool,
  [TOOLS.marketCalendar]: marketCalendarTool,
  [TOOLS.marketNews]: marketNewsTool,
  [TOOLS.accountSize]: accountSizeTool,
  [TOOLS.accountRisk]: accountRiskTool,
  [TOOLS.accountJournal]: accountJournalTool,
  [TOOLS.proprAccount]: proprAccountTool,
  [TOOLS.tradeMemory]: tradeMemoryTool,
};

const CLIENT_KEY_AUTH_TTL_MS = 5 * 60_000;
const CLIENT_KEY_AUTH_CACHE = new Map<string, { ok: boolean; expiresAt: number }>();

export function resolveRequestLocale(
  bodyLocale: string | undefined,
  req: Request,
): "en" | "vi" {
  const normalizedBody = bodyLocale?.trim().toLowerCase();
  if (normalizedBody === "vi" || normalizedBody === "en") return normalizedBody;

  const headerLocale = req.headers.get("x-locale")?.trim().toLowerCase();
  if (headerLocale === "vi" || headerLocale === "en") return headerLocale;

  const cookie = req.headers.get("cookie") || "";
  const cookieMatch = cookie.match(/(?:^|;\s*)charterm:locale=(en|vi)\b/i);
  if (cookieMatch?.[1]) {
    return cookieMatch[1].toLowerCase() as "en" | "vi";
  }

  const acceptLang = req.headers.get("accept-language")?.toLowerCase() || "";
  if (acceptLang.startsWith("vi") || acceptLang.includes(",vi")) return "vi";
  return "en";
}

async function isDeepSeekKeyValid(baseURL: string, apiKey: string): Promise<boolean> {
  const cacheKey = `deepseek:${apiKey}`;
  const now = Date.now();
  const cached = CLIENT_KEY_AUTH_CACHE.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.ok;
  }

  try {
    const cleanBase = baseURL.replace(/\/+$/, "");
    const res = await fetch(`${cleanBase}/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(3000),
    });
    const ok = res.status !== 401 && res.status !== 403;
    CLIENT_KEY_AUTH_CACHE.set(cacheKey, { ok, expiresAt: now + CLIENT_KEY_AUTH_TTL_MS });
    return ok;
  } catch {
    return true;
  }
}

export async function POST(req: Request) {
  let body: {
    messages: UIMessage[];
    system?: string;
    tools?: Record<string, { description?: string; parameters: JSONSchema7 }>;
    thinking?: boolean;
    provider?: ProviderId;
    modelId?: string;
    apiKey?: string;
    locale?: string;
    activeSymbol?: string;
    activeTimeframe?: string;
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
  const locale = resolveRequestLocale(body.locale, req);
  const isVi = locale === "vi";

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
        error: isVi
          ? "Truy cập từ thiết bị ngoài LAN yêu cầu nhập API key riêng trong Cài đặt (Settings) để sử dụng."
          : "Remote access outside localhost requires your own API key in Settings.",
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

  // Zero-token fast-path for `/help` and standalone arg-required slash commands
  const instantSlashReply = resolveInstantSlashReply(lastUserText, locale);
  if (instantSlashReply) {
    const stream = createUIMessageStream({
      execute: ({ writer }) => {
        const id = "instant-slash";
        writer.write({ type: "start" });
        writer.write({ type: "text-start", id });
        writer.write({ type: "text-delta", id, delta: instantSlashReply });
        writer.write({ type: "text-end", id });
        writer.write({ type: "finish" });
      },
    });
    return createUIMessageStreamResponse({
      headers: { "x-slash-instant": "1" },
      stream,
    });
  }

  // LM Studio local models generally do not support OpenAI tool calling schemas
  const supportsTools = provider !== "lmstudio";

  const activeSymbol =
    body.activeSymbol ||
    ((body as Record<string, unknown>).symbol as string | undefined) ||
    req.headers.get("x-active-symbol") ||
    req.headers.get("x-symbol") ||
    undefined;

  const activeTimeframe =
    body.activeTimeframe ||
    req.headers.get("x-active-timeframe") ||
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
    clientSystem: system,
    defaultSymbol: activeSymbol,
    defaultTimeframe: activeTimeframe,
  });
  const baseMessages = cleanedMessages.length > 0 ? cleanedMessages : normalizedMessages;
  const messagesWithContext = injectTrailingRequestContext(baseMessages, trailingContext);

  try {
    const envVarName = providerDef?.envKey;
    let serverKey = "";
    if (allowServerKeys && envVarName) {
      serverKey = (process.env[envVarName] || "").trim();
    }
    // LM Studio runs locally and typically does not require an API key
    if (provider === "lmstudio" && !apiKey && !serverKey) {
      serverKey = "lm-studio";
    }

    let effectiveKey = apiKey || serverKey;
    let keySource: "client" | "server-env" | "server-env-fallback" | "none" = apiKey
      ? "client"
      : serverKey
        ? "server-env"
        : "none";

    if (
      allowServerKeys &&
      serverKey &&
      apiKey &&
      apiKey !== serverKey &&
      provider === "deepseek"
    ) {
      const dsBase = process.env.DEEPSEEK_BASE_URL || providerDef?.baseURL || "https://api.deepseek.com";
      const clientKeyOk = await isDeepSeekKeyValid(dsBase, apiKey);
      if (!clientKeyOk) {
        console.warn("[chat] client API key rejected (401/403); falling back to server .env.local key");
        effectiveKey = serverKey;
        keySource = "server-env-fallback";
      }
    }

    console.log(
      `[chat] executing chat -> provider="${provider}" (${providerDef?.name ?? provider}), modelId="${modelId}", thinking=${thinkingEnabled}, key=${effectiveKey ? `[present len=${effectiveKey.length}]` : "[EMPTY]"} (source: ${keySource})`,
    );

    if (!effectiveKey) {
      const providerLabel = providerDef?.label || providerDef?.name || provider;
      const envHintVi = envVarName ? ` hoặc cấu hình ${envVarName} trong file .env.local` : "";
      const envHintEn = envVarName ? ` or set ${envVarName} in .env.local` : "";
      return Response.json(
        {
          error: isVi
            ? `Thiếu API Key cho provider "${providerLabel}". Vui lòng mở Cài đặt (Settings) để nhập API Key${envHintVi}.`
            : `Missing API Key for provider "${providerLabel}". Open Settings to enter an API Key${envHintEn}.`,
          code: "API_KEY_REQUIRED",
          hint: isVi
            ? `Mở Cài đặt -> chọn provider "${providerLabel}" -> nhập API Key.`
            : `Open Settings -> select "${providerLabel}" -> enter API Key.`,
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
            const sourceHintVi =
              keySource === "client"
                ? "Key đang dùng được lưu trong Cài đặt trình duyệt (Settings). Hãy kiểm tra hoặc xóa để dùng key từ .env.local."
                : "Hãy kiểm tra lại key trong Cài đặt (Settings) hoặc file .env.local.";
            const sourceHintEn =
              keySource === "client"
                ? "Using the key saved in browser Settings — clear or update it to use .env.local."
                : "Check your API Key in Settings or .env.local.";
            return isVi
              ? `[Lỗi Xác Thực 401] API Key không hợp lệ hoặc đã hết hạn cho provider "${providerLabel}". ${sourceHintVi}`
              : `[Auth Error 401] Invalid or expired API Key for "${providerLabel}". ${sourceHintEn}`;
          }

          if (
            rawMsg.toLowerCase().includes("context size") ||
            rawMsg.toLowerCase().includes("context length") ||
            rawMsg.toLowerCase().includes("exceeds the available context") ||
            rawMsg.toLowerCase().includes("too many tokens")
          ) {
            return isVi
              ? `[Lỗi Context Size trong LM Studio] Request vượt quá Context Size hiện tại của mô hình (${rawMsg}).\n👉 Cách khắc phục: Trong LM Studio -> Model Settings -> Tăng Context Length (n_ctx) lên 16384 hoặc 32768 tokens rồi Reload lại model.`
              : `[LM Studio Context Size Error] Request exceeds the model's context length (${rawMsg}). Open LM Studio -> Model Settings -> increase Context Length (n_ctx) to 16384 or 32768 and reload.`;
          }

          if (
            rawMsg.includes("Invalid type for 'input'") ||
            rawMsg.includes("invalid_union")
          ) {
            return isVi
              ? `[Lỗi Định Dạng LM Studio] LM Studio từ chối định dạng input (${rawMsg}).\n👉 Cách khắc phục: Đảm bảo bạn đang nạp một Chat LLM (vd: Qwen2.5-Instruct, Llama-3.1-Instruct) và thử tạo đoạn chat mới.`
              : `[LM Studio Format Error] LM Studio rejected the input payload (${rawMsg}). Make sure a Chat LLM is loaded and try starting a new chat.`;
          }

          return rawMsg || (isVi ? "Đã xảy ra lỗi." : "An error occurred.");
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
        hint: isVi
          ? `Kiểm tra lại API key, Endpoint URL và Model ID "${modelId}" cho provider "${provider}".`
          : `Verify API key, Endpoint URL, and Model ID "${modelId}" for provider "${provider}".`,
      },
      { status: 502 },
    );
  }
}

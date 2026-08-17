/**
 * Multi-provider model registry.
 *
 * Supported providers with curated model lists. Each provider can optionally
 * auto-fetch latest models via its own API, falling back to the curated list.
 *
 * API key storage: localStorage (client-side) + sent as header to chat API.
 * NEVER stored server-side in plaintext.
 */

// ── Provider definitions ────────────────────────────────────────

export type ProviderId =
  | "deepseek"
  | "openai"
  | "anthropic"
  | "google"
  | "xai"
  | "moonshot"
  | "zhipu"
  | "minimax"
  | "qwen"
  | "lmstudio";

export type ModelInfo = {
  id: string;
  name: string;
  /** Whether this model supports reasoning/thinking */
  reasoning?: boolean;
  /** Whether this model supports tool calling */
  tools?: boolean;
};

export type ProviderDef = {
  id: ProviderId;
  name: string;
  /** Human-readable label */
  label: string;
  /** Base URL for OpenAI-compatible API */
  baseURL: string;
  /** Env var name for API key */
  envKey: string;
  /** Default model when none selected */
  defaultModel: string;
  /** Curated model list (fallback) */
  models: ModelInfo[];
  /** API endpoint for listing models (optional, for auto-discovery) */
  modelsEndpoint?: string;
  /** Color accent for UI badge */
  accent: string;
  /** Whether this provider supports reasoning/thinking */
  supportsReasoning: boolean;
};

export const PROVIDERS: Record<ProviderId, ProviderDef> = {
  deepseek: {
    id: "deepseek",
    name: "DeepSeek",
    label: "DeepSeek",
    baseURL: "https://api.deepseek.com",
    envKey: "DEEPSEEK_API_KEY",
    // Source: https://api-docs.deepseek.com/quick_start/pricing
    defaultModel: "deepseek-v4-pro",
    models: [
      { id: "deepseek-v4-pro", name: "DeepSeek V4 Pro", reasoning: true, tools: true },
      { id: "deepseek-v4-flash", name: "DeepSeek V4 Flash", reasoning: true, tools: true },
      { id: "deepseek-chat", name: "DeepSeek V3 (Chat)", reasoning: false, tools: true },
      { id: "deepseek-reasoner", name: "DeepSeek R1 (Reasoner)", reasoning: true, tools: true },
    ],
    accent: "#4F46E5",
    supportsReasoning: true,
  },
  openai: {
    id: "openai",
    name: "OpenAI",
    label: "ChatGPT",
    baseURL: "https://api.openai.com/v1",
    envKey: "OPENAI_API_KEY",
    // Source: https://platform.openai.com/docs/models
    defaultModel: "gpt-5.6-sol",
    models: [
      { id: "gpt-5.6-sol", name: "GPT-5.6 Sol", reasoning: true, tools: true },
      { id: "gpt-5.6-terra", name: "GPT-5.6 Terra", reasoning: true, tools: true },
      { id: "gpt-5.6-luna", name: "GPT-5.6 Luna", reasoning: false, tools: true },
      { id: "gpt-5.5", name: "GPT-5.5", reasoning: true, tools: true },
      { id: "gpt-5.4", name: "GPT-5.4", reasoning: true, tools: true },
      { id: "gpt-5.4-mini", name: "GPT-5.4 Mini", reasoning: false, tools: true },
      { id: "gpt-4o", name: "GPT-4o", reasoning: false, tools: true },
      { id: "gpt-4o-mini", name: "GPT-4o Mini", reasoning: false, tools: true },
      { id: "o3", name: "o3", reasoning: true, tools: true },
      { id: "o3-mini", name: "o3-mini", reasoning: true, tools: true },
      { id: "o4-mini", name: "o4-mini", reasoning: true, tools: true },
    ],
    modelsEndpoint: "https://api.openai.com/v1/models",
    accent: "#10A37F",
    supportsReasoning: true,
  },
  anthropic: {
    id: "anthropic",
    name: "Anthropic",
    label: "Claude",
    baseURL: "https://api.anthropic.com/v1",
    envKey: "ANTHROPIC_API_KEY",
    // Source: https://docs.anthropic.com/en/docs/about-claude/models
    defaultModel: "claude-sonnet-5-20250630",
    models: [
      { id: "claude-fable-5-20250609", name: "Claude Fable 5", reasoning: true, tools: true },
      { id: "claude-opus-5-20260724", name: "Claude Opus 5", reasoning: true, tools: true },
      { id: "claude-sonnet-5-20250630", name: "Claude Sonnet 5", reasoning: true, tools: true },
      { id: "claude-opus-4-20250514", name: "Claude Opus 4", reasoning: true, tools: true },
      { id: "claude-3-7-sonnet-20250219", name: "Claude 3.7 Sonnet", reasoning: true, tools: true },
      { id: "claude-3-5-sonnet-20241022", name: "Claude 3.5 Sonnet", reasoning: false, tools: true },
      { id: "claude-3-5-haiku-20241022", name: "Claude 3.5 Haiku", reasoning: false, tools: true },
    ],
    accent: "#D97757",
    supportsReasoning: true,
  },
  google: {
    id: "google",
    name: "Google",
    label: "Gemini",
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai",
    envKey: "GEMINI_API_KEY",
    // Source: https://ai.google.dev/gemini-api/docs/models
    defaultModel: "gemini-3.6-flash",
    models: [
      { id: "gemini-3.6-flash", name: "Gemini 3.6 Flash", reasoning: true, tools: true },
      { id: "gemini-3.5-flash", name: "Gemini 3.5 Flash", reasoning: true, tools: true },
      { id: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash Lite", reasoning: false, tools: true },
      { id: "gemini-3.1-pro-preview", name: "Gemini 3.1 Pro (Preview)", reasoning: true, tools: true },
      { id: "gemini-2.5-pro", name: "Gemini 2.5 Pro", reasoning: true, tools: true },
      { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash", reasoning: true, tools: true },
      { id: "gemini-2.5-flash-lite", name: "Gemini 2.5 Flash Lite", reasoning: false, tools: true },
    ],
    accent: "#4285F4",
    supportsReasoning: true,
  },
  xai: {
    id: "xai",
    name: "xAI",
    label: "Grok",
    baseURL: "https://api.x.ai/v1",
    envKey: "XAI_API_KEY",
    // Source: https://docs.x.ai/docs/models
    defaultModel: "grok-4.5",
    models: [
      { id: "grok-4.5", name: "Grok 4.5", reasoning: true, tools: true },
      { id: "grok-4.3", name: "Grok 4.3", reasoning: true, tools: true },
      { id: "grok-4.1-fast", name: "Grok 4.1 Fast", reasoning: false, tools: true },
      { id: "grok-code-fast-1", name: "Grok Code Fast", reasoning: true, tools: true },
      { id: "grok-3", name: "Grok 3", reasoning: true, tools: true },
      { id: "grok-3-mini", name: "Grok 3 Mini", reasoning: true, tools: true },
    ],
    accent: "#1DA1F2",
    supportsReasoning: true,
  },
  moonshot: {
    id: "moonshot",
    name: "Moonshot",
    label: "Kimi",
    baseURL: "https://api.moonshot.cn/v1",
    envKey: "MOONSHOT_API_KEY",
    defaultModel: "kimi-k3",
    models: [
      { id: "kimi-k3", name: "Kimi K3", reasoning: true, tools: true },
      { id: "kimi-k2.7-code", name: "Kimi K2.7 Code", reasoning: false, tools: true },
      { id: "kimi-k2.6", name: "Kimi K2.6", reasoning: true, tools: true },
      { id: "kimi-thinking-preview", name: "Kimi Thinking Preview", reasoning: true, tools: true },
      { id: "moonshot-v1-auto", name: "Kimi Auto", reasoning: false, tools: true },
    ],
    accent: "#6C5CE7",
    supportsReasoning: true,
  },
  zhipu: {
    id: "zhipu",
    name: "Zhipu AI",
    label: "GLM",
    baseURL: "https://open.bigmodel.cn/api/paas/v4",
    envKey: "ZHIPU_API_KEY",
    defaultModel: "glm-5.2",
    models: [
      { id: "glm-5.2", name: "GLM-5.2", reasoning: true, tools: true },
      { id: "glm-5.1", name: "GLM-5.1", reasoning: true, tools: true },
      { id: "glm-5", name: "GLM-5", reasoning: true, tools: true },
      { id: "glm-5-turbo", name: "GLM-5 Turbo", reasoning: true, tools: true },
      { id: "glm-4.7", name: "GLM-4.7", reasoning: false, tools: true },
      { id: "glm-4.7-flash", name: "GLM-4.7 Flash", reasoning: false, tools: true },
      { id: "glm-4.5", name: "GLM-4.5", reasoning: false, tools: true },
      { id: "glm-4.5-air", name: "GLM-4.5 Air", reasoning: false, tools: true },
    ],
    accent: "#3859FF",
    supportsReasoning: true,
  },
  minimax: {
    id: "minimax",
    name: "MiniMax",
    label: "MiniMax",
    baseURL: "https://api.minimax.chat/v1",
    envKey: "MINIMAX_API_KEY",
    defaultModel: "MiniMax-M3",
    models: [
      { id: "MiniMax-M3", name: "MiniMax M3", reasoning: true, tools: true },
      { id: "MiniMax-M2.7", name: "MiniMax M2.7", reasoning: true, tools: true },
      { id: "MiniMax-M2.5", name: "MiniMax M2.5", reasoning: true, tools: true },
      { id: "MiniMax-M2.1", name: "MiniMax M2.1", reasoning: true, tools: true },
      { id: "MiniMax-M2", name: "MiniMax M2", reasoning: true, tools: true },
    ],
    accent: "#F97316",
    supportsReasoning: true,
  },
  qwen: {
    id: "qwen",
    name: "Qwen Cloud",
    label: "Qwen Cloud",
    baseURL: "https://token-plan.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1",
    envKey: "QWEN_API_KEY",
    defaultModel: "qwen3.8-max",
    models: [
      { id: "qwen3.8-max", name: "qwen3.8-max", reasoning: true, tools: true },
      { id: "qwen3.7-max", name: "qwen3.7-max", reasoning: true, tools: true },
      { id: "qwen3.7-plus", name: "qwen3.7-plus", reasoning: true, tools: true },
      { id: "qwen3.6-flash", name: "qwen3.6-flash", reasoning: true, tools: true },
      { id: "glm-5.2", name: "glm-5.2", reasoning: true, tools: true },
      { id: "deepseek-v4-pro", name: "deepseek-v4-pro", reasoning: true, tools: true },
      { id: "deepseek-v4-flash-0731", name: "deepseek-v4-flash-0731", reasoning: true, tools: true },
    ],
    modelsEndpoint: "https://token-plan.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1/models",
    accent: "#0284C7",
    supportsReasoning: true,
  },
  lmstudio: {
    id: "lmstudio",
    name: "LM Studio",
    label: "LM Studio",
    baseURL: process.env.LMSTUDIO_BASE_URL || "http://localhost:1234/v1",
    envKey: "LMSTUDIO_API_KEY",
    defaultModel: "local-model",
    models: [],
    modelsEndpoint: process.env.LMSTUDIO_BASE_URL
      ? `${process.env.LMSTUDIO_BASE_URL.replace(/\/v1\/?$/, "")}/v1/models`
      : "http://localhost:1234/v1/models",
    accent: "#06B6D4",
    supportsReasoning: true,
  },
};

export const PROVIDER_IDS = Object.keys(PROVIDERS) as ProviderId[];

export function getProvider(id: ProviderId | string): ProviderDef | undefined {
  return PROVIDERS[id as ProviderId];
}

// ── Model fetching ──────────────────────────────────────────────

/**
 * Try to fetch latest models from a provider's models endpoint.
 * Falls back to curated list on failure.
 */
export async function fetchProviderModels(
  providerId: ProviderId,
  apiKey: string,
): Promise<ModelInfo[]> {
  const provider = PROVIDERS[providerId];
  if (!provider?.modelsEndpoint) return provider?.models ?? [];
  if (!apiKey && providerId !== "lmstudio") return provider?.models ?? [];

  try {
    // In browser, proxy through server route to prevent CORS / preflight issues on local servers
    if (typeof window !== "undefined") {
      const headers: Record<string, string> = {};
      if (apiKey) {
        headers.Authorization = `Bearer ${apiKey}`;
      }
      const res = await fetch(`/api/models?provider=${providerId}`, {
        headers,
        signal: AbortSignal.timeout(6000),
      });
      if (res.ok) {
        const json = (await res.json()) as { models?: ModelInfo[] };
        if (Array.isArray(json.models)) {
          return json.models;
        }
      }
    }

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }

    const res = await fetch(provider.modelsEndpoint, {
      headers,
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) return provider.models;

    const data = (await res.json()) as { data?: { id: string }[] };

    if (!Array.isArray(data.data)) return provider.models;

    // Filter to chat/language models, exclude embeddings/audio/etc.
    const chatModels = data.data
      .filter((m) => {
        const id = m.id.toLowerCase();
        return (
          !id.includes("embedding") &&
          !id.includes("audio") &&
          !id.includes("tts") &&
          !id.includes("whisper") &&
          !id.includes("dall-e") &&
          !id.includes("moderation") &&
          !id.includes("babbage") &&
          !id.includes("davinci")
        );
      })
      .map((m) => ({
        id: m.id,
        name: m.id,
        reasoning: false,
        tools: true,
      }))
      .slice(0, 30);

    return chatModels.length > 0 ? chatModels : provider.models;
  } catch {
    return provider.models;
  }
}

// ── Client-side API key management ──────────────────────────────

const API_KEYS_KEY = "chat-lab:api-keys";

export type ApiKeys = Partial<Record<ProviderId, string>>;

export function loadApiKeys(): ApiKeys {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(API_KEYS_KEY);
    return raw ? (JSON.parse(raw) as ApiKeys) : {};
  } catch {
    return {};
  }
}

export function saveApiKeys(keys: ApiKeys) {
  try {
    localStorage.setItem(API_KEYS_KEY, JSON.stringify(keys));
  } catch {
    /* ignore */
  }
}

export function clearApiKeys() {
  try {
    localStorage.removeItem(API_KEYS_KEY);
  } catch {
    /* ignore */
  }
}

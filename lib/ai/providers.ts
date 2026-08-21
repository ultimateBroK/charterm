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

export type ProviderId = "deepseek" | "lmstudio";

export type ModelInfo = {
  id: string;
  name: string;
  /** Whether this model supports reasoning/thinking */
  reasoning?: boolean;
  /** Whether this model supports tool calling */
  tools?: boolean;
  /** Whether this model supports image / vision input */
  vision?: boolean;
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
    defaultModel: "deepseek-v4-flash",
    models: [
      { id: "deepseek-v4-flash", name: "DeepSeek V4 Flash", reasoning: true, tools: true },
      { id: "deepseek-v4-flash-vision-exp", name: "DeepSeek V4 Flash Vision (Exp)", reasoning: true, tools: true, vision: true },
      { id: "deepseek-v4-pro", name: "DeepSeek V4 Pro", reasoning: true, tools: true },
    ],
    accent: "#4F46E5",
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
    const keysFromApiKeys = raw ? (JSON.parse(raw) as ApiKeys) : {};

    // Fallback: also check if stored in chat-lab:settings
    const rawSettings = localStorage.getItem("chat-lab:settings");
    const parsedSettings = rawSettings ? JSON.parse(rawSettings) : null;
    const keysFromSettings =
      parsedSettings?.apiKeys && typeof parsedSettings.apiKeys === "object"
        ? (parsedSettings.apiKeys as ApiKeys)
        : {};

    return { ...keysFromSettings, ...keysFromApiKeys };
  } catch {
    return {};
  }
}

export function saveApiKeys(keys: ApiKeys) {
  if (typeof window === "undefined") return;
  try {
    if (!keys || typeof keys !== "object") return;
    const existing = loadApiKeys();
    const merged = { ...existing };
    for (const [k, v] of Object.entries(keys)) {
      if (typeof v === "string" && v.trim().length > 0) {
        merged[k as ProviderId] = v.trim();
      }
    }
    localStorage.setItem(API_KEYS_KEY, JSON.stringify(merged));
  } catch {
    /* ignore */
  }
}

export function deleteApiKey(providerId: ProviderId) {
  if (typeof window === "undefined") return;
  try {
    const existing = loadApiKeys();
    delete existing[providerId];
    localStorage.setItem(API_KEYS_KEY, JSON.stringify(existing));
  } catch {
    /* ignore */
  }
}

export function clearApiKeys() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(API_KEYS_KEY);
  } catch {
    /* ignore */
  }
}

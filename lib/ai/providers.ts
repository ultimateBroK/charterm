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

export type ProviderId = "deepseek" | "google";

export type ModelInfo = {
  id: string;
  name: string;
  /** Whether this model supports reasoning/thinking */
  reasoning?: boolean;
  /** Whether this model supports tool calling */
  tools?: boolean;
  /** Whether this model supports image / vision input */
  vision?: boolean;
  /** Maximum context window in tokens */
  contextWindow?: number;
  /** Optional short description for model pickers */
  description?: string;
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
    defaultModel: "deepseek-flash",
    models: [
      {
        id: "deepseek-flash",
        name: "DeepSeek Flash",
        reasoning: true,
        tools: true,
        vision: true,
        contextWindow: 1_000_000,
      },
    ],
    accent: "#4F46E5",
    supportsReasoning: true,
  },
  google: {
    id: "google",
    name: "Google AI Studio",
    label: "Google AI Studio",
    baseURL:
      (typeof process !== "undefined"
        ? process.env?.GEMINI_BASE_URL
        : undefined) || "https://generativelanguage.googleapis.com/v1beta/openai",
    envKey: "GEMINI_API_KEY",
    // Source: https://aistudio.google.com/docs
    defaultModel: "gemini-4-hydrogen",
    models: [
      {
        id: "gemini-helium",
        name: "Gemini Helium",
        reasoning: true,
        tools: true,
        vision: true,
        contextWindow: 1_048_576,
      },
      {
        id: "gemini-4-hydrogen",
        name: "Gemini 4 Hydrogen",
        reasoning: true,
        tools: true,
        vision: true,
        contextWindow: 1_048_576,
      },
      {
        id: "gemini-4-neon",
        name: "Gemini 4 Neon",
        reasoning: true,
        tools: true,
        vision: true,
        contextWindow: 1_048_576,
      },
      {
        id: "gemini-4-carbon",
        name: "Gemini 4 Carbon",
        reasoning: true,
        tools: true,
        vision: true,
        contextWindow: 1_048_576,
      },
      {
        id: "gemini-3.8-flash",
        name: "Gemini 3.8 Flash",
        reasoning: true,
        tools: true,
        vision: true,
        contextWindow: 1_048_576,
      },
      {
        id: "gemini-3.1-flash-lite",
        name: "Gemini 3.1 Flash-Lite",
        reasoning: true,
        tools: true,
        vision: true,
        contextWindow: 1_048_576,
      },
    ],
    modelsEndpoint: `${(
      (typeof process !== "undefined" ? process.env?.GEMINI_BASE_URL : undefined) ||
      "https://generativelanguage.googleapis.com/v1beta/openai"
    ).replace(/\/+$/, "")}/models`,
    accent: "#4285F4",
    supportsReasoning: true,
  },
};

export const PROVIDER_IDS = Object.keys(PROVIDERS) as ProviderId[];

export function getProvider(id: ProviderId | string): ProviderDef | undefined {
  return PROVIDERS[id as ProviderId];
}

export function isModelVisionCapable(
  providerId: ProviderId,
  modelId: string,
): boolean {
  const curated = PROVIDERS[providerId]?.models.find((m) => m.id === modelId);
  if (curated && typeof curated.vision === "boolean") {
    return curated.vision;
  }
  const lower = modelId?.toLowerCase() ?? "";
  return Boolean(
    lower &&
      (lower.includes("vision") ||
        lower.includes("vl") ||
        lower.includes("multimodal") ||
        lower.startsWith("gemini")),
  );
}

export function getModelContextWindow(
  providerId: ProviderId,
  modelId: string,
): number {
  const curated = PROVIDERS[providerId]?.models.find((m) => m.id === modelId);
  if (curated?.contextWindow) {
    return curated.contextWindow;
  }
  return providerId === "google" ? 1_048_576 : 1_000_000;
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

  try {
    // In browser, proxy through server route so server env keys work and CORS is avoided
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
        if (Array.isArray(json.models) && json.models.length > 0) {
          return json.models;
        }
      }
      return provider.models;
    }

    if (!apiKey) return provider.models;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    };

    const res = await fetch(provider.modelsEndpoint, {
      headers,
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) return provider.models;

    const data = (await res.json()) as { data?: { id: string }[] };

    if (!Array.isArray(data.data)) return provider.models;

    // Filter to chat/language models, exclude embeddings/audio/image/video generators.
    const chatModels = data.data
      .map((m) => m.id.replace(/^models\//, ""))
      .filter((id) => {
        const lower = id.toLowerCase();
        const isExcluded =
          lower.includes("embedding") ||
          lower.includes("audio") ||
          lower.includes("tts") ||
          lower.includes("whisper") ||
          lower.includes("dall-e") ||
          lower.includes("moderation") ||
          lower.includes("imagen") ||
          lower.includes("veo") ||
          lower.includes("aqa") ||
          lower.includes("lyria") ||
          lower.includes("robotics") ||
          lower.includes("live") ||
          lower.includes("transcribe") ||
          lower.includes("image");
        if (isExcluded) return false;
        if (providerId === "google") {
          return lower.startsWith("gemini") || lower.startsWith("gemma");
        }
        return true;
      })
      .map((id) => {
        const lower = id.toLowerCase();
        const isReasoning =
          lower.startsWith("gemini-helium") ||
          lower.startsWith("gemini-4") ||
          lower.startsWith("gemini-3") ||
          lower.startsWith("gemini-2.5") ||
          lower.includes("thinking");
        const isVision =
          lower.startsWith("gemini") ||
          lower.includes("vision") ||
          lower.includes("vl") ||
          lower.includes("multimodal");
        return {
          id,
          name: id,
          reasoning: isReasoning,
          tools: true,
          ...(isVision ? { vision: true } : {}),
          ...(providerId === "google" ? { contextWindow: 1_048_576 } : {}),
        };
      })
      .slice(0, 50);

    return chatModels.length > 0 ? chatModels : provider.models;
  } catch {
    return provider.models;
  }
}

// ── Client-side API key management ──────────────────────────────

const API_KEYS_KEY = "charterm:api-keys";
const LEGACY_API_KEYS_KEY = "chat-lab:api-keys";

export type ApiKeys = Partial<Record<ProviderId, string>>;

function readEmbeddedApiKeys(settingsKey: string): ApiKeys {
  try {
    const rawSettings = localStorage.getItem(settingsKey);
    const parsedSettings = rawSettings ? JSON.parse(rawSettings) : null;
    return parsedSettings?.apiKeys && typeof parsedSettings.apiKeys === "object"
      ? (parsedSettings.apiKeys as ApiKeys)
      : {};
  } catch {
    return {};
  }
}

export function loadApiKeys(): ApiKeys {
  if (typeof window === "undefined") return {};
  try {
    const legacyRaw = localStorage.getItem(LEGACY_API_KEYS_KEY);
    const legacyKeys = legacyRaw ? (JSON.parse(legacyRaw) as ApiKeys) : {};
    const raw = localStorage.getItem(API_KEYS_KEY);
    const keysFromApiKeys = raw ? (JSON.parse(raw) as ApiKeys) : {};

    const keysFromLegacySettings = readEmbeddedApiKeys("chat-lab:settings");
    const keysFromSettings = readEmbeddedApiKeys("charterm:settings");

    return {
      ...keysFromLegacySettings,
      ...legacyKeys,
      ...keysFromSettings,
      ...keysFromApiKeys,
    };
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

function stripEmbeddedApiKey(settingsKey: string, providerId?: ProviderId) {
  try {
    const raw = localStorage.getItem(settingsKey);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || !parsed.apiKeys || typeof parsed.apiKeys !== "object") {
      return;
    }
    if (providerId) {
      const nextKeys = { ...(parsed.apiKeys as Record<string, unknown>) };
      if (!(providerId in nextKeys)) return;
      delete nextKeys[providerId];
      localStorage.setItem(settingsKey, JSON.stringify({ ...parsed, apiKeys: nextKeys }));
    } else {
      const { apiKeys: _, ...rest } = parsed;
      localStorage.setItem(settingsKey, JSON.stringify(rest));
    }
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
    const legacyRaw = localStorage.getItem(LEGACY_API_KEYS_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as ApiKeys;
      delete legacy[providerId];
      localStorage.setItem(LEGACY_API_KEYS_KEY, JSON.stringify(legacy));
    }
    stripEmbeddedApiKey("charterm:settings", providerId);
    stripEmbeddedApiKey("chat-lab:settings", providerId);
  } catch {
    /* ignore */
  }
}

export function clearApiKeys() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(API_KEYS_KEY);
    localStorage.removeItem(LEGACY_API_KEYS_KEY);
    stripEmbeddedApiKey("charterm:settings");
    stripEmbeddedApiKey("chat-lab:settings");
  } catch {
    /* ignore */
  }
}

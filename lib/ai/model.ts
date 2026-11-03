import { createDeepSeek } from "@ai-sdk/deepseek";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";

import { getProvider, type ProviderId } from "./providers";

/**
 * Create a language model instance from a provider ID and API key.
 * Uses @ai-sdk/deepseek and @ai-sdk/openai (with compatible mode for others).
 *
 * Providers without @ai-sdk packages (Anthropic/Google/xAI/Kimi/GLM/MiniMax/Custom)
 * use the OpenAI-compatible client via @ai-sdk/openai.
 */

export function getModel(
  providerId: ProviderId,
  modelId: string,
  apiKey: string,
): LanguageModel {
  const key = apiKey || "";
  const provider = getProvider(providerId);
  const targetModelId =
    modelId?.trim() ||
    provider?.defaultModel ||
    (providerId === "deepseek" ? DEEPSEEK_MODEL : "deepseek-flash");

  switch (providerId) {
    case "deepseek": {
      const ds = createDeepSeek({
        apiKey: key || process.env.DEEPSEEK_API_KEY || "",
        baseURL: process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com",
      });
      return ds(targetModelId);
    }

    case "lmstudio":
      return createOpenAI({
        apiKey: key || process.env.LMSTUDIO_API_KEY || "lm-studio",
        baseURL: process.env.LMSTUDIO_BASE_URL || "http://localhost:1234/v1",
      })(targetModelId || "local-model");

    default:
      throw new Error(`Unknown provider: ${providerId}`);
  }
}

// ── Legacy compat ──────────────────────────────────────────────

export const deepSeek = createDeepSeek({
  apiKey: process.env.DEEPSEEK_API_KEY ?? "",
  baseURL: process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com",
});

export const DEEPSEEK_MODEL =
  process.env.DEEPSEEK_MODEL ?? "deepseek-flash";

export function getChatModel() {
  return deepSeek(DEEPSEEK_MODEL);
}

/**
 * Canonical DeepSeek API reasoning effort values.
 * Reference: https://api-docs.deepseek.com/guides/thinking_mode
 */
export type CanonicalReasoningEffort = "low" | "high" | "max";

/**
 * Extended effort inputs mapped per DeepSeek Thinking Mode documentation:
 * - minimal -> low
 * - low     -> low
 * - medium  -> high
 * - high    -> high
 * - xhigh   -> high
 * - max     -> max
 * - ultra   -> max
 */
export type ReasoningEffort =
  | CanonicalReasoningEffort
  | "minimal"
  | "medium"
  | "xhigh"
  | "ultra";

export const DEEPSEEK_REASONING_EFFORT_MAP: Record<string, CanonicalReasoningEffort> = {
  minimal: "low",
  low: "low",
  medium: "high",
  high: "high",
  xhigh: "high",
  max: "max",
  ultra: "max",
};

/**
 * Default reasoning effort according to DeepSeek documentation:
 * "Thinking mode is enabled by default, with the default effort being high"
 */
export const DEFAULT_REASONING_EFFORT: CanonicalReasoningEffort = "high";

export function getReasoningEffort(
  override?: string | null,
): CanonicalReasoningEffort {
  const raw = (
    override ??
    process.env.DEEPSEEK_REASONING_EFFORT ??
    DEFAULT_REASONING_EFFORT
  )
    .toLowerCase()
    .trim();
  return DEEPSEEK_REASONING_EFFORT_MAP[raw] ?? DEFAULT_REASONING_EFFORT;
}

export function getDeepSeekProviderOptions(thinkingEnabled: boolean) {
  const effort = getReasoningEffort();
  return {
    deepseek: {
      thinking: {
        type: thinkingEnabled ? ("enabled" as const) : ("disabled" as const),
      },
      ...(thinkingEnabled ? { reasoningEffort: effort } : {}),
    },
  };
}

/**
 * Get provider-specific options.
 * Only DeepSeek has dedicated provider options via @ai-sdk.
 * Others use OpenAI-compat which doesn't support thinking natively.
 */
export function getProviderOptions(
  providerId: ProviderId,
  thinkingEnabled: boolean,
): Record<string, unknown> | undefined {
  const provider = getProvider(providerId);
  if (!provider?.supportsReasoning) return undefined;

  // Only DeepSeek has dedicated @ai-sdk thinking support
  if (providerId === "deepseek") {
    return getDeepSeekProviderOptions(thinkingEnabled);
  }

  return undefined;
}

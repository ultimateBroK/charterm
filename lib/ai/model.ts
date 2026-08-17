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
    (providerId === "deepseek" ? DEEPSEEK_MODEL : "deepseek-v4-flash");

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
  process.env.DEEPSEEK_MODEL ?? "deepseek-v4-flash";

export function getChatModel() {
  return deepSeek(DEEPSEEK_MODEL);
}

export type ReasoningEffort = "low" | "medium" | "high" | "xhigh" | "max";

const EFFORT_VALUES = new Set<ReasoningEffort>([
  "low", "medium", "high", "xhigh", "max",
]);

export const DEFAULT_REASONING_EFFORT: ReasoningEffort = "max";

export function getReasoningEffort(
  override?: string | null,
): ReasoningEffort {
  const raw = (
    override ??
    process.env.DEEPSEEK_REASONING_EFFORT ??
    DEFAULT_REASONING_EFFORT
  )
    .toLowerCase()
    .trim();
  if (EFFORT_VALUES.has(raw as ReasoningEffort)) {
    return raw as ReasoningEffort;
  }
  return DEFAULT_REASONING_EFFORT;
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
  if (!provider?.supportsReasoning || !thinkingEnabled) return undefined;

  const effort = getReasoningEffort();

  // Only DeepSeek has dedicated @ai-sdk thinking support
  if (providerId === "deepseek") {
    return {
      deepseek: {
        thinking: { type: "enabled" as const },
        reasoningEffort: effort,
      },
    };
  }

  return undefined;
}

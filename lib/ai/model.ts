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
  customEndpoint?: string,
): LanguageModel {
  const key = apiKey || "";
  const endpoint = customEndpoint?.trim();

  // If a customEndpoint is provided, route through OpenAI-compatible client
  if (endpoint) {
    return createOpenAI({
      apiKey: key || process.env.CUSTOM_API_KEY || process.env.QWEN_API_KEY || process.env.ALIYUN_API_KEY || "",
      baseURL: endpoint,
    })(modelId || "custom-model");
  }

  switch (providerId) {
    case "deepseek": {
      const ds = createDeepSeek({
        apiKey: key || process.env.DEEPSEEK_API_KEY || "",
        baseURL: process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com",
      });
      return ds(modelId || "deepseek-chat");
    }

    case "openai":
      return createOpenAI({
        apiKey: key || process.env.OPENAI_API_KEY || "",
      })(modelId || "gpt-4o");

    // All other providers use OpenAI-compatible client
    case "anthropic":
      return createOpenAI({
        apiKey: key || process.env.ANTHROPIC_API_KEY || "",
        baseURL: "https://api.anthropic.com/v1",
      })(modelId || "claude-sonnet-4-20250514");

    case "google":
      return createOpenAI({
        apiKey: key || process.env.GEMINI_API_KEY || "",
        baseURL: "https://generativelanguage.googleapis.com/v1beta/openai",
      })(modelId || "gemini-3.6-flash");

    case "xai":
      return createOpenAI({
        apiKey: key || process.env.XAI_API_KEY || "",
        baseURL: "https://api.x.ai/v1",
      })(modelId || "grok-3");

    case "moonshot":
      return createOpenAI({
        apiKey: key || process.env.MOONSHOT_API_KEY || "",
        baseURL: "https://api.moonshot.cn/v1",
      })(modelId || "kimi-k3");

    case "zhipu":
      return createOpenAI({
        apiKey: key || process.env.ZHIPU_API_KEY || "",
        baseURL: "https://open.bigmodel.cn/api/paas/v4",
      })(modelId || "glm-5.2");

    case "minimax":
      return createOpenAI({
        apiKey: key || process.env.MINIMAX_API_KEY || "",
        baseURL: "https://api.minimax.chat/v1",
      })(modelId || "MiniMax-M3");

    case "qwen":
      return createOpenAI({
        apiKey: key || process.env.QWEN_API_KEY || process.env.ALIYUN_API_KEY || "",
        baseURL: "https://token-plan.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1",
      })(modelId || "qwen3.8-max");

    case "custom": {
      const baseURL = process.env.CUSTOM_BASE_URL || "https://api.openai.com/v1";
      return createOpenAI({
        apiKey: key || process.env.CUSTOM_API_KEY || process.env.QWEN_API_KEY || process.env.ALIYUN_API_KEY || "",
        baseURL,
      })(modelId || "custom-model");
    }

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

import { createDeepSeek } from "@ai-sdk/deepseek";

/**
 * DeepSeek provider (latest @ai-sdk/deepseek).
 * Model: deepseek-v4-flash — cost-effective, tool-calling capable.
 * Default reasoning: thinking enabled + reasoningEffort max.
 *
 * @see https://api-docs.deepseek.com/
 * @see https://ai-sdk.dev/providers/ai-sdk-providers/deepseek
 */
export const deepSeek = createDeepSeek({
  apiKey: process.env.DEEPSEEK_API_KEY ?? "",
  baseURL: process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com",
});

export const DEEPSEEK_MODEL =
  process.env.DEEPSEEK_MODEL ?? "deepseek-v4-flash";

/** DeepSeek V4 thinking strength: low | medium | high | xhigh | max */
export type ReasoningEffort = "low" | "medium" | "high" | "xhigh" | "max";

const EFFORT_VALUES = new Set<ReasoningEffort>([
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
]);

export const DEFAULT_REASONING_EFFORT: ReasoningEffort = "max";

/**
 * Resolve reasoning effort from env (DEEPSEEK_REASONING_EFFORT).
 * Invalid values fall back to max.
 */
export function getReasoningEffort(
  override?: string | null,
): ReasoningEffort {
  const raw = (override ?? process.env.DEEPSEEK_REASONING_EFFORT ?? DEFAULT_REASONING_EFFORT)
    .toLowerCase()
    .trim();
  if (EFFORT_VALUES.has(raw as ReasoningEffort)) {
    return raw as ReasoningEffort;
  }
  return DEFAULT_REASONING_EFFORT;
}

export function getChatModel() {
  return deepSeek(DEEPSEEK_MODEL);
}

/**
 * Provider options for streamText / generateText.
 * When thinking is on: type=enabled + reasoningEffort (default max).
 * When off: type=disabled (effort ignored by API).
 */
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

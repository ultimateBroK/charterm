import { createDeepSeek } from "@ai-sdk/deepseek";

/**
 * DeepSeek provider (latest @ai-sdk/deepseek).
 * Model: deepseek-v4-flash — cost-effective, tool-calling capable.
 * @see https://api-docs.deepseek.com/
 * @see https://ai-sdk.dev/providers/ai-sdk-providers/deepseek
 */
export const deepSeek = createDeepSeek({
  apiKey: process.env.DEEPSEEK_API_KEY ?? "",
  baseURL: process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com",
});

export const DEEPSEEK_MODEL =
  process.env.DEEPSEEK_MODEL ?? "deepseek-v4-flash";

export function getChatModel() {
  return deepSeek(DEEPSEEK_MODEL);
}

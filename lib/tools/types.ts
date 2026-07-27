import { z } from "zod";

/**
 * Standard Envelope structure for all AI Tool outputs in chat-test.
 * Ensures consistent serialization for LLM modelBrief and Generative UI rendering.
 */
export interface ToolResultEnvelope<K extends string = string, T = unknown> {
  success: boolean;
  kind: K;
  symbol?: string;
  data: T;
  modelBrief: string;
  disclaimer?: string;
  errors?: string[];
  error?: string;
}

export const BaseEnvelopeSchema = z.object({
  success: z.boolean().default(true),
  kind: z.string(),
  symbol: z.string().optional(),
  modelBrief: z.string(),
  disclaimer: z.string().optional(),
  errors: z.array(z.string()).optional(),
  error: z.string().optional(),
});

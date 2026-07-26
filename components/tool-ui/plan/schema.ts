import { z } from "zod";
import { ToolUISurfaceSchema } from "../shared/schema";

export const StepStatusSchema = z.enum([
  "pending",
  "in_progress",
  "completed",
  "failed",
]);

export type StepStatus = z.infer<typeof StepStatusSchema>;

export const SerializablePlanStepSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
  status: StepStatusSchema.default("pending"),
  tool: z.string().optional(),
});

export type SerializablePlanStep = z.infer<typeof SerializablePlanStepSchema>;

export const SerializablePlanSchema = ToolUISurfaceSchema.extend({
  title: z.string().min(1),
  description: z.string().optional(),
  steps: z.array(SerializablePlanStepSchema).min(1),
  currentStepIndex: z.number().int().min(0).optional(),
});

export type SerializablePlan = z.infer<typeof SerializablePlanSchema>;

export function parseSerializablePlan(input: unknown): SerializablePlan {
  return SerializablePlanSchema.parse(input);
}

export function safeParseSerializablePlan(
  input: unknown,
): SerializablePlan | null {
  const result = SerializablePlanSchema.safeParse(input);
  return result.success ? result.data : null;
}

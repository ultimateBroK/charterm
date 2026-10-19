import { z } from "zod";
import { ToolUISurfaceSchema } from "../shared/schema";

export const StepStatusSchema = z.enum([
  "pending",
  "in_progress",
  "completed",
  "failed",
]);

export type StepStatus = z.infer<typeof StepStatusSchema>;

export const SerializablePlanStepSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().optional(),
    label: z.string().optional(),
    description: z.string().optional(),
    status: StepStatusSchema.default("pending"),
    tool: z.string().optional(),
  })
  .transform((step) => ({
    ...step,
    title: step.title || step.label || "Step",
  }));

export type SerializablePlanStep = z.infer<typeof SerializablePlanStepSchema>;

export const RawPlanSchema = ToolUISurfaceSchema.extend({
  title: z.string().min(1),
  description: z.string().optional(),
  steps: z.array(z.any()).optional(),
  todos: z.array(z.any()).optional(),
  currentStepIndex: z.number().int().min(0).optional(),
});

export const SerializablePlanSchema = ToolUISurfaceSchema.extend({
  title: z.string().min(1),
  description: z.string().optional(),
  steps: z.array(SerializablePlanStepSchema).min(1),
  currentStepIndex: z.number().int().min(0).optional(),
});

export type SerializablePlan = z.infer<typeof SerializablePlanSchema>;

export function parseSerializablePlan(input: unknown): SerializablePlan {
  const normalized = normalizePlanInput(input);
  return SerializablePlanSchema.parse(normalized);
}

export function safeParseSerializablePlan(
  input: unknown,
): SerializablePlan | null {
  try {
    const normalized = normalizePlanInput(input);
    const result = SerializablePlanSchema.safeParse(normalized);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

function normalizePlanInput(input: unknown): unknown {
  if (!input || typeof input !== "object") return input;
  const raw = input as Record<string, any>;
  const rawSteps = raw.steps || raw.todos;
  if (!Array.isArray(rawSteps)) return input;

  const normalizedSteps = rawSteps.map((s, idx) => {
    if (typeof s === "string") {
      return { id: `step-${idx + 1}`, title: s, status: "pending" };
    }
    if (s && typeof s === "object") {
      return {
        id: s.id || `step-${idx + 1}`,
        title: s.title || s.label || `Step ${idx + 1}`,
        description: s.description,
        status: s.status || "pending",
        tool: s.tool,
      };
    }
    return s;
  });

  return {
    ...raw,
    steps: normalizedSteps,
  };
}

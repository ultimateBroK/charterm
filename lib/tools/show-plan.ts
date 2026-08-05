import { tool, zodSchema } from "ai";
import { z } from "zod";
import { SerializablePlanSchema } from "@/components/tool-ui/plan/schema";

const InputSchema = z.object({
  id: z.string().optional().describe("Unique plan ID e.g. plan-xauusd-analysis"),
  title: z.string().describe("Plan title e.g. Luồng xử lý phân tích & tổng hợp tin tức"),
  description: z.string().optional().describe("Detailed plan description"),
  steps: z
    .array(
      z.object({
        id: z.string().describe("Step ID e.g. step-1"),
        title: z.string().describe("Step action title"),
        description: z.string().optional().describe("Step description"),
        status: z
          .enum(["pending", "in_progress", "completed", "failed"])
          .default("pending")
          .describe("Step status"),
        tool: z.string().optional().describe("Associated tool name if any"),
      }),
    )
    .min(1)
    .describe("List of workflow steps"),
});

export const showPlanTool = tool({
  description:
    "Displays a visual problem-solving workflow & step-by-step plan in the chat UI before executing tools for complex user questions.",
  inputSchema: zodSchema(InputSchema),
  outputSchema: zodSchema(SerializablePlanSchema),
  execute: async (args: z.infer<typeof InputSchema>) => {
    const { id, title, description, steps } = args;
    return {
      id: id || `plan-${Date.now()}`,
      title,
      description,
      steps: steps.map((s, idx) => ({
        id: s.id,
        title: s.title,
        description: s.description,
        status: s.tool === "show_plan" ? "completed" : (s.status || "pending"),
        tool: s.tool,
      })),
    };
  },
  toModelOutput: ({ output }) => {
    if (!output || typeof output !== "object") {
      return { type: "text", value: String(output ?? "Kế hoạch đã tạo") };
    }
    const p = output as { title?: string; steps?: Array<{ title: string }> };
    const stepTitles = p.steps?.map((s, i) => `${i + 1}. ${s.title}`).join("; ");
    const textVal = `Kế hoạch xử lý: ${p.title ?? "Flow"}. Các bước: ${stepTitles ?? ""}`;
    return {
      type: "text",
      value: textVal || "Kế hoạch đã tạo thành công",
    };
  },
});

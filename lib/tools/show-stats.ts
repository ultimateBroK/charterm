import { tool, zodSchema } from "ai";
import { z } from "zod";

import { SerializableStatsDisplaySchema } from "@/components/tool-ui/stats-display/schema";

/**
 * Demo tool: returns a StatsDisplay payload for tool-ui gallery testing.
 * Uses synthetic lab metrics (not live production telemetry).
 */
export const showStatsTool = tool({
  description:
    "Show a stats dashboard card with demo lab metrics (latency, tool calls, uptime). " +
    "Use when the user asks for stats, metrics, dashboard, or lab health numbers.",
  inputSchema: zodSchema(
    z.object({
      title: z
        .string()
        .optional()
        .describe("Optional title for the stats card"),
    }),
  ),
  outputSchema: zodSchema(SerializableStatsDisplaySchema),
  execute: async ({ title }) => {
    const now = Date.now();
    // Deterministic-ish demo series from timestamp
    const base = (now % 17) + 40;
    const spark = Array.from({ length: 12 }, (_, i) =>
      Math.round(base + Math.sin(i / 2) * 12 + (i % 3) * 2),
    );

    return {
      id: `stats-lab-${now}`,
      role: "information" as const,
      title: title ?? "Chat Lab metrics",
      description: "Synthetic demo stats for tool-ui StatsDisplay",
      stats: [
        {
          key: "latency",
          label: "Avg latency",
          value: spark[spark.length - 1] ?? 48,
          format: { kind: "number" as const, decimals: 0 },
          diff: { value: -0.08, decimals: 1, label: "vs yesterday", upIsPositive: false },
          sparkline: { data: spark, color: "var(--color-chart-1)" },
        },
        {
          key: "tool_calls",
          label: "Tool calls (24h)",
          value: 128 + (now % 40),
          format: { kind: "number" as const, compact: true },
          diff: { value: 0.12, decimals: 1, label: "growth", upIsPositive: true },
        },
        {
          key: "uptime",
          label: "Uptime",
          value: 0.997,
          format: { kind: "percent" as const, decimals: 1, basis: "fraction" as const },
        },
        {
          key: "model",
          label: "Model",
          value: "deepseek-v4-flash",
          format: { kind: "text" as const },
        },
      ],
    };
  },
});

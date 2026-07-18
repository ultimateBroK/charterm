import { tool, zodSchema } from "ai";
import { z } from "zod";

import { SerializableTerminalSchema } from "@/components/tool-ui/terminal/schema";

/**
 * Demo tool: returns a Terminal payload (mock command output) for tool-ui.
 * Does NOT execute real shell commands.
 */
export const runDemoCommandTool = tool({
  description:
    "Run a safe demo/mock terminal command and show the output in a terminal UI. " +
    "Use for health checks, demo commands, or when the user asks to run a command. " +
    "This does not execute real system commands.",
  inputSchema: zodSchema(
    z.object({
      command: z
        .string()
        .optional()
        .describe("Command label to display, e.g. 'lab health'"),
    }),
  ),
  outputSchema: zodSchema(SerializableTerminalSchema),
  execute: async ({ command }) => {
    const started = Date.now();
    const cmd = command?.trim() || "labctl health --json";
    // Simulated work
    await new Promise((r) => setTimeout(r, 120 + Math.floor(Math.random() * 80)));
    const durationMs = Date.now() - started;

    const stdout = [
      "chat-lab health check",
      "--------------------",
      "runtime: assistant-ui + ai-sdk v7",
      "model: deepseek-v4-flash",
      "tools: get_weather, show_stats, run_demo_command",
      "weather_provider: open-meteo",
      "status: ok",
      `checked_at: ${new Date().toISOString()}`,
    ].join("\n");

    return {
      id: `terminal-demo-${started}`,
      role: "information" as const,
      command: cmd,
      stdout,
      exitCode: 0,
      durationMs,
      cwd: "/workspace/chat-test",
      receipt: {
        outcome: "success" as const,
        summary: "Demo command finished successfully",
        at: new Date().toISOString(),
      },
    };
  },
});

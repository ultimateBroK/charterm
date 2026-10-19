"use client";

import type { Toolkit } from "@assistant-ui/react";

import { Terminal } from "@/components/tool-ui/terminal";
import { safeParseSerializableTerminal } from "@/components/tool-ui/terminal/schema";
import { DotMatrixLoader } from "@/components/ui/dot-matrix-loader";

function TerminalToolRender({
  result,
  status,
  args,
}: {
  result?: unknown;
  status?: { type: string };
  args?: { command?: string };
}) {
  if (status?.type === "running" || result == null) {
    return (
      <div className="my-2 flex items-center gap-3 rounded-xl border border-border/60 bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
        <DotMatrixLoader
          pattern="stream"
          className="size-7 shrink-0 text-emerald-400"
          label="Running command"
        />
        <span>
          Đang chạy{" "}
          <code className="text-foreground">
            {args?.command ?? "demo command"}
          </code>
          …
        </span>
      </div>
    );
  }

  const parsed = safeParseSerializableTerminal(result);
  if (!parsed) {
    return (
      <div className="my-2 rounded-xl border border-border bg-muted/50 px-4 py-3 text-xs text-muted-foreground">
        Không parse được terminal payload
      </div>
    );
  }

  return (
    <div className="my-2 w-full max-w-(--thread-max-width)">
      <Terminal {...parsed} />
    </div>
  );
}

export const terminalToolkit: Toolkit = {
  run_demo_command: {
    type: "backend",
    display: "standalone",
    render: TerminalToolRender,
  },
};

"use client";

import type { Toolkit } from "@assistant-ui/react";

import { StatsDisplay } from "@/components/tool-ui/stats-display";
import { safeParseSerializableStatsDisplay } from "@/components/tool-ui/stats-display/schema";
import { DotMatrixLoader } from "@/components/ui/dot-matrix-loader";

function StatsToolRender({
  result,
  status,
}: {
  result?: unknown;
  status?: { type: string };
}) {
  if (status?.type === "running" || result == null) {
    return (
      <div className="my-2 flex items-center gap-3 rounded-xl border border-border/60 bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
        <DotMatrixLoader
          pattern="loading"
          className="size-7 shrink-0 text-emerald-400"
          label="Loading stats"
        />
        <span>Đang tải stats…</span>
      </div>
    );
  }

  const parsed = safeParseSerializableStatsDisplay(result);
  if (!parsed) {
    return (
      <div className="my-2 rounded-xl border border-border bg-muted/50 px-4 py-3 text-xs text-muted-foreground">
        Không parse được stats payload
      </div>
    );
  }

  return (
    <div className="my-2 w-full max-w-(--thread-max-width)">
      <StatsDisplay {...parsed} />
    </div>
  );
}

export const statsToolkit: Toolkit = {
  show_stats: {
    type: "backend",
    display: "standalone",
    render: StatsToolRender,
  },
};

"use client";

import type { Toolkit } from "@assistant-ui/react";

import {
  WeatherWidget,
  type WeatherWidgetProps,
} from "@/components/tool-ui/weather-widget/runtime";
import { safeParseWeatherWidgetPayload } from "@/lib/weather/schema";

function WeatherToolRender({
  result,
  status,
  args,
  toolCallId,
}: {
  result?: unknown;
  status?: { type: string };
  args?: { location?: string };
  toolCallId?: string;
}) {
  if (status?.type === "running" || result == null) {
    return (
      <div className="my-2 flex items-center gap-3 rounded-xl border border-border/60 bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
        <DotMatrixLoader className="size-8 shrink-0 text-primary" />
        <span>
          Đang lấy thời tiết
          {args?.location ? (
            <>
              {" "}
              cho <strong className="text-foreground">{args.location}</strong>
            </>
          ) : null}
          …
        </span>
      </div>
    );
  }

  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return (
      <div className="my-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
        {(result as { error: string }).error}
      </div>
    );
  }

  const parsed = safeParseWeatherWidgetPayload(result);
  if (!parsed) {
    return (
      <div className="my-2 rounded-xl border border-border bg-muted/50 px-4 py-3 text-xs text-muted-foreground">
        Không parse được weather payload (toolCallId: {toolCallId ?? "—"})
      </div>
    );
  }

  return (
    <div className="my-2 w-full max-w-md">
      <WeatherWidget {...(parsed as WeatherWidgetProps)} />
    </div>
  );
}

/**
 * Client toolkit: map backend tool `get_weather` → WeatherWidget.
 * Register via `Tools({ toolkit: weatherToolkit })` in useAui.
 */
export const weatherToolkit: Toolkit = {
  get_weather: {
    // Client-side backend tool entry: description/parameters live on the server tool only.
    type: "backend",
    display: "standalone",
    render: WeatherToolRender,
  },
};

/** Minimal CSS-only dot-matrix-inspired loader (quiet, no deps). */
function DotMatrixLoader({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden
      role="img"
    >
      <style>{`
        @keyframes dm-pulse {
          0%, 100% { opacity: 0.25; }
          50% { opacity: 1; }
        }
        .dm-dot {
          fill: currentColor;
          animation: dm-pulse 1.2s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .dm-dot { animation: none; opacity: 0.7; }
        }
      `}</style>
      {[0, 1, 2].map((row) =>
        [0, 1, 2].map((col) => (
          <circle
            key={`${row}-${col}`}
            className="dm-dot"
            cx={6 + col * 6}
            cy={6 + row * 6}
            r={1.6}
            style={{ animationDelay: `${(row * 3 + col) * 0.08}s` }}
          />
        )),
      )}
    </svg>
  );
}

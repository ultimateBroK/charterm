"use client";

import type { Toolkit } from "@assistant-ui/react";

import { TOOLS } from "@/lib/ai/prompts/constants";
import {
  WeatherWidget,
  type WeatherWidgetProps,
} from "@/components/tool-ui/weather-widget/runtime";
import { DotMatrixLoader } from "@/components/loaders/dot-matrix";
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
        <DotMatrixLoader
          pattern="pulse"
          className="size-8 shrink-0 text-emerald-400"
          label="Fetching weather"
        />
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

/** Backend tool UI for get_weather → WeatherWidget */
export const weatherToolkit: Toolkit = {
  [TOOLS.getWeather]: {
    type: "backend",
    display: "standalone",
    render: WeatherToolRender,
  },
};

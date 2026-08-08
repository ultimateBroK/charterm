"use client";

import React, { memo } from "react";
import { ArrowDownIcon, ArrowUpIcon, MinusIcon, HelpCircleIcon } from "lucide-react";
import { ForecastChart } from "@/components/charts/forecast-chart";
import { CollapsibleToolWrapper } from "@/components/tool-ui/shared/collapsible-tool-wrapper";
import { barsToCandleData } from "@/lib/forex/candle";
import type { DeskForecastResponse } from "@/lib/desk/forecast";
import { cn } from "@/lib/utils";
import { ChartFromResult, ErrorCard, LoadingRow } from "./common";

function candleLabel(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

export const ForexForecastRender = memo(function ForexForecastRender({
  result,
  status,
  args,
}: {
  result?: unknown;
  status?: { type: string };
  args?: { symbol?: string; timeframe?: string };
}) {
  const isRunning = status?.type === "running" || result == null;
  const symLabel = args?.symbol?.toUpperCase() ?? "Forex";
  const tfLabel = args?.timeframe ? ` (${args.timeframe.toUpperCase()})` : "";
  const title = `Dự báo xu hướng giá ${symLabel}${tfLabel}`;

  if (isRunning) {
    return (
      <CollapsibleToolWrapper title={title} badge="Forecast Engine" status="running">
        <LoadingRow label="Đang tính toán ma trận Auto-regression, Kalman & SMC targets…" />
      </CollapsibleToolWrapper>
    );
  }

  // ── Case 1: Standalone /forecast slash command (Instant Help Guidance) ──
  if (
    typeof result === "object" &&
    result !== null &&
    "isHelp" in result &&
    (result as { isHelp?: boolean }).isHelp
  ) {
    const helpMsg = (result as { helpMessage?: string }).helpMessage ?? "";
    return (
      <CollapsibleToolWrapper title="Hướng dẫn Cú pháp Forecast" badge="Help" status="complete">
        <div className="rounded-xl border border-primary/20 bg-primary-soft/10 p-3.5 text-xs text-foreground/90 space-y-2">
          <div className="flex items-center gap-2 font-semibold text-primary">
            <HelpCircleIcon className="size-4" />
            <span>Cú pháp kích hoạt hệ thống Forecast</span>
          </div>
          <div className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed opacity-95">
            {helpMsg}
          </div>
        </div>
      </CollapsibleToolWrapper>
    );
  }

  // ── Case 2: Tool execution Error ──
  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return (
      <CollapsibleToolWrapper title={title} badge="Lỗi" status="error">
        <ErrorCard message={(result as { error: string }).error} />
      </CollapsibleToolWrapper>
    );
  }

  // ── Case 3: Success DeskForecastResponse envelope ──
  const payload =
    typeof result === "object" && result !== null && "data" in result
      ? ((result as { data: DeskForecastResponse }).data as DeskForecastResponse)
      : (result as DeskForecastResponse);

  if (!payload || !payload.result) {
    return (
      <CollapsibleToolWrapper title={title} badge="Dự báo" status="complete">
        <ChartFromResult result={result} />
      </CollapsibleToolWrapper>
    );
  }

  const forecastRes = payload.result;
  const hybrid = payload.hybrid;
  const lastForecastPt = forecastRes.forecast[forecastRes.forecast.length - 1];
  const projPrice = lastForecastPt ? lastForecastPt.value : 0;

  const candles = barsToCandleData(
    payload.bars.map((b) => ({
      timestamp: b.timestamp,
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
    })),
    candleLabel,
  );

  const directionBadge = (() => {
    const d = forecastRes.direction;
    if (d === "up")
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
          <ArrowUpIcon className="size-3" /> TĂNG (UP)
        </span>
      );
    if (d === "down")
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2 py-0.5 text-[11px] font-semibold text-red-500">
          <ArrowDownIcon className="size-3" /> GIẢM (DOWN)
        </span>
      );
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
        <MinusIcon className="size-3" /> ĐI NGANG (FLAT)
      </span>
    );
  })();

  const confidenceLabel = (() => {
    const c = forecastRes.confidence;
    const map = {
      high: { text: "Cao", cls: "text-emerald-600 dark:text-emerald-400" },
      medium: { text: "Trung bình", cls: "text-amber-600 dark:text-amber-400" },
      low: { text: "Thấp", cls: "text-red-500" },
    } as const;
    const m = map[c];
    return <span className={cn("font-semibold tabular-nums", m.cls)}>{m.text}</span>;
  })();

  const accStr = forecastRes.accuracy !== null ? `${(forecastRes.accuracy * 100).toFixed(1)}%` : "N/A";

  return (
    <CollapsibleToolWrapper
      title={`Dự báo ${payload.symbol} (${payload.timeframe.toUpperCase()})`}
      badge="Forecast"
      status="complete"
    >
      <div className="flex flex-col gap-3">
        {/* Metric Header Bar */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 rounded-xl bg-muted/40 border border-border/50 p-2.5 text-xs">
          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Hướng dự báo
            </span>
            <div>{directionBadge}</div>
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Độ tin cậy
            </span>
            <div className="text-sm font-semibold">{confidenceLabel}</div>
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Giá mục tiêu
            </span>
            <span className="text-sm font-mono font-semibold tabular-nums text-foreground">
              {projPrice.toFixed(projPrice >= 100 ? 2 : 4)}
            </span>
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Độ chính xác (R²)
            </span>
            <span className="text-sm font-mono font-semibold tabular-nums text-foreground">
              {accStr} <span className="text-[10px] font-normal text-muted-foreground">(R²={forecastRes.r2.toFixed(2)})</span>
            </span>
          </div>
        </div>

        {/* Interactive TradingView Forecast Chart */}
        <ForecastChart
          id={`chat-forecast-${payload.symbol}-${payload.timeframe}`}
          data={candles}
          result={forecastRes}
          hybrid={hybrid}
          height={380}
        />
      </div>
    </CollapsibleToolWrapper>
  );
});

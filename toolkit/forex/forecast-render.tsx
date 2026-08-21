"use client";

import React, { memo } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  MinusIcon,
  HelpCircleIcon,
  SparklesIcon,
  ZapIcon,
  DicesIcon,
  ActivityIcon,
  TargetIcon,
} from "lucide-react";
import { ForecastChart } from "@/components/charts/forecast-chart";
import { CollapsibleToolWrapper } from "@/components/tool-ui/shared/collapsible-tool-wrapper";
import { barsToCandleData } from "@/lib/forex/candle";
import type { DeskForecastResponse } from "@/lib/desk/forecast";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ChartFromResult, ErrorCard, LoadingRow } from "./common";

function formatPrice(v: number) {
  const a = Math.abs(v);
  if (a >= 1000) return v.toFixed(0);
  if (a >= 100) return v.toFixed(2);
  if (a >= 1) return v.toFixed(4);
  return v.toFixed(5);
}

function candleLabel(ts: number): string {
  const dt = new Date(ts);
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  const hh = String(dt.getHours()).padStart(2, "0");
  const mm = String(dt.getMinutes()).padStart(2, "0");
  return `${d}/${m} ${hh}:${mm}`;
}

export const SingleForecastCard = memo(function SingleForecastCard({
  payload,
  timeframeLabel,
}: {
  payload: DeskForecastResponse;
  timeframeLabel?: string;
}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const { result: forecastRes, hybrid, bars, symbol } = payload;
  const tf = timeframeLabel || payload.timeframe.toUpperCase();
  const lastForecastPt = forecastRes.forecast[forecastRes.forecast.length - 1];
  const projPrice = lastForecastPt ? lastForecastPt.value : 0;
  const lastUcl = forecastRes.ucl[forecastRes.ucl.length - 1];
  const lastLcl = forecastRes.lcl[forecastRes.lcl.length - 1];

  const candles = barsToCandleData(bars || [], candleLabel);

  const directionBadge = (() => {
    const d = forecastRes.direction;
    if (d === "up")
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
          <ArrowUpIcon className="size-3" /> {isVi ? "TĂNG (BULLISH)" : "BULLISH"}
        </span>
      );
    if (d === "down")
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-bold text-red-500">
          <ArrowDownIcon className="size-3" /> {isVi ? "GIẢM (BEARISH)" : "BEARISH"}
        </span>
      );
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
        <MinusIcon className="size-3" /> {isVi ? "ĐI NGANG (NEUTRAL)" : "NEUTRAL"}
      </span>
    );
  })();

  const confidenceBadge = (() => {
    const c = forecastRes.confidence;
    const map = {
      high: { text: "High", cls: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30" },
      medium: { text: "Medium", cls: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30" },
      low: { text: "Low", cls: "bg-red-500/15 text-red-500 border-red-500/30" },
    } as const;
    const m = map[c];
    return (
      <span className={cn("inline-flex items-center rounded-md border px-1.5 py-0.2 text-[10px] font-semibold", m.cls)}>
        {m.text}
      </span>
    );
  })();

  const activeMcHits = (hybrid?.monteCarlo?.targetHitProbabilities || [])
    .filter((h) => h.hitProbability > 0)
    .slice(0, 4);

  return (
    <CollapsibleToolWrapper
      title={`Dự báo ${payload.symbol} (${tf})`}
      badge={`Forecast ${tf}`}
      status="complete"
    >
      <div className="flex flex-col gap-3">
        {/* Executive Summary Cards Bar */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {/* Quick Verdict */}
          <div className="rounded-xl border border-primary/25 bg-gradient-to-br from-primary-soft/20 via-background to-background p-3 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                <SparklesIcon className="size-3 text-primary" /> Verdict ({tf})
              </span>
              {directionBadge}
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-xl font-black font-mono tracking-tight text-foreground">
                {formatPrice(projPrice)}
              </span>
              <span className="text-[10px] text-muted-foreground font-medium">Target</span>
            </div>
            {lastUcl && lastLcl ? (
              <div className="text-[10px] font-mono text-muted-foreground opacity-80 mt-0.5">
                Range: {formatPrice(lastLcl.value)}–{formatPrice(lastUcl.value)}
              </div>
            ) : null}
          </div>

          {/* Hybrid Confluence */}
          <div className="rounded-xl border border-border/50 bg-card p-3 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                <ZapIcon className="size-3 text-emerald-500" /> Confluence
              </span>
              <span className="text-xs font-bold text-emerald-500 dark:text-emerald-400">
                {hybrid?.confluenceBias.toUpperCase() ?? "N/A"}
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="text-xl font-black tabular-nums text-foreground">
                {hybrid?.confluenceScore ?? 0}%
              </span>
              <span className="text-[10px] text-muted-foreground">Score</span>
            </div>
            <div className="w-full bg-muted rounded-full h-1 mt-1 overflow-hidden">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all"
                style={{ width: `${hybrid?.confluenceScore ?? 0}%` }}
              />
            </div>
          </div>

          {/* Monte Carlo Top Hit */}
          <div className="rounded-xl border border-pink-500/30 bg-pink-500/5 p-3 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-pink-500 flex items-center gap-1">
                <DicesIcon className="size-3" /> Monte Carlo (1k)
              </span>
              <span className="text-[9px] font-semibold text-pink-400 uppercase">Max Prob</span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-xl font-black font-mono text-pink-500 dark:text-pink-400 tabular-nums">
                {activeMcHits.length ? `${Math.round(activeMcHits[0]!.hitProbability * 100)}%` : "—"}
              </span>
              <span className="text-[10px] font-medium text-muted-foreground truncate max-w-[120px]">
                {activeMcHits.length ? activeMcHits[0]!.label : "Target"}
              </span>
            </div>
            <div className="text-[10px] font-mono text-muted-foreground/80 mt-0.5">
              {activeMcHits.length ? `Price: ${formatPrice(activeMcHits[0]!.price)}` : "No target"}
            </div>
          </div>

          {/* Model Accuracy & R² */}
          <div className="rounded-xl border border-border/50 bg-card p-3 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                <ActivityIcon className="size-3 text-blue-500" /> R² & Accuracy
              </span>
              {confidenceBadge}
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-xl font-black font-mono text-foreground tabular-nums">
                R²={forecastRes.r2.toFixed(2)}
              </span>
              <span className="text-[10px] text-muted-foreground">(R={forecastRes.r.toFixed(2)})</span>
            </div>
            <div className="text-[10px] font-mono text-muted-foreground opacity-80 mt-0.5">
              Hit-rate: <span className="font-semibold text-foreground">{forecastRes.accuracy !== null ? `${(forecastRes.accuracy * 100).toFixed(0)}%` : "N/A"}</span>
            </div>
          </div>
        </div>

        {/* Interactive TradingView Forecast Chart */}
        <ForecastChart
          id={`chat-forecast-${payload.symbol}-${tf}`}
          data={candles}
          result={forecastRes}
          hybrid={hybrid}
          height={380}
        />

        {/* Detailed Breakdown Strip */}
        {activeMcHits.length > 0 || (hybrid?.smcTargets && hybrid.smcTargets.length > 0) ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 rounded-xl border border-border/40 bg-muted/20 p-2.5 text-xs">
            {activeMcHits.length > 0 ? (
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-pink-500 flex items-center gap-1">
                  <DicesIcon className="size-3" /> Monte Carlo Targets ({tf})
                </span>
                <div className="space-y-1">
                  {activeMcHits.map((hit, idx) => {
                    const pct = Math.round(hit.hitProbability * 100);
                    return (
                      <div key={idx} className="flex justify-between items-center text-[10px] font-mono bg-background/60 p-1.5 rounded border border-border/40">
                        <span className="font-medium text-foreground">{hit.label} ({formatPrice(hit.price)})</span>
                        <span className="font-bold text-pink-400">{pct}%</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {hybrid ? (
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-500 flex items-center gap-1">
                  <TargetIcon className="size-3" /> SMC Magnets ({tf})
                </span>
                <div className="space-y-1 text-[10px] font-mono">
                  {hybrid.smcTargets.length > 0 ? (
                    <div className="flex justify-between items-center bg-background/60 p-1.5 rounded border border-border/40">
                      <span className="text-muted-foreground">SMC Magnets:</span>
                      <span className="font-bold text-amber-500">{hybrid.smcTargets.length} targets active</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between items-center bg-background/60 p-1.5 rounded border border-border/40">
                    <span className="text-muted-foreground">DXY Pearson r:</span>
                    <span className="font-bold text-foreground">
                      {hybrid.dxyCorrelation !== null && hybrid.dxyCorrelation !== undefined
                        ? hybrid.dxyCorrelation.toFixed(2)
                        : "N/A"}
                    </span>
                  </div>
                  {hybrid.garch ? (
                    <div className="flex justify-between items-center bg-background/60 p-1.5 rounded border border-border/40">
                      <span className="text-muted-foreground">GARCH Volatility:</span>
                      <span className="font-bold uppercase text-foreground">
                        {hybrid.garch.regime} ({hybrid.garch.volatilityRatio.toFixed(2)}x)
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </CollapsibleToolWrapper>
  );
});

export const ForexForecastRender = memo(function ForexForecastRender({
  result,
  status,
  args,
}: {
  result?: unknown;
  status?: { type: string };
  args?: { symbol?: string; timeframe?: string };
}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const isRunning = status?.type === "running" || result == null;
  const symLabel = args?.symbol?.toUpperCase() ?? "Forex";
  const title = isVi
    ? `Phân tích tổng hợp Dự báo ${symLabel} (H1 → M15 → M5)`
    : `Multi-TF Forecast Analysis ${symLabel} (H1 → M15 → M5)`;

  if (isRunning) {
    return (
      <CollapsibleToolWrapper title={title} badge="Forecast Combo" status="running">
        <LoadingRow label={isVi ? "Đang tính toán tổ hợp ma trận dự báo Auto-regression H1, M15 & M5…" : "Calculating Auto-regression forecast matrix for H1, M15 & M5…"} />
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
      <CollapsibleToolWrapper title={isVi ? "Hướng dẫn Cú pháp Forecast" : "Forecast Syntax Guide"} badge="Help" status="complete">
        <div className="rounded-xl border border-primary/20 bg-primary-soft/10 p-3.5 text-xs text-foreground/90 space-y-2">
          <div className="flex items-center gap-2 font-semibold text-primary">
            <HelpCircleIcon className="size-4" />
            <span>{isVi ? "Cú pháp kích hoạt hệ thống Forecast" : "Forecast System Syntax"}</span>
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
      <CollapsibleToolWrapper title={title} badge={isVi ? "Lỗi" : "Error"} status="error">
        <ErrorCard message={(result as { error: string }).error} />
      </CollapsibleToolWrapper>
    );
  }

  const r =
    typeof result === "object" && result !== null
      ? (result as {
          kind?: string;
          data?: DeskForecastResponse;
          forecastH4?: DeskForecastResponse;
          forecastH2?: DeskForecastResponse;
          forecastH1?: DeskForecastResponse;
          forecastM30?: DeskForecastResponse;
          forecastM15?: DeskForecastResponse;
          forecastM5?: DeskForecastResponse;
          errors?: string[];
        })
      : null;

  if (!r) {
    return (
      <CollapsibleToolWrapper title={title} badge={isVi ? "Dự báo" : "Forecast"} status="complete">
        <ChartFromResult result={result} />
      </CollapsibleToolWrapper>
    );
  }

  const hasCombo = !!(
    r.forecastH4 ||
    r.forecastH2 ||
    r.forecastH1 ||
    r.forecastM30 ||
    r.forecastM15 ||
    r.forecastM5
  );
  const symbol =
    r.data?.symbol ||
    r.forecastH4?.symbol ||
    r.forecastH2?.symbol ||
    r.forecastH1?.symbol ||
    r.forecastM30?.symbol ||
    r.forecastM15?.symbol ||
    r.forecastM5?.symbol ||
    symLabel;
  const comboTitle = isVi
    ? `Phân tích tổng hợp Dự báo ${symbol} (H4 → H1 → M30 → M15 → M5)`
    : `Multi-TF Forecast Analysis ${symbol} (H4 → H1 → M30 → M15 → M5)`;

  if (hasCombo) {
    return (
      <CollapsibleToolWrapper title={comboTitle} badge="Forecast Combo" status="complete">
        <div className="my-1 flex w-full max-w-(--thread-max-width) flex-col gap-2">
          {r.errors?.length ? (
            <div className="rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-xs text-warn">
              Partial: {r.errors.join(" · ")}
            </div>
          ) : null}
          {r.forecastH4 ? <SingleForecastCard payload={r.forecastH4} timeframeLabel="H4" /> : null}
          {r.forecastH2 ? <SingleForecastCard payload={r.forecastH2} timeframeLabel="H2" /> : null}
          {r.forecastH1 ? <SingleForecastCard payload={r.forecastH1} timeframeLabel="H1" /> : null}
          {r.forecastM30 ? <SingleForecastCard payload={r.forecastM30} timeframeLabel="M30" /> : null}
          {r.forecastM15 ? <SingleForecastCard payload={r.forecastM15} timeframeLabel="M15" /> : null}
          {r.forecastM5 ? <SingleForecastCard payload={r.forecastM5} timeframeLabel="M5" /> : null}
        </div>
      </CollapsibleToolWrapper>
    );
  }

  const singlePayload = r.data || (result as DeskForecastResponse);
  if (singlePayload && singlePayload.result) {
    return <SingleForecastCard payload={singlePayload} />;
  }

  return (
    <CollapsibleToolWrapper title={title} badge={isVi ? "Dự báo" : "Forecast"} status="complete">
      <ChartFromResult result={result} />
    </CollapsibleToolWrapper>
  );
});

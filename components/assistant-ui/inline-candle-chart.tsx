"use client";

import type { SyntaxHighlighterProps } from "@assistant-ui/react-streamdown";
import { PauseIcon, PlayIcon } from "lucide-react";
import { type FC, memo, useEffect, useMemo, useState } from "react";
import { CandlestickChart, type CandleDatum } from "@/components/charts/candlestick-chart";
import { formatCompactAxisLabel } from "@/components/panelui/candlestick-chart/candles";
import { FROSTED_CARD_SURFACE } from "@/components/panelui/frosted-surface";
import {
  computeSmartYDomain,
  mapSpecToChartOverlays,
  parseInlineChartSpec,
  resolveChartSteps,
  resolveReactionMarkers,
  type InlineChartSpec,
} from "@/lib/ai/inline-chart-spec";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type CachedSeriesEntry = {
  data: CandleDatum[];
  decimals?: number;
  description?: string;
  fetchedAt: number;
};

const SERIES_CACHE_TTL_MS = 30_000;
const SERIES_CACHE = new Map<string, CachedSeriesEntry>();
const BAR_WINDOWS = [36, 60, 90] as const;

function LevelsFallbackCard({
  spec,
  note,
}: {
  spec: InlineChartSpec;
  note?: string;
}) {
  const sortedLevels = useMemo(
    () => [...spec.levels].sort((a, b) => b.price - a.price),
    [spec.levels],
  );

  return (
    <div className={cn("my-2 rounded-xl p-3.5 text-xs", FROSTED_CARD_SURFACE)}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="font-semibold text-foreground">
          {spec.symbol} · {spec.tf.toUpperCase()}
        </span>
        {note ? <span className="text-muted-foreground">{note}</span> : null}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {spec.bands.map((b, i) => (
          <span
            key={`band-${i}`}
            className="inline-flex items-center gap-1 rounded-md border border-info/30 bg-info/10 px-2 py-0.5 font-mono tabular-nums text-info"
          >
            {b.label ? `${b.label}: ` : ""}
            {b.bottom}–{b.top}
          </span>
        ))}
        {sortedLevels.map((l, i) => {
          const isBear = l.kind === "sell" || l.kind === "sl" || l.kind === "resistance";
          const isBull = l.kind === "buy" || l.kind === "tp" || l.kind === "support";
          return (
            <span
              key={`lvl-${i}`}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono tabular-nums",
                isBear
                  ? "border-bear/35 bg-bear/10 text-bear"
                  : isBull
                    ? "border-bull/35 bg-bull/10 text-bull"
                    : "border-border bg-muted/40 text-foreground",
              )}
            >
              {l.label ? `${l.label} ` : ""}
              {l.price}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export const InlineCandleChart: FC<SyntaxHighlighterProps> = memo(function InlineCandleChart({
  code,
}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const spec = useMemo(() => parseInlineChartSpec(code), [code]);
  const [barWindow, setBarWindow] = useState<(typeof BAR_WINDOWS)[number]>(36);
  const [scaleMode, setScaleMode] = useState<"fit" | "candles">("fit");
  const [activeStepIdx, setActiveStepIdx] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const cacheKey = spec ? `${spec.symbol}:${spec.tf}` : "";
  const [seriesState, setSeriesState] = useState<{
    key: string;
    data: CandleDatum[] | null;
    decimals?: number;
    description?: string;
    error: boolean;
  }>(() => {
    if (!cacheKey) return { key: "", data: null, error: false };
    const hit = SERIES_CACHE.get(cacheKey);
    if (hit && Date.now() - hit.fetchedAt < SERIES_CACHE_TTL_MS) {
      return {
        key: cacheKey,
        data: hit.data,
        decimals: hit.decimals,
        description: hit.description,
        error: false,
      };
    }
    return { key: cacheKey, data: null, error: false };
  });

  useEffect(() => {
    if (!spec || !cacheKey) return;
    const hit = SERIES_CACHE.get(cacheKey);
    if (hit && Date.now() - hit.fetchedAt < SERIES_CACHE_TTL_MS) {
      setSeriesState({
        key: cacheKey,
        data: hit.data,
        decimals: hit.decimals,
        description: hit.description,
        error: false,
      });
      return;
    }

    const controller = new AbortController();
    setSeriesState({ key: cacheKey, data: null, error: false });

    fetch(
      `/api/desk/series?symbol=${encodeURIComponent(spec.symbol)}&tf=${encodeURIComponent(spec.tf)}&limit=90`,
      { signal: controller.signal },
    )
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((payload) => {
        const raw = payload?.candle?.data;
        if (!Array.isArray(raw) || raw.length === 0) {
          throw new Error("Empty candle series");
        }
        const decimals =
          typeof payload?.snapshot?.decimals === "number"
            ? payload.snapshot.decimals
            : undefined;
        const desc =
          typeof payload?.candle?.description === "string"
            ? payload.candle.description
            : undefined;
        SERIES_CACHE.set(cacheKey, {
          data: raw as CandleDatum[],
          decimals,
          description: desc,
          fetchedAt: Date.now(),
        });
        setSeriesState({
          key: cacheKey,
          data: raw as CandleDatum[],
          decimals,
          description: desc,
          error: false,
        });
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        console.warn("[InlineCandleChart] failed to load series:", err);
        setSeriesState({ key: cacheKey, data: null, error: true });
      });

    return () => controller.abort();
  }, [cacheKey, spec]);

  const visibleCandles = useMemo(() => {
    const all = seriesState.data;
    if (!all || all.length === 0) return [];
    return all.length <= barWindow ? all : all.slice(all.length - barWindow);
  }, [seriesState.data, barWindow]);

  const allVisibleTimes = useMemo(() => visibleCandles.map((c) => c.t), [visibleCandles]);

  const { markers, resolved: resolvedReactions } = useMemo(
    () => (spec ? resolveReactionMarkers(visibleCandles, spec) : { markers: [], resolved: [] }),
    [visibleCandles, spec],
  );

  const steps = useMemo(
    () => (spec ? resolveChartSteps(spec, resolvedReactions) : []),
    [spec, resolvedReactions],
  );

  // Progressive auto-play timer across Steps 1..N -> All
  useEffect(() => {
    if (!isPlaying || steps.length === 0) return;
    const timer = setInterval(() => {
      setActiveStepIdx((prev) => {
        if (prev === null) return 0;
        if (prev + 1 >= steps.length) {
          setIsPlaying(false);
          return null;
        }
        return prev + 1;
      });
    }, 1800);
    return () => clearInterval(timer);
  }, [isPlaying, steps.length]);

  const activeStep =
    activeStepIdx !== null && activeStepIdx >= 0 && activeStepIdx < steps.length
      ? steps[activeStepIdx]!
      : null;

  // Filter visible levels, bands & markers progressively according to selected step
  const { stepLevels, stepBands, stepMarkers } = useMemo(() => {
    if (!spec) return { stepLevels: [], stepBands: [], stepMarkers: [] };
    if (!activeStep) {
      return {
        stepLevels: spec.levels,
        stepBands: spec.bands,
        stepMarkers: markers,
      };
    }

    const stepPos = activeStepIdx ?? 0;
    const highlightSet = new Set(activeStep.highlightLevels ?? []);
    const filteredLevels =
      highlightSet.size > 0
        ? spec.levels.filter((l) => highlightSet.has(l.price))
        : spec.levels;

    const filteredBands = activeStep.focusBand
      ? spec.bands.filter((b) =>
          (b.label ?? "").toLowerCase().includes(activeStep.focusBand!.toLowerCase()),
        )
      : stepPos === 0 && spec.bands.length > 0
        ? []
        : spec.bands;

    const filteredMarkers =
      stepPos === 0
        ? markers.slice(0, Math.max(1, markers.length))
        : markers;

    return {
      stepLevels: filteredLevels,
      stepBands: filteredBands,
      stepMarkers: filteredMarkers,
    };
  }, [spec, activeStep, activeStepIdx, markers]);

  const yDomain = useMemo(
    () =>
      computeSmartYDomain(
        visibleCandles,
        stepLevels,
        stepBands,
        scaleMode === "fit",
      ),
    [visibleCandles, stepLevels, stepBands, scaleMode],
  );

  const overlays = useMemo(
    () =>
      mapSpecToChartOverlays(
        { levels: stepLevels, bands: stepBands },
        { yDomain },
      ),
    [stepLevels, stepBands, yDomain],
  );

  const sortedLevels = useMemo(
    () => (spec ? [...spec.levels].sort((a, b) => b.price - a.price) : []),
    [spec],
  );

  if (!spec) {
    return (
      <div className="my-2 h-[320px] rounded-xl border border-border/50 bg-muted/20 animate-pulse flex items-center justify-center text-xs text-muted-foreground">
        {isVi ? "Đang dựng biểu đồ nến..." : "Building candlestick chart..."}
      </div>
    );
  }

  if (seriesState.error && seriesState.key === cacheKey) {
    return (
      <LevelsFallbackCard
        spec={spec}
        note={isVi ? "Không tải được nến live" : "Unable to load live candles"}
      />
    );
  }

  if (!seriesState.data || seriesState.key !== cacheKey) {
    return (
      <div className="my-2 h-[320px] rounded-xl border border-border/50 bg-muted/20 animate-pulse flex items-center justify-center text-xs text-muted-foreground">
        {isVi
          ? `Đang tải biểu đồ ${spec.symbol} ${spec.tf.toUpperCase()}...`
          : `Loading ${spec.symbol} ${spec.tf.toUpperCase()} chart...`}
      </div>
    );
  }

  const lastClose =
    visibleCandles.length > 0 ? visibleCandles[visibleCandles.length - 1]!.close : null;
  const dec = seriesState.decimals ?? (lastClose && lastClose >= 100 ? 2 : 4);

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    setActiveStepIdx(0);
    setIsPlaying(true);
  };

  return (
    <div className={cn("my-2 overflow-hidden rounded-xl", FROSTED_CARD_SURFACE)}>
      {/* Top Toolbar: Symbol + Window + Scale Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle/70 bg-muted/20 px-3.5 py-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold tracking-tight text-foreground">
            {spec.title ?? `${spec.symbol} · ${spec.tf.toUpperCase()}`}
          </span>
          <span className="rounded bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            {visibleCandles.length} {isVi ? "nến" : "bars"}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Candle Zoom Toggle */}
          <div className="inline-flex items-center rounded-lg border border-border/60 bg-background/60 p-0.5 text-[11px]">
            {BAR_WINDOWS.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setBarWindow(w)}
                className={cn(
                  "rounded-md px-2 py-0.5 font-mono transition-colors cursor-pointer",
                  barWindow === w
                    ? "bg-primary/15 text-primary font-semibold"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {w}
              </button>
            ))}
          </div>

          {/* Y-Scale Focus Toggle */}
          <div className="inline-flex items-center rounded-lg border border-border/60 bg-background/60 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setScaleMode("fit")}
              className={cn(
                "rounded-md px-2 py-0.5 transition-colors cursor-pointer",
                scaleMode === "fit"
                  ? "bg-primary/15 text-primary font-semibold"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Khớp kèo
            </button>
            <button
              type="button"
              onClick={() => setScaleMode("candles")}
              className={cn(
                "rounded-md px-2 py-0.5 transition-colors cursor-pointer",
                scaleMode === "candles"
                  ? "bg-primary/15 text-primary font-semibold"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Zoom nến
            </button>
          </div>
        </div>
      </div>

      {/* Step-by-Step Interactive Playbook Bar */}
      {steps.length > 0 && (
        <div className="border-b border-border-subtle/60 bg-muted/10 px-3.5 py-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={handleTogglePlay}
              className={cn(
                "inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                isPlaying
                  ? "border-primary/50 bg-primary/15 text-primary"
                  : "border-border/70 bg-background/60 text-foreground hover:border-primary/40",
              )}
            >
              {isPlaying ? <PauseIcon className="size-3" /> : <PlayIcon className="size-3" />}
              <span>{isPlaying ? "Dừng" : "Vẽ từng bước"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setActiveStepIdx(null);
              }}
              className={cn(
                "shrink-0 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                activeStepIdx === null
                  ? "bg-foreground/10 text-foreground font-semibold"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Tất cả
            </button>

            {steps.map((s, idx) => (
              <button
                key={`step-${s.step}-${idx}`}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setActiveStepIdx(idx);
                }}
                className={cn(
                  "shrink-0 rounded-lg border px-2.5 py-1 text-[11px] transition-colors cursor-pointer",
                  activeStepIdx === idx
                    ? "border-primary/50 bg-primary/15 text-primary font-semibold"
                    : "border-transparent bg-muted/40 text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="font-mono mr-1">{s.step}.</span>
                {s.title}
              </button>
            ))}
          </div>

          {activeStep && (
            <div className="mt-1.5 flex items-baseline gap-2 rounded-lg border border-primary/25 bg-primary/[0.06] px-2.5 py-1.5 text-xs">
              <span className="shrink-0 font-mono text-[11px] font-semibold text-primary">
                Bước {activeStep.step}/{steps.length}
              </span>
              <span className="text-foreground/90">{activeStep.desc || activeStep.title}</span>
            </div>
          )}
        </div>
      )}

      {/* Main Interactive Candlestick Chart */}
      <div className="px-3 pt-2 pb-1">
        <CandlestickChart
          id={`inline-${spec.symbol}-${spec.tf}`}
          variant="bare"
          data={visibleCandles}
          levels={overlays.levels}
          bands={overlays.bands}
          markers={stepMarkers}
          yDomain={yDomain}
          decimals={dec}
          fitOverlays={scaleMode === "fit"}
          height={stepMarkers.length > 1 ? 344 : 320}
          maxDisplayBars={barWindow}
        />
      </div>

      {/* Bottom Annotations: Price Reactions + Level/Zone Pills */}
      {(resolvedReactions.length > 0 || sortedLevels.length > 0 || spec.bands.length > 0) && (
        <div className="flex flex-col gap-1.5 border-t border-border-subtle/70 bg-muted/15 px-3.5 py-2.5 text-[11px]">
          {resolvedReactions.length > 0 && (
            <div className="grid grid-cols-1 items-baseline gap-x-2.5 gap-y-1 sm:grid-cols-[72px_minmax(0,1fr)]">
              <span className="font-semibold uppercase tracking-wider text-muted-foreground text-[10px]">
                Phản ứng
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {resolvedReactions.map((r, i) => {
                  const isBear = r.color === "destructive";
                  const isBull = r.color === "success";
                  const shortTime = formatCompactAxisLabel(r.timeLabel, allVisibleTimes);
                  return (
                    <span
                      key={`rx-${i}`}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] tabular-nums",
                        isBear
                          ? "border-bear/35 bg-bear/10 text-bear"
                          : isBull
                            ? "border-bull/35 bg-bull/10 text-bull"
                            : "border-warn/35 bg-warn/10 text-warn",
                      )}
                    >
                      <span className="font-mono font-semibold">{i + 1}.</span>
                      <span className="font-mono opacity-80">{shortTime}</span>
                      <span>· {r.label}</span>
                      <span className="font-mono font-semibold">({r.price.toFixed(dec)})</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 items-baseline gap-x-2.5 gap-y-1 sm:grid-cols-[72px_minmax(0,1fr)]">
            <span className="font-semibold uppercase tracking-wider text-muted-foreground text-[10px]">
              Mốc & Vùng
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {spec.bands.map((b, i) => {
                const isBear = b.kind === "sell" || b.kind === "bear" || b.kind === "supply";
                const isBull = b.kind === "buy" || b.kind === "bull" || b.kind === "demand";
                return (
                  <span
                    key={`bpill-${i}`}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] tabular-nums",
                      isBear
                        ? "border-bear/30 bg-bear/10 text-bear"
                        : isBull
                          ? "border-bull/30 bg-bull/10 text-bull"
                          : "border-info/30 bg-info/10 text-info",
                    )}
                  >
                    <span className="font-sans">{b.label ?? "Zone"}</span>
                    <span className="font-mono">
                      {b.bottom.toFixed(dec)}–{b.top.toFixed(dec)}
                    </span>
                  </span>
                );
              })}
              {sortedLevels.map((l, i) => {
                const isBear = l.kind === "sell" || l.kind === "sl" || l.kind === "resistance";
                const isBull = l.kind === "buy" || l.kind === "tp" || l.kind === "support";
                const delta = lastClose !== null ? l.price - lastClose : null;
                return (
                  <span
                    key={`lpill-${i}`}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] tabular-nums",
                      isBear
                        ? "border-bear/30 bg-bear/10 text-bear"
                        : isBull
                          ? "border-bull/30 bg-bull/10 text-bull"
                          : "border-border/70 bg-muted/40 text-foreground",
                    )}
                  >
                    <span className="font-sans">{l.label ?? l.kind ?? "Level"}</span>
                    <span className="font-mono font-semibold">{l.price.toFixed(dec)}</span>
                    {delta !== null && (
                      <span className="font-mono opacity-70">
                        ({delta >= 0 ? "+" : ""}
                        {delta.toFixed(dec >= 3 ? 3 : 1)})
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

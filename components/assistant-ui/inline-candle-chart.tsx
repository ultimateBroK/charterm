"use client";

import type { SyntaxHighlighterProps } from "@assistant-ui/react-streamdown";
import { PauseIcon, PlayIcon, XIcon } from "lucide-react";
import { type FC, memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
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

type LadderEntry = {
  key: string;
  price: number;
  label: string;
  kind: "bear" | "bull" | "neutral" | "current";
  isActiveInStep: boolean;
  isFromSpec: boolean;
};

const SERIES_CACHE_TTL_MS = 30_000;
const SERIES_CACHE = new Map<string, CachedSeriesEntry>();
const BAR_WINDOWS = [36, 60, 90] as const;

function classifyLevelTone(kind?: string): "bear" | "bull" | "neutral" {
  if (kind === "sell" || kind === "sl" || kind === "resistance" || kind === "bear" || kind === "reject") {
    return "bear";
  }
  if (kind === "buy" || kind === "tp" || kind === "support" || kind === "bull" || kind === "bounce") {
    return "bull";
  }
  return "neutral";
}

function isSamePrice(a: number, b: number, dec: number): boolean {
  const eps = Math.pow(10, -Math.max(1, dec));
  return Math.abs(a - b) <= eps;
}

function formatDelta(delta: number, dec: number): string {
  const digits = dec >= 3 ? 3 : 1;
  if (Math.abs(delta) < Math.pow(10, -digits) * 0.5) return "0.0";
  return `${delta > 0 ? "+" : ""}${delta.toFixed(digits)}`;
}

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
      <div className="divide-y divide-border/50">
        {sortedLevels.map((l, i) => {
          const tone = classifyLevelTone(l.kind);
          return (
            <div
              key={`lvl-${i}`}
              className="flex items-center justify-between gap-2 py-1.5 tabular-nums"
            >
              <span
                className={cn(
                  "font-medium",
                  tone === "bear" ? "text-bear" : tone === "bull" ? "text-bull" : "text-foreground",
                )}
              >
                {l.label ?? l.kind ?? "Level"}
              </span>
              <span className="font-mono font-semibold text-foreground">{l.price}</span>
            </div>
          );
        })}
        {spec.bands.map((b, i) => (
          <div
            key={`band-${i}`}
            className="flex items-center justify-between gap-2 py-1.5 tabular-nums"
          >
            <span className="text-info">{b.label ?? "Zone"}</span>
            <span className="font-mono text-muted-foreground">
              {b.bottom}–{b.top}
            </span>
          </div>
        ))}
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
  const [hoveredCandleIdx, setHoveredCandleIdx] = useState(-1);
  const [focusedLevelPrice, setFocusedLevelPrice] = useState<number | null>(null);
  const [selectedReactionIdx, setSelectedReactionIdx] = useState<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);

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
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => setContainerWidth(Math.round(el.getBoundingClientRect().width));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [seriesState.data]);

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

  const handleActiveIndexChange = useCallback((idx: number) => {
    setHoveredCandleIdx(idx);
  }, []);

  const visibleCandles = useMemo(() => {
    const all = seriesState.data;
    if (!all || all.length === 0) return [];
    return all.length <= barWindow ? all : all.slice(all.length - barWindow);
  }, [seriesState.data, barWindow]);

  const allVisibleTimes = useMemo(() => visibleCandles.map((c) => c.t), [visibleCandles]);

  const lastBar = visibleCandles.length > 0 ? visibleCandles[visibleCandles.length - 1]! : null;
  const lastClose = lastBar ? lastBar.close : null;
  const dec = seriesState.decimals ?? (lastClose && lastClose >= 100 ? 2 : 4);

  const activeBar =
    hoveredCandleIdx >= 0 && hoveredCandleIdx < visibleCandles.length
      ? visibleCandles[hoveredCandleIdx]!
      : lastBar;

  const { resolved: resolvedReactions } = useMemo(
    () => (spec ? resolveReactionMarkers(visibleCandles, spec) : { markers: [], resolved: [] }),
    [visibleCandles, spec],
  );

  // Numbered pins ("1", "2") keep the plot sky clean instead of wide floating boxes.
  const compactMarkers = useMemo(
    () =>
      resolvedReactions.map((r, i) => ({
        index: r.barIndex,
        label: String(i + 1),
        color: r.color,
        dashed: true,
      })),
    [resolvedReactions],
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

  const stepHighlightSet = useMemo(
    () => new Set(activeStep?.highlightLevels ?? []),
    [activeStep],
  );

  const { stepLevels, stepBands, stepMarkers } = useMemo(() => {
    if (!spec) return { stepLevels: [], stepBands: [], stepMarkers: [] };
    if (!activeStep) {
      return {
        stepLevels: spec.levels,
        stepBands: spec.bands,
        stepMarkers: compactMarkers,
      };
    }

    const stepPos = activeStepIdx ?? 0;
    const filteredLevels =
      stepHighlightSet.size > 0
        ? spec.levels.filter((l) => stepHighlightSet.has(l.price))
        : spec.levels;

    const filteredBands = activeStep.focusBand
      ? spec.bands.filter((b) =>
          (b.label ?? "").toLowerCase().includes(activeStep.focusBand!.toLowerCase()),
        )
      : stepPos === 0 && spec.bands.length > 0
        ? []
        : spec.bands;

    return {
      stepLevels: filteredLevels,
      stepBands: filteredBands,
      stepMarkers: compactMarkers,
    };
  }, [spec, activeStep, activeStepIdx, stepHighlightSet, compactMarkers]);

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

  // Suppress all inline level tags by default (they live cleanly in the right-side ladder);
  // only show + thicken the exact horizontal line the user hovers/focuses in the ladder.
  const overlays = useMemo(() => {
    const base = mapSpecToChartOverlays(
      { levels: stepLevels, bands: stepBands },
      { yDomain, hideAllLabels: true },
    );
    const hasFocus = focusedLevelPrice !== null;
    const levels = base.levels.map((lvl) => {
      const isFocused = hasFocus && isSamePrice(lvl.price, focusedLevelPrice, dec);
      return {
        ...lvl,
        dashed: isFocused ? false : lvl.dashed,
        strokeWidth: isFocused ? 2 : 1,
        showLabel: isFocused,
      };
    });

    // If user hovers the "current close" ladder row and it isn't already a spec level, draw it subtly
    if (
      lastClose !== null &&
      hasFocus &&
      isSamePrice(lastClose, focusedLevelPrice, dec) &&
      !levels.some((l) => isSamePrice(l.price, lastClose, dec))
    ) {
      levels.push({
        price: lastClose,
        label: `${isVi ? "Hiện tại" : "Current"} · ${lastClose.toFixed(dec)}`,
        color: "primary",
        dashed: false,
        strokeWidth: 1.8,
        showLabel: true,
      });
    }

    return { levels, bands: base.bands };
  }, [stepLevels, stepBands, yDomain, focusedLevelPrice, lastClose, dec, isVi]);

  // Unified price ladder sorted high -> low, inserting current close in its true price position
  // (deduplicating when a spec level already equals the current close).
  const ladderEntries = useMemo<LadderEntry[]>(() => {
    if (!spec) return [];
    const items: LadderEntry[] = spec.levels.map((l, idx) => ({
      key: `spec-${idx}-${l.price}`,
      price: l.price,
      label: l.label ?? l.kind ?? "Level",
      kind: classifyLevelTone(l.kind),
      isActiveInStep: !activeStep || stepHighlightSet.size === 0 || stepHighlightSet.has(l.price),
      isFromSpec: true,
    }));

    if (lastClose !== null) {
      const existingIdx = items.findIndex((item) => isSamePrice(item.price, lastClose, dec));
      if (existingIdx >= 0) {
        items[existingIdx] = {
          ...items[existingIdx]!,
          kind: "current",
          label: isVi ? "Giá đóng" : "Last close",
        };
      } else {
        items.push({
          key: "current-close",
          price: lastClose,
          label: isVi ? "Giá hiện tại" : "Current",
          kind: "current",
          isActiveInStep: true,
          isFromSpec: false,
        });
      }
    }

    return items.sort((a, b) => b.price - a.price);
  }, [spec, lastClose, dec, activeStep, stepHighlightSet, isVi]);

  const selectedReaction =
    selectedReactionIdx !== null &&
    selectedReactionIdx >= 0 &&
    selectedReactionIdx < resolvedReactions.length
      ? resolvedReactions[selectedReactionIdx]!
      : null;

  const isNarrow = containerWidth > 0 && containerWidth < 620;
  const chartHeight = useMemo(() => {
    if (isNarrow) {
      return Math.round(Math.max(185, Math.min(220, (containerWidth - 24) * 0.68)));
    }
    const estRows =
      ladderEntries.length * 36 +
      (spec?.bands.length ?? 0) * 18 +
      resolvedReactions.length * 30 +
      68;
    const bannerOffset = selectedReaction ? 42 : 0;
    return Math.min(410, Math.max(300, estRows - bannerOffset));
  }, [
    isNarrow,
    containerWidth,
    ladderEntries.length,
    spec?.bands.length,
    resolvedReactions.length,
    selectedReaction,
  ]);

  if (!spec) {
    return (
      <div className="my-2 h-[300px] rounded-xl border border-border/50 bg-muted/20 animate-pulse flex items-center justify-center text-xs text-muted-foreground">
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
      <div className="my-2 h-[300px] rounded-xl border border-border/50 bg-muted/20 animate-pulse flex items-center justify-center text-xs text-muted-foreground">
        {isVi
          ? `Đang tải biểu đồ ${spec.symbol} ${spec.tf.toUpperCase()}...`
          : `Loading ${spec.symbol} ${spec.tf.toUpperCase()} chart...`}
      </div>
    );
  }

  const activeChange = activeBar ? activeBar.close - activeBar.open : 0;
  const activePct = activeBar && activeBar.open !== 0 ? (activeChange / activeBar.open) * 100 : 0;

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    setActiveStepIdx(0);
    setIsPlaying(true);
  };

  return (
    <div
      ref={rootRef}
      data-slot="inline-candle-chart"
      className={cn("@container/chart my-2 overflow-hidden rounded-xl", FROSTED_CARD_SURFACE)}
    >
      {/* Single Compact Header Bar: Symbol + Live OHLC + Window & Scale */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle/70 bg-muted/20 px-3.5 py-2.5">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <span className="shrink-0 text-sm font-semibold tracking-tight text-foreground">
            {spec.title ?? `${spec.symbol} · ${spec.tf.toUpperCase()}`}
          </span>
          {activeBar && (
            <span
              data-slot="inline-chart-ohlc"
              className="flex flex-wrap items-baseline gap-x-1.5 font-mono text-[11px] tabular-nums text-muted-foreground"
            >
              <span>{formatCompactAxisLabel(activeBar.t, allVisibleTimes)}</span>
              {hoveredCandleIdx >= 0 ? (
                <>
                  <span>O {activeBar.open.toFixed(dec)}</span>
                  <span>H {activeBar.high.toFixed(dec)}</span>
                  <span>L {activeBar.low.toFixed(dec)}</span>
                  <span className="font-semibold text-foreground">
                    C {activeBar.close.toFixed(dec)}
                  </span>
                </>
              ) : (
                <>
                  <span className="font-semibold text-foreground">
                    {activeBar.close.toFixed(dec)}
                  </span>
                  <span className={activeChange >= 0 ? "text-bull" : "text-bear"}>
                    {activeChange >= 0 ? "+" : ""}
                    {activePct.toFixed(2)}%
                  </span>
                </>
              )}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <div className="inline-flex items-center rounded-md border border-border/60 bg-background/60 p-0.5 text-[11px]">
            {BAR_WINDOWS.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setBarWindow(w)}
                className={cn(
                  "cursor-pointer rounded px-2 py-0.5 font-mono tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  barWindow === w
                    ? "bg-primary/15 font-semibold text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {w}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center rounded-md border border-border/60 bg-background/60 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setScaleMode("fit")}
              className={cn(
                "cursor-pointer rounded px-2 py-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                scaleMode === "fit"
                  ? "bg-primary/15 font-semibold text-primary"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {isVi ? "Khớp kèo" : "Fit"}
            </button>
            <button
              type="button"
              onClick={() => setScaleMode("candles")}
              className={cn(
                "cursor-pointer rounded px-2 py-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                scaleMode === "candles"
                  ? "bg-primary/15 font-semibold text-primary"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {isVi ? "Zoom nến" : "Candles"}
            </button>
          </div>
        </div>
      </div>

      {/* Split Body: Clean Chart Left + Price Ladder & Reactions Right */}
      <div className="grid grid-cols-1 divide-y divide-border-subtle/70 @[620px]/chart:grid-cols-[minmax(0,1fr)_224px] @[620px]/chart:divide-x @[620px]/chart:divide-y-0">
        {/* Main Candlestick Plot (zero duplicate header/legend, numbered reaction pins) */}
        <div className="flex min-w-0 flex-col justify-center overflow-hidden px-3 pt-2.5 pb-2">
          <CandlestickChart
            id={`inline-${spec.symbol}-${spec.tf}`}
            variant="bare"
            showLegend={false}
            data={visibleCandles}
            levels={overlays.levels}
            bands={overlays.bands}
            markers={stepMarkers}
            yDomain={yDomain}
            decimals={dec}
            fitOverlays={scaleMode === "fit"}
            height={chartHeight}
            maxDisplayBars={barWindow}
            onActiveIndexChange={handleActiveIndexChange}
          />

          {selectedReaction && (
            <div className="mt-1.5 flex items-start justify-between gap-2 rounded-lg border border-border/60 bg-muted/30 px-2.5 py-1.5 text-xs leading-snug">
              <div className="min-w-0">
                <span
                  className={cn(
                    "font-mono font-semibold",
                    selectedReaction.color === "destructive"
                      ? "text-bear"
                      : selectedReaction.color === "success"
                        ? "text-bull"
                        : "text-warn",
                  )}
                >
                  {selectedReactionIdx! + 1}.{" "}
                  {formatCompactAxisLabel(selectedReaction.timeLabel, allVisibleTimes)}
                </span>
                <span className="mx-1.5 text-muted-foreground">·</span>
                <span className="text-foreground">{selectedReaction.label}</span>
                <span className="ml-1.5 font-mono tabular-nums text-muted-foreground whitespace-nowrap">
                  ({selectedReaction.price.toFixed(dec)})
                </span>
              </div>
              <button
                type="button"
                aria-label={isVi ? "Đóng chi tiết phản ứng" : "Close reaction detail"}
                onClick={() => setSelectedReactionIdx(null)}
                className="shrink-0 cursor-pointer rounded p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <XIcon className="size-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Right Rail: Vertical Price Ladder + Compact Reactions */}
        <aside
          data-slot="inline-chart-ladder"
          className="flex min-w-0 flex-col justify-between gap-3 bg-muted/15 p-2.5"
        >
          <div className="space-y-0.5">
            <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {isVi ? "Thang giá" : "Price ladder"}
            </div>
            {ladderEntries.map((entry) => {
              const isFocused =
                focusedLevelPrice !== null && isSamePrice(focusedLevelPrice, entry.price, dec);
              const delta = lastClose !== null ? entry.price - lastClose : null;
              return (
                <button
                  key={entry.key}
                  type="button"
                  onMouseEnter={() => setFocusedLevelPrice(entry.price)}
                  onMouseLeave={() => setFocusedLevelPrice(null)}
                  onFocus={() => setFocusedLevelPrice(entry.price)}
                  onBlur={() => setFocusedLevelPrice(null)}
                  onClick={() =>
                    setFocusedLevelPrice((prev) =>
                      prev !== null && isSamePrice(prev, entry.price, dec) ? null : entry.price,
                    )
                  }
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-2 py-1.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isFocused
                      ? "border-primary/45 bg-primary/10"
                      : entry.kind === "current"
                        ? "border-border/70 bg-background/70"
                        : "border-transparent hover:bg-background/50",
                    !entry.isActiveInStep && "opacity-45",
                  )}
                >
                  <span
                    className={cn(
                      "min-w-0 truncate font-medium",
                      entry.kind === "bear" && "text-bear",
                      entry.kind === "bull" && "text-bull",
                      entry.kind === "neutral" && "text-foreground/85",
                      entry.kind === "current" && "text-primary font-semibold",
                    )}
                  >
                    {entry.label}
                  </span>
                  <span className="shrink-0 text-right font-mono tabular-nums">
                    <span className="block text-[11px] font-semibold leading-tight text-foreground">
                      {entry.price.toFixed(dec)}
                    </span>
                    {delta !== null && entry.kind !== "current" && (
                      <span className="block text-[10px] leading-tight text-muted-foreground">
                        {formatDelta(delta, dec)}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
            {spec.bands.length > 0 && (
              <div className="mt-1.5 space-y-0.5 border-t border-border-subtle/60 px-2 pt-1.5">
                {spec.bands.map((b, i) => (
                  <div
                    key={`band-info-${i}`}
                    className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-[10.5px] tabular-nums"
                  >
                    <span className="min-w-0 text-info [overflow-wrap:anywhere]">{b.label ?? "Zone"}</span>
                    <span className="shrink-0 font-mono text-muted-foreground">
                      {b.bottom.toFixed(dec)}–{b.top.toFixed(dec)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {resolvedReactions.length > 0 && (
            <div className="space-y-0.5 border-t border-border-subtle/70 pt-2">
              <div className="px-2 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {isVi ? "Phản ứng" : "Reactions"}
              </div>
              {resolvedReactions.map((r, i) => {
                const isSelected = selectedReactionIdx === i;
                const shortTime = formatCompactAxisLabel(r.timeLabel, allVisibleTimes);
                return (
                  <button
                    key={`rx-row-${i}`}
                    type="button"
                    onClick={() => {
                      setSelectedReactionIdx((prev) => (prev === i ? null : i));
                      setFocusedLevelPrice(r.price);
                    }}
                    className={cn(
                      "flex w-full cursor-pointer items-baseline gap-1.5 rounded-lg px-2 py-1.5 text-left text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSelected ? "bg-accent/70 text-foreground" : "hover:bg-background/50",
                    )}
                  >
                    <span
                      className={cn(
                        "shrink-0 font-mono font-semibold",
                        r.color === "destructive"
                          ? "text-bear"
                          : r.color === "success"
                            ? "text-bull"
                            : "text-warn",
                      )}
                    >
                      {i + 1}.
                    </span>
                    <span className="min-w-0 leading-snug text-foreground/90 [overflow-wrap:anywhere]">
                      <span className="mr-1 font-mono text-muted-foreground">{shortTime}</span>
                      {r.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </aside>
      </div>

      {/* Concept A's Compact Playbook Step Strip */}
      {steps.length > 0 && (
        <div
          data-slot="inline-chart-steps"
          className="space-y-2 border-t border-border-subtle/70 bg-muted/10 px-3.5 py-2.5"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleTogglePlay}
              className={cn(
                "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isPlaying
                  ? "border-primary/50 bg-primary/15 text-primary"
                  : "border-border/70 bg-background/60 text-foreground hover:border-primary/40",
              )}
            >
              {isPlaying ? <PauseIcon className="size-3" /> : <PlayIcon className="size-3" />}
              <span>{isPlaying ? (isVi ? "Dừng" : "Stop") : isVi ? "Phát" : "Play"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setActiveStepIdx(null);
              }}
              className={cn(
                "shrink-0 cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                activeStepIdx === null
                  ? "bg-foreground/10 font-semibold text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {isVi ? "Tất cả" : "All"}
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
                  "shrink-0 cursor-pointer rounded-md border px-2.5 py-1 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  activeStepIdx === idx
                    ? "border-primary/45 bg-primary/15 font-semibold text-primary"
                    : "border-transparent bg-muted/40 text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="mr-1 font-mono">{s.step}.</span>
                {s.title}
              </button>
            ))}
          </div>

          {activeStep && (
            <div className="flex items-baseline gap-2 rounded-md bg-muted/40 px-2.5 py-1.5 text-xs">
              <span className="shrink-0 font-mono text-[11px] font-semibold text-primary tabular-nums">
                {isVi ? "Bước" : "Step"} {activeStep.step}/{steps.length}
              </span>
              <span className="text-foreground/90">{activeStep.desc || activeStep.title}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
});

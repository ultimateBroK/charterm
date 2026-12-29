"use client";

import type { SyntaxHighlighterProps } from "@assistant-ui/react-streamdown";
import { PauseIcon, PlayIcon, XIcon } from "lucide-react";
import { type FC, memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CandlestickChart, type CandleDatum } from "@/components/charts/candlestick-chart";
import { formatCompactAxisLabel } from "@/components/panelui/candlestick-chart/candles";
import { FROSTED_CARD_SURFACE } from "@/components/panelui/frosted-surface";
import { Tabs } from "@/components/panelui/tabs";
import {
  computeSmartYDomain,
  isCurrentPriceLabel,
  mapSpecToChartOverlays,
  parseInlineChartSpec,
  resolveChartSteps,
  resolveReactionMarkers,
  type InlineChartSpec,
} from "@/lib/ai/inline-chart-spec";
import { useI18n } from "@/lib/i18n";
import { Skeleton } from "@/components/ui/skeleton";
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

type NarrowTab = "levels" | "reactions" | "steps";

const SERIES_CACHE_TTL_MS = 30_000;
const SERIES_CACHE = new Map<string, CachedSeriesEntry>();
const WIDE_BAR_WINDOWS = [36, 60, 90] as const;
const NARROW_BAR_WINDOWS = [24, 36, 60] as const;
const NARROW_BREAKPOINT = 620;

function classifyLevelTone(kind?: string): "bear" | "bull" | "neutral" {
  if (kind === "sell" || kind === "sl" || kind === "resistance" || kind === "bear" || kind === "reject") {
    return "bear";
  }
  if (kind === "buy" || kind === "tp" || kind === "support" || kind === "bull" || kind === "bounce") {
    return "bull";
  }
  return "neutral";
}

function classifyBandTone(kind?: string): "bear" | "bull" | "warn" | "info" {
  if (kind === "sell" || kind === "bear" || kind === "supply") return "bear";
  if (kind === "buy" || kind === "bull" || kind === "demand") return "bull";
  if (kind === "warn" || kind === "warning") return "warn";
  return "info";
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
          {spec.symbol} {spec.tf.toUpperCase()}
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
  const [barWindow, setBarWindow] = useState<number>(36);
  const [scaleMode, setScaleMode] = useState<"fit" | "candles">("fit");
  const [activeStepIdx, setActiveStepIdx] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hoveredCandleIdx, setHoveredCandleIdx] = useState(-1);
  const [focusedLevelPrice, setFocusedLevelPrice] = useState<number | null>(null);
  const [selectedReactionIdx, setSelectedReactionIdx] = useState<number | null>(null);
  const [narrowTab, setNarrowTab] = useState<NarrowTab>("levels");
  const rootRef = useRef<HTMLDivElement>(null);
  const ladderRef = useRef<HTMLElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const [ladderHeight, setLadderHeight] = useState(0);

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

  const isNarrow = containerWidth > 0 && containerWidth < NARROW_BREAKPOINT;

  // Keep candle bodies legible on narrow mobile/cockpit containers by clamping 90 -> 36.
  useEffect(() => {
    if (isNarrow && barWindow > 60) {
      setBarWindow(36);
    }
  }, [isNarrow, barWindow]);

  useEffect(() => {
    const el = ladderRef.current;
    if (!el || isNarrow || typeof ResizeObserver === "undefined") return;
    const update = () => setLadderHeight(Math.round(el.getBoundingClientRect().height));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isNarrow, seriesState.data]);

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

  const windowOptions = isNarrow ? NARROW_BAR_WINDOWS : WIDE_BAR_WINDOWS;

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

  // Sort resolved reactions chronologically left-to-right before numbering 1, 2, 3...
  const resolvedReactions = useMemo(() => {
    if (!spec) return [];
    const { resolved } = resolveReactionMarkers(visibleCandles, spec);
    return [...resolved].sort((a, b) => a.barIndex - b.barIndex);
  }, [visibleCandles, spec]);

  // Numbered pins ("1", "2") keep the plot clean and match the Reactions list 1:1.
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

  // Filter out AI-emitted "Current"/"Giá" rows whenever live lastClose is available
  // so the UI-injected live price is the single source of truth across plot and ladder.
  const cleanSpecLevels = useMemo(() => {
    if (!spec) return [];
    if (lastClose === null) return spec.levels;
    return spec.levels.filter((l) => !isCurrentPriceLabel(l.label));
  }, [spec, lastClose]);

  const { stepLevels, stepBands, stepMarkers } = useMemo(() => {
    if (!spec) return { stepLevels: [], stepBands: [], stepMarkers: [] };
    if (!activeStep) {
      return {
        stepLevels: cleanSpecLevels,
        stepBands: spec.bands,
        stepMarkers: compactMarkers,
      };
    }

    const stepPos = activeStepIdx ?? 0;
    const filteredLevels =
      stepHighlightSet.size > 0
        ? cleanSpecLevels.filter((l) => stepHighlightSet.has(l.price))
        : cleanSpecLevels;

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
  }, [spec, cleanSpecLevels, activeStep, activeStepIdx, stepHighlightSet, compactMarkers]);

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

  // Keep the plot clean: show a quiet live-price line + tag by default, and thicken/label
  // any spec level the user hovers or focuses in the ladder.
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

    if (lastClose !== null) {
      const matchesSpec = levels.some((l) => isSamePrice(l.price, lastClose, dec));
      if (!matchesSpec) {
        const isCurrentFocused = hasFocus && isSamePrice(lastClose, focusedLevelPrice, dec);
        levels.push({
          price: lastClose,
          label: lastClose.toFixed(dec),
          color: "primary",
          dashed: !isCurrentFocused,
          strokeWidth: isCurrentFocused ? 1.8 : 1,
          showLabel: true,
        });
      }
    }

    return { levels, bands: base.bands };
  }, [stepLevels, stepBands, yDomain, focusedLevelPrice, lastClose, dec]);

  // Unified price ladder sorted high -> low, inserting current close in its true price position.
  const ladderEntries = useMemo<LadderEntry[]>(() => {
    if (!spec) return [];
    const items: LadderEntry[] = cleanSpecLevels.map((l, idx) => ({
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
  }, [spec, cleanSpecLevels, lastClose, dec, activeStep, stepHighlightSet, isVi]);

  const selectedReaction =
    selectedReactionIdx !== null &&
    selectedReactionIdx >= 0 &&
    selectedReactionIdx < resolvedReactions.length
      ? resolvedReactions[selectedReactionIdx]!
      : null;

  // Match the SVG plot height to the desktop right rail so there is no dead band above/below the candles.
  const chartHeight = useMemo(() => {
    if (isNarrow) return 216;
    const bannerOffset = selectedReaction ? 42 : 0;
    const fallbackRail =
      ladderEntries.length * 36 +
      (spec?.bands.length ?? 0) * 22 +
      resolvedReactions.length * 32 +
      76;
    const targetRail = ladderHeight > 0 ? ladderHeight - 16 : fallbackRail;
    return Math.min(500, Math.max(360, targetRail - bannerOffset));
  }, [
    isNarrow,
    ladderHeight,
    ladderEntries.length,
    spec?.bands.length,
    resolvedReactions.length,
    selectedReaction,
  ]);

  if (!spec) {
    return (
      <div className="my-2 h-[300px] rounded-xl border border-border-subtle bg-card p-3 flex flex-col gap-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="flex-1 w-full rounded-lg" />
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
      <div className="my-2 h-[300px] rounded-xl border border-border-subtle bg-card p-3 flex flex-col gap-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="flex-1 w-full rounded-lg" />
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

  const toggleLevelFocus = (price: number) => {
    setFocusedLevelPrice((prev) => (prev !== null && isSamePrice(prev, price, dec) ? null : price));
  };

  const bandsList = spec.bands.length > 0 && (
    <div className={cn("border-t border-border-subtle/60 pt-2", isNarrow ? "space-y-1" : "space-y-1.5")}>
      {spec.bands.map((b, i) => {
        const tone = classifyBandTone(b.kind);
        const dotCls = cn(
          "size-1.5 shrink-0 rounded-full",
          tone === "bear" && "bg-bear",
          tone === "bull" && "bg-bull",
          tone === "warn" && "bg-warn",
          tone === "info" && "bg-info",
        );
        const labelCls = cn(
          "min-w-0 font-medium leading-tight",
          tone === "bear" && "text-bear",
          tone === "bull" && "text-bull",
          tone === "warn" && "text-warn",
          tone === "info" && "text-info",
        );

        if (!isNarrow) {
          return (
            <div key={`band-info-${i}`} className="flex flex-col gap-0.5 text-micro tabular-nums">
              <span className="flex min-w-0 items-center gap-1.5">
                <span aria-hidden="true" className={dotCls} />
                <span className={cn(labelCls, "truncate")}>{b.label ?? "Zone"}</span>
              </span>
              <span className="pl-3 font-mono text-muted-foreground">
                {b.bottom.toFixed(dec)}–{b.top.toFixed(dec)}
              </span>
            </div>
          );
        }

        return (
          <div
            key={`band-info-${i}`}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-micro tabular-nums"
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <span aria-hidden="true" className={dotCls} />
              <span className={cn(labelCls, "truncate")}>{b.label ?? "Zone"}</span>
            </span>
            <span className="shrink-0 whitespace-nowrap font-mono text-muted-foreground">
              {b.bottom.toFixed(dec)}–{b.top.toFixed(dec)}
            </span>
          </div>
        );
      })}
    </div>
  );

  const stepsControls = steps.length > 0 && (
    <div
      data-slot="inline-chart-steps"
      className={cn(
        "space-y-2",
        !isNarrow && "border-t border-border-subtle/70 bg-muted/10 px-3.5 py-2.5",
      )}
    >
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <button
          type="button"
          onClick={handleTogglePlay}
          className={cn(
            "inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-micro font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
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
            "h-7 shrink-0 cursor-pointer rounded-lg px-2.5 text-micro font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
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
              "h-7 shrink-0 cursor-pointer whitespace-nowrap rounded-lg border px-2.5 text-micro transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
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
        <div className="flex items-baseline gap-2 rounded-lg bg-muted/40 px-2.5 py-1.5 text-xs leading-snug">
          <span className="shrink-0 font-mono text-micro font-semibold text-primary tabular-nums">
            {isVi ? "Bước" : "Step"} {activeStep.step}/{steps.length}
          </span>
          <span className="text-foreground/90">{activeStep.desc || activeStep.title}</span>
        </div>
      )}
    </div>
  );

  const reactionsList = resolvedReactions.length > 0 && (
    <div className="space-y-0.5">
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
              "flex w-full cursor-pointer items-baseline gap-1.5 rounded-lg px-2 py-1.5 text-left text-micro transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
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
              <span
                className="mr-1 font-mono text-muted-foreground"
                title={
                  r.approximate
                    ? isVi
                      ? "Khớp gần đúng theo giá (chưa có barOffset)"
                      : "Matched by price proximity (no barOffset)"
                    : undefined
                }
              >
                {r.approximate ? "~" : ""}
                {shortTime}
              </span>
              {r.label}
            </span>
          </button>
        );
      })}
    </div>
  );

  const showReactionsTab = resolvedReactions.length > 0;
  const showStepsTab = steps.length > 0;
  const resolvedNarrowTab: NarrowTab =
    narrowTab === "reactions" && !showReactionsTab
      ? "levels"
      : narrowTab === "steps" && !showStepsTab
        ? "levels"
        : narrowTab;

  return (
    <div
      ref={rootRef}
      data-slot="inline-candle-chart"
      className={cn("@container/chart my-2 overflow-hidden rounded-xl", FROSTED_CARD_SURFACE)}
    >
      {/* Compact Header: 1 row on wide desktop, clean 2 rows on mobile/cockpit */}
      <div className="flex flex-col gap-2 border-b border-border-subtle/70 bg-muted/20 px-3 py-2.5 @[620px]/chart:flex-row @[620px]/chart:items-center @[620px]/chart:justify-between @[620px]/chart:px-3.5">
        <div className="flex min-w-0 items-baseline justify-between gap-2 @[620px]/chart:justify-start @[620px]/chart:gap-2.5">
          <span className="min-w-0 truncate text-sm font-semibold tracking-tight text-foreground">
            {spec.title ?? `${spec.symbol} ${spec.tf.toUpperCase()}`}
          </span>
          {activeBar && (
            <span
              data-slot="inline-chart-ohlc"
              className="flex shrink-0 items-baseline gap-x-1.5 font-mono text-micro tabular-nums text-muted-foreground"
            >
              {!isNarrow && <span>{formatCompactAxisLabel(activeBar.t, allVisibleTimes)}</span>}
              {hoveredCandleIdx >= 0 && !isNarrow ? (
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

        <div className="flex shrink-0 items-center justify-between gap-1.5 @[620px]/chart:justify-end">
          <Tabs
            variant="segmented"
            value={String(barWindow)}
            onValueChange={(v) => setBarWindow(Number(v))}
            className="gap-0"
          >
            <Tabs.List className="p-0.5 rounded-lg">
              {windowOptions.map((w) => (
                <Tabs.Trigger
                  key={w}
                  value={String(w)}
                  className="h-7 min-w-8 rounded-md px-2 font-mono text-micro tabular-nums data-active:text-primary @[620px]/chart:h-6.5"
                >
                  {w}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
          </Tabs>

          <Tabs
            variant="segmented"
            value={scaleMode}
            onValueChange={(v) => setScaleMode(v === "candles" ? "candles" : "fit")}
            className="gap-0"
          >
            <Tabs.List className="p-0.5 rounded-lg">
              <Tabs.Trigger
                value="fit"
                className="h-7 rounded-md px-2.5 text-micro data-active:text-primary @[620px]/chart:h-6.5"
              >
                {isVi ? "Khớp kèo" : "Fit"}
              </Tabs.Trigger>
              <Tabs.Trigger
                value="candles"
                className="h-7 rounded-md px-2.5 text-micro data-active:text-primary @[620px]/chart:h-6.5"
              >
                {isVi ? "Zoom nến" : "Candles"}
              </Tabs.Trigger>
            </Tabs.List>
          </Tabs>
        </div>
      </div>

      {/* Main Split Body: Desktop side-by-side / Narrow compact plot + tabbed drawer */}
      <div className="grid grid-cols-1 divide-y divide-border-subtle/70 @[620px]/chart:grid-cols-[minmax(0,1fr)_240px] @[620px]/chart:divide-x @[620px]/chart:divide-y-0">
        {/* Candlestick Plot (right-side price axis clears left X labels completely) */}
        <div className="flex min-w-0 flex-col justify-center overflow-hidden px-2.5 pt-2 pb-1.5 @[620px]/chart:px-3 @[620px]/chart:pt-2.5 @[620px]/chart:pb-2">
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
            yAxisSide="right"
            yAxisTicks={isNarrow ? 4 : 5}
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
                  {selectedReaction.approximate ? "~" : ""}
                  {formatCompactAxisLabel(selectedReaction.timeLabel, allVisibleTimes)}
                </span>
                <span className="ml-1.5 text-foreground">{selectedReaction.label}</span>
                <span className="ml-1.5 whitespace-nowrap font-mono tabular-nums text-muted-foreground">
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

        {/* Desktop Right Rail: Vertical Price Ladder + Symmetric Bands + Chronological Reactions */}
        {!isNarrow ? (
          <aside
            ref={ladderRef}
            data-slot="inline-chart-ladder"
            className="flex min-w-0 flex-col justify-between gap-3 bg-muted/15 p-2.5"
          >
            <div className="space-y-2">
              <div className="space-y-0.5">
                <div className="px-2 pb-1 text-micro font-semibold text-muted-foreground">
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
                      onClick={() => toggleLevelFocus(entry.price)}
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
                          entry.kind === "current" && "font-semibold text-primary",
                        )}
                      >
                        {entry.label}
                      </span>
                      <span className="shrink-0 text-right font-mono tabular-nums">
                        <span className="block text-micro font-semibold leading-tight text-foreground">
                          {entry.price.toFixed(dec)}
                        </span>
                        {delta !== null && entry.kind !== "current" && (
                          <span className="block text-micro leading-tight text-muted-foreground">
                            {formatDelta(delta, dec)}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              {spec.bands.length > 0 && <div className="px-2">{bandsList}</div>}
            </div>

            {resolvedReactions.length > 0 && (
              <div className="space-y-0.5 border-t border-border-subtle/70 pt-2">
                <div className="px-2 pb-0.5 text-micro font-semibold text-muted-foreground">
                  {isVi ? "Phản ứng" : "Reactions"}
                </div>
                {reactionsList}
              </div>
            )}
          </aside>
        ) : (
          /* Mobile & Cockpit Compact Tabbed Drawer (keeps total card height ~470px instead of 888px) */
          <div className="bg-muted/15 px-2.5 py-2">
            <Tabs
              variant="segmented"
              value={resolvedNarrowTab}
              onValueChange={(v) => setNarrowTab(v as NarrowTab)}
              className="gap-2"
            >
              <Tabs.List className="w-full p-0.5 rounded-lg">
                <Tabs.Trigger
                  value="levels"
                  className="h-7.5 flex-1 rounded-md px-2 text-micro font-medium"
                >
                  {isVi ? "Mức giá" : "Levels"}
                  <span className="font-mono text-muted-foreground">{ladderEntries.length}</span>
                </Tabs.Trigger>
                {showReactionsTab && (
                  <Tabs.Trigger
                    value="reactions"
                    className="h-7.5 flex-1 rounded-md px-2 text-micro font-medium"
                  >
                    {isVi ? "Phản ứng" : "Events"}
                    <span className="font-mono text-muted-foreground">{resolvedReactions.length}</span>
                  </Tabs.Trigger>
                )}
                {showStepsTab && (
                  <Tabs.Trigger
                    value="steps"
                    className="h-7.5 flex-1 rounded-md px-2 text-micro font-medium"
                  >
                    {isVi ? "Các bước" : "Steps"}
                    <span className="font-mono text-muted-foreground">{steps.length}</span>
                  </Tabs.Trigger>
                )}
              </Tabs.List>

              <Tabs.Content value="levels" className="space-y-2">
                <div
                  data-slot="inline-chart-ladder"
                  className="grid grid-cols-2 gap-1.5"
                >
                  {ladderEntries.map((entry) => {
                    const isFocused =
                      focusedLevelPrice !== null && isSamePrice(focusedLevelPrice, entry.price, dec);
                    const delta = lastClose !== null ? entry.price - lastClose : null;
                    return (
                      <button
                        key={entry.key}
                        type="button"
                        onClick={() => toggleLevelFocus(entry.price)}
                        className={cn(
                          "flex min-w-0 cursor-pointer items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          isFocused
                            ? "border-primary/45 bg-primary/10"
                            : entry.kind === "current"
                              ? "border-border/70 bg-background/70"
                              : "border-border/45 bg-background/35",
                          !entry.isActiveInStep && "opacity-45",
                        )}
                      >
                        <span className="min-w-0">
                          <span
                            className={cn(
                              "block truncate text-micro font-medium leading-tight",
                              entry.kind === "bear" && "text-bear",
                              entry.kind === "bull" && "text-bull",
                              entry.kind === "neutral" && "text-foreground/85",
                              entry.kind === "current" && "font-semibold text-primary",
                            )}
                          >
                            {entry.label}
                          </span>
                          {delta !== null && entry.kind !== "current" && (
                            <span className="block font-mono text-micro leading-tight text-muted-foreground tabular-nums">
                              {formatDelta(delta, dec)}
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 font-mono text-micro font-semibold text-foreground tabular-nums">
                          {entry.price.toFixed(dec)}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {spec.bands.length > 0 && bandsList}
              </Tabs.Content>

              {showReactionsTab && (
                <Tabs.Content value="reactions">{reactionsList}</Tabs.Content>
              )}

              {showStepsTab && (
                <Tabs.Content value="steps">{stepsControls}</Tabs.Content>
              )}
            </Tabs>
          </div>
        )}
      </div>

      {/* Desktop Playbook Step Strip */}
      {!isNarrow && stepsControls}
    </div>
  );
});

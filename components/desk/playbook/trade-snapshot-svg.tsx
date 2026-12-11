"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { cn } from "@/lib/utils";
import { FROSTED_TOOLTIP_SURFACE } from "@/components/panelui/frosted-surface";
import type { TradingCandle } from "@/lib/charts/types";
import { formatPlaybookPrice } from "./format";

export type SnapshotSemanticColor = "bull" | "bear" | "info" | "warning" | "muted";

export interface SnapshotLevelDef {
  id: string;
  price: number;
  tag: string;
  color: SnapshotSemanticColor;
  dashArray?: string;
  priority: number;
  subdued?: boolean;
}

export interface SnapshotEventNode {
  id: string;
  index: number;
  price: number;
  kind: "confirm" | "entry" | "tp1" | "tp2" | "be" | "sl" | "void";
  label: string;
  sublabel?: string;
  color: SnapshotSemanticColor;
  direction?: "buy" | "sell";
}

export interface SnapshotPositionBox {
  startIndex: number;
  endIndex: number;
  entryPrice: number;
  stopLoss: number;
  originalStopLoss?: number;
  beActive?: boolean;
  takeProfit1: number;
  takeProfit2: number;
  rrTp1?: number;
  rrTp2?: number;
  direction: "buy" | "sell";
}

export interface TradeSnapshotSvgProps {
  candles: readonly TradingCandle[];
  decimals: number;
  /** Fixed height in px, or omit / pass "auto" to fill parent flex container height. */
  height?: number | "auto";
  minHeight?: number;
  isVi: boolean;
  symbol: string;
  timeframe: string;
  levels: readonly SnapshotLevelDef[];
  positionBox?: SnapshotPositionBox | null;
  events: readonly SnapshotEventNode[];
  activeSpan?: { startIndex: number; endIndex: number } | null;
  referenceEntryPrice?: number | null;
  referenceRiskDist?: number | null;
  stance?: "buy" | "sell";
  ariaLabel: string;
}

const COLOR_STROKE: Record<SnapshotSemanticColor, string> = {
  bull: "var(--bull)",
  bear: "var(--bear)",
  info: "var(--info)",
  warning: "var(--warning)",
  muted: "var(--muted-foreground)",
};

const COLOR_PILL_BG: Record<SnapshotSemanticColor, string> = {
  bull: "color-mix(in oklab, var(--bull) 22%, var(--background))",
  bear: "color-mix(in oklab, var(--bear) 22%, var(--background))",
  info: "color-mix(in oklab, var(--info) 22%, var(--background))",
  warning: "color-mix(in oklab, var(--warning) 24%, var(--background))",
  muted: "color-mix(in oklab, var(--muted) 75%, var(--background))",
};

const PAD_LEFT = 8;
const PAD_TOP = 24;
const PAD_BOTTOM = 22;
const RIGHT_GUTTER = 88;
const MIN_PILL_GAP = 17;
const MIN_TICK_GAP = 12;

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function localDayKey(sec: number): string {
  const ms = sec < 1e11 ? sec * 1000 : sec;
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function formatAxisTime(sec: number, showDate: boolean, timeframe?: string): string {
  const ms = sec < 1e11 ? sec * 1000 : sec;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return "";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  const isDailyOrHigher = timeframe
    ? ["d1", "w1", "mn"].includes(timeframe.toLowerCase())
    : false;
  if (!showDate) return `${hh}:${min}`;
  if (isDailyOrHigher) return `${dd}/${mm}`;
  return `${dd}/${mm} ${hh}:${min}`;
}

function formatFullTime(sec: number): string {
  return formatAxisTime(sec, true);
}

export interface SnapshotXAxisTick {
  index: number;
  x: number;
  label: string;
  anchor: "start" | "middle" | "end";
}

function estimateTickWidth(label: string): number {
  return label.length * 6.0;
}

function computeTickBounds(
  x: number,
  label: string,
  anchor: "start" | "middle" | "end",
): { left: number; right: number } {
  const w = estimateTickWidth(label);
  if (anchor === "start") return { left: x, right: x + w };
  if (anchor === "end") return { left: x - w, right: x };
  return { left: x - w / 2, right: x + w / 2 };
}

/**
 * Builds collision-free X-axis ticks for TradeSnapshotSvg, guaranteeing zero overlapping
 * multi-day timestamps (e.g., H4/H1) regardless of container width.
 */
export function buildSnapshotXTicks(params: {
  candles: readonly Pick<TradingCandle, "time">[];
  plotLeft: number;
  plotRight: number;
  timeframe: string;
  indexToX: (idx: number) => number;
}): SnapshotXAxisTick[] {
  const { candles, plotLeft, plotRight, timeframe, indexToX } = params;
  const count = candles.length;
  if (count === 0) return [];

  const plotWidth = Math.max(1, plotRight - plotLeft);
  const spansMultiDay =
    count >= 2 && localDayKey(candles[0]!.time) !== localDayKey(candles[count - 1]!.time);
  const isDailyOrHigher = ["d1", "w1", "mn"].includes(timeframe.toLowerCase());
  const formatTf = isDailyOrHigher ? timeframe : undefined;

  const makeLabel = (sec: number, compactDateOnly = false): string => {
    if (compactDateOnly) return formatAxisTime(sec, true, "d1");
    return formatAxisTime(sec, spansMultiDay, formatTf);
  };

  const firstX = Math.max(plotLeft, indexToX(0));
  const firstLabel = makeLabel(candles[0]!.time);
  const firstTick: SnapshotXAxisTick = {
    index: 0,
    x: firstX,
    label: firstLabel,
    anchor: "start",
  };
  if (count === 1) return [firstTick];

  const lastIdx = count - 1;
  const lastX = Math.min(plotRight, indexToX(lastIdx));
  const lastLabel = makeLabel(candles[lastIdx]!.time);
  let lastTick: SnapshotXAxisTick = {
    index: lastIdx,
    x: lastX,
    label: lastLabel,
    anchor: "end",
  };

  let firstBounds = computeTickBounds(firstTick.x, firstTick.label, "start");
  let lastBounds = computeTickBounds(lastTick.x, lastTick.label, "end");

  if (firstBounds.right + MIN_TICK_GAP > lastBounds.left) {
    if (spansMultiDay) {
      firstTick.label = makeLabel(candles[0]!.time, true);
      lastTick = { ...lastTick, label: makeLabel(candles[lastIdx]!.time, true) };
      firstBounds = computeTickBounds(firstTick.x, firstTick.label, "start");
      lastBounds = computeTickBounds(lastTick.x, lastTick.label, "end");
    }
    if (firstBounds.right + MIN_TICK_GAP > lastBounds.left) {
      return [firstTick];
    }
  }

  const desired = clamp(
    Math.floor(plotWidth / (spansMultiDay && !isDailyOrHigher ? 116 : 74)),
    2,
    spansMultiDay && !isDailyOrHigher ? 5 : 6,
  );

  const kept: SnapshotXAxisTick[] = [firstTick];
  let prevRight = firstBounds.right;
  const seenIndices = new Set<number>([0, lastIdx]);

  for (let t = 1; t < desired - 1; t++) {
    const idx = Math.round((t / (desired - 1)) * lastIdx);
    if (seenIndices.has(idx)) continue;
    seenIndices.add(idx);

    const x = indexToX(idx);
    const label = makeLabel(candles[idx]!.time);
    const bounds = computeTickBounds(x, label, "middle");
    if (bounds.left >= prevRight + MIN_TICK_GAP && bounds.right + MIN_TICK_GAP <= lastBounds.left) {
      kept.push({ index: idx, x, label, anchor: "middle" });
      prevRight = bounds.right;
    }
  }

  kept.push(lastTick);
  return kept;
}

interface PlacedLevelPill extends SnapshotLevelDef {
  exactY: number;
  pillY: number;
}

/**
 * Resolves vertical collisions among right-axis price pills so tags never overlap each other
 * while keeping leader ticks anchored to exact price coordinates.
 */
function resolvePillPositions(
  items: Array<SnapshotLevelDef & { exactY: number }>,
  minY: number,
  maxY: number,
): PlacedLevelPill[] {
  if (items.length === 0) return [];
  const sorted = [...items].sort((a, b) => a.exactY - b.exactY || b.priority - a.priority);
  const placed: PlacedLevelPill[] = sorted.map((item) => ({
    ...item,
    pillY: clamp(item.exactY, minY, maxY),
  }));

  // Forward pass: push overlapping lower pills down
  for (let i = 1; i < placed.length; i++) {
    const prev = placed[i - 1]!;
    const curr = placed[i]!;
    if (curr.pillY - prev.pillY < MIN_PILL_GAP) {
      curr.pillY = prev.pillY + MIN_PILL_GAP;
    }
  }
  // Backward pass: clamp to bottom edge and nudge upper pills up if needed
  const last = placed[placed.length - 1]!;
  if (last.pillY > maxY) {
    last.pillY = maxY;
    for (let i = placed.length - 2; i >= 0; i--) {
      const next = placed[i + 1]!;
      const curr = placed[i]!;
      if (next.pillY - curr.pillY < MIN_PILL_GAP) {
        curr.pillY = Math.max(minY, next.pillY - MIN_PILL_GAP);
      }
    }
  }

  return placed;
}

export function TradeSnapshotSvg({
  candles,
  decimals,
  height = 240,
  minHeight = 240,
  isVi,
  symbol,
  timeframe,
  levels,
  positionBox,
  events,
  activeSpan,
  referenceEntryPrice,
  referenceRiskDist,
  stance,
  ariaLabel,
}: TradeSnapshotSvgProps) {
  const isAutoHeight = height === "auto";
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number }>({
    width: 460,
    height: isAutoHeight ? Math.max(minHeight, 320) : height,
  });
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const uid = useId().replace(/:/g, "");

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const nextW = el.clientWidth > 0 ? el.clientWidth : 460;
      const nextH = isAutoHeight
        ? Math.max(minHeight, el.clientHeight > 0 ? el.clientHeight : minHeight)
        : height;
      setSize((prev) =>
        prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH },
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [height, isAutoHeight, minHeight]);

  const width = size.width;
  const effectiveHeight = isAutoHeight ? size.height : height;

  // Reset hover index when candles array changes dramatically
  useEffect(() => {
    setHoverIdx((prev) => (prev != null && prev < candles.length ? prev : null));
  }, [candles.length]);

  const plotLeft = PAD_LEFT;
  const plotRight = Math.max(plotLeft + 120, width - RIGHT_GUTTER);
  const plotWidth = plotRight - plotLeft;
  const plotTop = PAD_TOP;
  const plotBottom = Math.max(plotTop + 80, effectiveHeight - PAD_BOTTOM);
  const plotHeight = plotBottom - plotTop;

  const { yMin, yMax, visibleLevels } = useMemo(() => {
    if (candles.length === 0) {
      return { yMin: 0, yMax: 1, visibleLevels: [] as SnapshotLevelDef[] };
    }
    let candleMin = Infinity;
    let candleMax = -Infinity;
    for (const bar of candles) {
      if (bar.low < candleMin) candleMin = bar.low;
      if (bar.high > candleMax) candleMax = bar.high;
    }
    const candleSpan = Math.max(candleMax - candleMin, Math.abs(candleMax) * 0.0005 || 1e-5);
    const maxAllowedSpan = candleSpan * 3.4;

    let dMin = candleMin;
    let dMax = candleMax;
    const prioritized = [...levels].sort((a, b) => b.priority - a.priority);
    for (const lvl of prioritized) {
      if (!Number.isFinite(lvl.price)) continue;
      const nextMin = Math.min(dMin, lvl.price);
      const nextMax = Math.max(dMax, lvl.price);
      if (nextMax - nextMin <= maxAllowedSpan) {
        dMin = nextMin;
        dMax = nextMax;
      }
    }

    const pad = Math.max((dMax - dMin) * 0.13, candleSpan * 0.08);
    const min = dMin - pad;
    const max = dMax + pad;
    const vis = levels.filter((lvl) => Number.isFinite(lvl.price) && lvl.price >= min && lvl.price <= max);
    return { yMin: min, yMax: max, visibleLevels: vis };
  }, [candles, levels]);

  const ySpan = Math.max(yMax - yMin, 1e-9);
  const priceToY = useCallback(
    (price: number) => plotTop + ((yMax - price) / ySpan) * plotHeight,
    [plotHeight, plotTop, yMax, ySpan],
  );

  const count = candles.length;
  const stepX = count > 0 ? plotWidth / count : plotWidth;
  const bodyWidth = clamp(stepX * 0.64, 2, 11);
  const indexToX = useCallback(
    (idx: number) => plotLeft + (idx + 0.5) * stepX,
    [plotLeft, stepX],
  );

  const placedPills = useMemo(() => {
    const withY = visibleLevels.map((lvl) => ({
      ...lvl,
      exactY: priceToY(lvl.price),
    }));
    return resolvePillPositions(withY, plotTop + 8, plotBottom - 8);
  }, [plotBottom, plotTop, priceToY, visibleLevels]);

  const gridTicks = useMemo(() => {
    const rows = effectiveHeight >= 340 ? 5 : 4;
    const out: Array<{ price: number; y: number; hideLabel: boolean }> = [];
    for (let i = 0; i <= rows; i++) {
      const ratio = i / rows;
      const price = yMax - ratio * ySpan;
      const y = plotTop + ratio * plotHeight;
      const collidesWithPill = placedPills.some((pill) => Math.abs(pill.pillY - y) < 13);
      out.push({ price, y, hideLabel: collidesWithPill });
    }
    return out;
  }, [effectiveHeight, placedPills, plotHeight, plotTop, yMax, ySpan]);

  const xTicks = useMemo(
    () =>
      buildSnapshotXTicks({
        candles,
        plotLeft,
        plotRight,
        timeframe,
        indexToX,
      }),
    [candles, indexToX, plotLeft, plotRight, timeframe],
  );

  // Build trajectory polyline through chronological execution milestones (entry -> tp1 -> exit)
  const trajectoryPoints = useMemo(() => {
    const ordered = events
      .filter(
        (ev) =>
          ev.index >= 0 &&
          ev.index < count &&
          (ev.kind === "entry" || ev.kind === "tp1" || ev.kind === "tp2" || ev.kind === "be" || ev.kind === "sl"),
      )
      .sort((a, b) => a.index - b.index);
    if (ordered.length < 2) return null;
    const lastKind = ordered[ordered.length - 1]!.kind;
    const stroke =
      lastKind === "sl"
        ? "var(--bear)"
        : lastKind === "tp2" || lastKind === "tp1" || lastKind === "be"
          ? "var(--bull)"
          : "var(--info)";
    const pts = ordered
      .map((ev) => `${indexToX(ev.index).toFixed(1)},${clamp(priceToY(ev.price), plotTop, plotBottom).toFixed(1)}`)
      .join(" ");
    return { pts, stroke };
  }, [count, events, indexToX, plotBottom, plotTop, priceToY]);

  // Compute collision-free event callout badge positions
  const placedEventBadges = useMemo(() => {
    const out: Array<
      SnapshotEventNode & {
        cx: number;
        cy: number;
        badgeX: number;
        badgeY: number;
        badgeW: number;
        showBadge: boolean;
      }
    > = [];
    const sorted = [...events]
      .filter((ev) => ev.index >= 0 && ev.index < count)
      .sort((a, b) => a.index - b.index);

    const occupied: Array<{ x1: number; x2: number; y: number }> = [];

    for (const ev of sorted) {
      const bar = candles[ev.index]!;
      const cx = indexToX(ev.index);
      const cy = clamp(priceToY(ev.price), plotTop + 4, plotBottom - 4);
      const textStr = ev.sublabel ? `${ev.label} ${ev.sublabel}` : ev.label;
      const badgeW = Math.max(30, textStr.length * 6.2 + 12);
      const showBadge = ev.kind !== "confirm" && textStr.length > 0;

      // Prefer placing pill cleanly above high or below low of the event bar
      const highY = priceToY(bar.high);
      const lowY = priceToY(bar.low);
      const preferAbove =
        ev.kind === "entry"
          ? ev.direction === "sell"
          : ev.kind === "tp1" || ev.kind === "tp2"
            ? ev.direction !== "sell"
            : cy < plotTop + plotHeight * 0.5;

      let badgeY = preferAbove ? Math.max(plotTop + 10, highY - 15) : Math.min(plotBottom - 10, lowY + 15);
      const badgeX = clamp(cx, plotLeft + badgeW / 2 + 2, plotRight - badgeW / 2 - 2);

      if (showBadge) {
        // Avoid overlapping a previously placed badge
        for (const box of occupied) {
          const xOverlap = !(badgeX + badgeW / 2 + 4 < box.x1 || badgeX - badgeW / 2 - 4 > box.x2);
          if (xOverlap && Math.abs(badgeY - box.y) < 18) {
            const altY = preferAbove
              ? Math.min(plotBottom - 10, lowY + 15)
              : Math.max(plotTop + 10, highY - 15);
            const altClash = occupied.some(
              (o) => !(badgeX + badgeW / 2 + 4 < o.x1 || badgeX - badgeW / 2 - 4 > o.x2) && Math.abs(altY - o.y) < 18,
            );
            badgeY = !altClash ? altY : clamp(box.y + (preferAbove ? -18 : 18), plotTop + 10, plotBottom - 10);
          }
        }
        occupied.push({ x1: badgeX - badgeW / 2, x2: badgeX + badgeW / 2, y: badgeY });
      }

      out.push({ ...ev, cx, cy, badgeX, badgeY, badgeW, showBadge });
    }
    return out;
  }, [candles, count, events, indexToX, plotBottom, plotHeight, plotLeft, plotRight, plotTop, priceToY]);

  const resolvePointerIdx = useCallback(
    (clientX: number) => {
      const el = containerRef.current;
      if (!el || count === 0) return null;
      const rect = el.getBoundingClientRect();
      const relX = clientX - rect.left - plotLeft;
      if (relX < 0 || relX > plotWidth) return null;
      return clamp(Math.floor(relX / stepX), 0, count - 1);
    },
    [count, plotLeft, plotWidth, stepX],
  );

  const handlePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const idx = resolvePointerIdx(e.clientX);
      setHoverIdx(idx);
    },
    [resolvePointerIdx],
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (count === 0) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        setHoverIdx((prev) => (prev == null ? 0 : Math.min(count - 1, prev + 1)));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setHoverIdx((prev) => (prev == null ? count - 1 : Math.max(0, prev - 1)));
      } else if (e.key === "Escape") {
        setHoverIdx(null);
      }
    },
    [count],
  );

  const hoveredBar = hoverIdx != null ? candles[hoverIdx] ?? null : null;
  const hoveredR = useMemo(() => {
    if (!hoveredBar || referenceEntryPrice == null || !referenceRiskDist || referenceRiskDist <= 0 || !stance) {
      return null;
    }
    const diff = stance === "buy" ? hoveredBar.close - referenceEntryPrice : referenceEntryPrice - hoveredBar.close;
    return diff / referenceRiskDist;
  }, [hoveredBar, referenceEntryPrice, referenceRiskDist, stance]);

  // Compute TradingView-style x-bounded risk/reward position box coordinates
  const renderedBox = useMemo(() => {
    if (!positionBox || count === 0) return null;
    const sIdx = clamp(positionBox.startIndex, 0, count - 1);
    const eIdx = clamp(positionBox.endIndex, sIdx, count - 1);
    const x1 = Math.max(plotLeft, indexToX(sIdx) - stepX * 0.35);
    const x2 = Math.min(plotRight, indexToX(eIdx) + stepX * 0.5);
    const w = Math.max(8, x2 - x1);

    const clampY = (p: number) => clamp(priceToY(p), plotTop, plotBottom);
    const yEntry = clampY(positionBox.entryPrice);
    const ySl = clampY(positionBox.originalStopLoss ?? positionBox.stopLoss);
    const yTp1 = clampY(positionBox.takeProfit1);
    const yTp2 = clampY(positionBox.takeProfit2);

    return {
      x: x1,
      width: w,
      riskTop: Math.min(yEntry, ySl),
      riskH: Math.max(0, Math.abs(ySl - yEntry)),
      tp1Top: Math.min(yEntry, yTp1),
      tp1H: Math.max(0, Math.abs(yTp1 - yEntry)),
      tp2Top: Math.min(yTp1, yTp2),
      tp2H: Math.max(0, Math.abs(yTp2 - yTp1)),
      beActive: Boolean(positionBox.beActive),
      rrTp1: positionBox.rrTp1,
      rrTp2: positionBox.rrTp2,
    };
  }, [count, indexToX, plotBottom, plotLeft, plotRight, plotTop, positionBox, priceToY, stepX]);

  return (
    <figure className={isAutoHeight ? "relative m-0 flex flex-1 min-h-0 w-full flex-col select-none" : "relative m-0 w-full select-none"}>
      <div
        ref={containerRef}
        tabIndex={0}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setHoverIdx(null)}
        onKeyDown={handleKeyDown}
        style={
          isAutoHeight
            ? { minHeight, touchAction: "pan-y" }
            : { height: effectiveHeight, touchAction: "pan-y" }
        }
        className={
          isAutoHeight
            ? "relative flex-1 min-h-0 w-full overflow-hidden rounded-lg bg-background outline-none focus-visible:ring-2 focus-visible:ring-ring"
            : "relative w-full overflow-hidden rounded-lg bg-background outline-none focus-visible:ring-2 focus-visible:ring-ring"
        }
      >
        {/* Top-left floating OHLC / R HUD when hovering or keyboard-scrubbing */}
        {hoveredBar ? (
          <div
            aria-live="off"
            className={cn(
              "pointer-events-none absolute left-2 top-1 z-10 flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg px-2 py-0.5 font-mono text-[11px] tabular-nums",
              FROSTED_TOOLTIP_SURFACE,
            )}
          >
            <span className="text-muted-foreground">{formatFullTime(hoveredBar.time)}</span>
            <span>
              <span className="text-muted-foreground">O</span> {formatPlaybookPrice(hoveredBar.open, decimals)}
            </span>
            <span>
              <span className="text-muted-foreground">H</span> {formatPlaybookPrice(hoveredBar.high, decimals)}
            </span>
            <span>
              <span className="text-muted-foreground">L</span> {formatPlaybookPrice(hoveredBar.low, decimals)}
            </span>
            <span className={hoveredBar.close >= hoveredBar.open ? "text-bull font-semibold" : "text-bear font-semibold"}>
              <span className="text-muted-foreground font-normal">C</span> {formatPlaybookPrice(hoveredBar.close, decimals)}
            </span>
            {hoveredR != null && Number.isFinite(hoveredR) ? (
              <span className={hoveredR >= 0 ? "text-bull font-semibold" : "text-bear font-semibold"}>
                {hoveredR >= 0 ? "+" : ""}
                {hoveredR.toFixed(2)}R
              </span>
            ) : null}
          </div>
        ) : null}

        <svg
          role="img"
          aria-label={ariaLabel}
          width={width}
          height={effectiveHeight}
          viewBox={`0 0 ${width} ${effectiveHeight}`}
          className={isAutoHeight ? "absolute inset-0 block size-full" : "block size-full"}
        >
          <title>{ariaLabel}</title>
          <defs>
            <clipPath id={`plot-clip-${uid}`}>
              <rect x={plotLeft} y={plotTop} width={plotWidth} height={plotHeight} />
            </clipPath>
            <pattern
              id={`be-hatch-${uid}`}
              width="6"
              height="6"
              patternTransform="rotate(45 0 0)"
              patternUnits="userSpaceOnUse"
            >
              <line x1="0" y1="0" x2="0" y2="6" stroke="var(--bear)" strokeOpacity="0.16" strokeWidth="1.2" />
            </pattern>
          </defs>

          {/* 1. Horizontal grid lines */}
          <g aria-hidden="true">
            {gridTicks.map((tick, idx) => (
              <g key={idx}>
                <line
                  x1={plotLeft}
                  x2={plotRight}
                  y1={tick.y}
                  y2={tick.y}
                  stroke="var(--border)"
                  strokeOpacity={0.25}
                  strokeDasharray="3 5"
                  strokeWidth={1}
                />
                {!tick.hideLabel ? (
                  <text
                    x={plotRight + 6}
                    y={tick.y + 3}
                    fill="var(--muted-foreground)"
                    fillOpacity={0.72}
                    fontSize={9.5}
                    fontFamily="var(--font-mono, ui-monospace, monospace)"
                  >
                    {formatPlaybookPrice(tick.price, decimals)}
                  </text>
                ) : null}
              </g>
            ))}
          </g>

          {/* 2. TradingView-style X-bounded Risk / Reward Position Box */}
          {renderedBox ? (
            <g clipPath={`url(#plot-clip-${uid})`} aria-hidden="true">
              {renderedBox.riskH > 1 ? (
                <>
                  <rect
                    x={renderedBox.x}
                    y={renderedBox.riskTop}
                    width={renderedBox.width}
                    height={renderedBox.riskH}
                    fill={renderedBox.beActive ? `url(#be-hatch-${uid})` : "var(--bear)"}
                    fillOpacity={renderedBox.beActive ? 0.65 : 0.11}
                  />
                  {!renderedBox.beActive ? (
                    <rect
                      x={renderedBox.x}
                      y={renderedBox.riskTop}
                      width={2}
                      height={renderedBox.riskH}
                      fill="var(--bear)"
                      fillOpacity={0.65}
                    />
                  ) : null}
                  {renderedBox.riskH >= 18 && renderedBox.width >= 48 ? (
                    <text
                      x={renderedBox.x + 6}
                      y={renderedBox.riskTop + renderedBox.riskH / 2 + 3}
                      fill="var(--bear)"
                      fillOpacity={renderedBox.beActive ? 0.35 : 0.65}
                      fontSize={9}
                      fontWeight={600}
                      fontFamily="var(--font-mono, ui-monospace, monospace)"
                    >
                      {renderedBox.beActive ? "BE" : "-1.0R"}
                    </text>
                  ) : null}
                </>
              ) : null}

              {renderedBox.tp1H > 1 ? (
                <>
                  <rect
                    x={renderedBox.x}
                    y={renderedBox.tp1Top}
                    width={renderedBox.width}
                    height={renderedBox.tp1H}
                    fill="var(--bull)"
                    fillOpacity={0.09}
                  />
                  <rect
                    x={renderedBox.x}
                    y={renderedBox.tp1Top}
                    width={2}
                    height={renderedBox.tp1H}
                    fill="var(--bull)"
                    fillOpacity={0.55}
                  />
                  {renderedBox.tp1H >= 18 && renderedBox.width >= 52 && renderedBox.rrTp1 ? (
                    <text
                      x={renderedBox.x + 6}
                      y={renderedBox.tp1Top + renderedBox.tp1H / 2 + 3}
                      fill="var(--bull)"
                      fillOpacity={0.72}
                      fontSize={9}
                      fontWeight={600}
                      fontFamily="var(--font-mono, ui-monospace, monospace)"
                    >
                      +{renderedBox.rrTp1.toFixed(1)}R
                    </text>
                  ) : null}
                </>
              ) : null}

              {renderedBox.tp2H > 1 ? (
                <>
                  <rect
                    x={renderedBox.x}
                    y={renderedBox.tp2Top}
                    width={renderedBox.width}
                    height={renderedBox.tp2H}
                    fill="var(--bull)"
                    fillOpacity={0.15}
                  />
                  <rect
                    x={renderedBox.x}
                    y={renderedBox.tp2Top}
                    width={2}
                    height={renderedBox.tp2H}
                    fill="var(--bull)"
                    fillOpacity={0.85}
                  />
                  {renderedBox.tp2H >= 18 && renderedBox.width >= 52 && renderedBox.rrTp2 ? (
                    <text
                      x={renderedBox.x + 6}
                      y={renderedBox.tp2Top + renderedBox.tp2H / 2 + 3}
                      fill="var(--bull)"
                      fillOpacity={0.85}
                      fontSize={9}
                      fontWeight={600}
                      fontFamily="var(--font-mono, ui-monospace, monospace)"
                    >
                      +{renderedBox.rrTp2.toFixed(1)}R
                    </text>
                  ) : null}
                </>
              ) : null}
            </g>
          ) : null}

          {/* 3. Horizontal reference price lines (SL, Entry/BE, TP1, TP2) */}
          <g clipPath={`url(#plot-clip-${uid})`} aria-hidden="true">
            {placedPills.map((lvl) => (
              <line
                key={lvl.id}
                x1={plotLeft}
                x2={plotRight}
                y1={lvl.exactY}
                y2={lvl.exactY}
                stroke={COLOR_STROKE[lvl.color]}
                strokeWidth={lvl.subdued ? 0.9 : 1.1}
                strokeOpacity={lvl.subdued ? 0.35 : 0.72}
                strokeDasharray={lvl.dashArray ?? "4 3"}
              />
            ))}
          </g>

          {/* 4. Subtle vertical event guides */}
          <g clipPath={`url(#plot-clip-${uid})`} aria-hidden="true">
            {placedEventBadges.map((ev) => (
              <line
                key={`guide-${ev.id}`}
                x1={ev.cx}
                x2={ev.cx}
                y1={plotTop}
                y2={plotBottom}
                stroke={COLOR_STROKE[ev.color]}
                strokeOpacity={ev.kind === "confirm" ? 0.16 : 0.28}
                strokeWidth={1}
                strokeDasharray="2 3"
              />
            ))}
          </g>

          {/* 5. Candlesticks with active-trade spotlight */}
          <g clipPath={`url(#plot-clip-${uid})`} aria-hidden="true">
            {candles.map((bar, idx) => {
              const cx = indexToX(idx);
              const rising = bar.close >= bar.open;
              const fill = rising ? "var(--bull)" : "var(--bear)";
              const yHigh = priceToY(bar.high);
              const yLow = priceToY(bar.low);
              const yOpen = priceToY(bar.open);
              const yClose = priceToY(bar.close);
              const bodyTop = Math.min(yOpen, yClose);
              const rawBodyH = Math.abs(yClose - yOpen);
              const bodyH = Math.max(1.5, rawBodyH);
              const inActiveSpan =
                !activeSpan || (idx >= activeSpan.startIndex && idx <= activeSpan.endIndex);
              const isHovered = hoverIdx === idx;
              const opacity = isHovered ? 1 : inActiveSpan ? 0.95 : 0.45;

              return (
                <g key={bar.time} opacity={opacity}>
                  {isHovered ? (
                    <rect
                      x={cx - stepX / 2}
                      y={plotTop}
                      width={stepX}
                      height={plotHeight}
                      fill="var(--foreground)"
                      fillOpacity={0.05}
                    />
                  ) : null}
                  <line
                    x1={cx}
                    x2={cx}
                    y1={yHigh}
                    y2={yLow}
                    stroke={fill}
                    strokeWidth={1.25}
                    strokeLinecap="round"
                  />
                  <rect
                    x={cx - bodyWidth / 2}
                    y={rawBodyH < 1.5 ? bodyTop - (1.5 - rawBodyH) / 2 : bodyTop}
                    width={bodyWidth}
                    height={bodyH}
                    rx={1}
                    fill={fill}
                  />
                </g>
              );
            })}
          </g>

          {/* 6. Trade trajectory polyline (Entry -> TP1 -> Exit) */}
          {trajectoryPoints ? (
            <polyline
              clipPath={`url(#plot-clip-${uid})`}
              points={trajectoryPoints.pts}
              fill="none"
              stroke={trajectoryPoints.stroke}
              strokeWidth={1.5}
              strokeOpacity={0.85}
              strokeDasharray="4 3"
              aria-hidden="true"
            />
          ) : null}

          {/* 7. Precision event nodes & collision-avoided callout badges */}
          <g aria-hidden="true">
            {placedEventBadges.map((ev) => {
              const stroke = COLOR_STROKE[ev.color];
              const pillBg = COLOR_PILL_BG[ev.color];
              const textStr = ev.sublabel ? `${ev.label} ${ev.sublabel}` : ev.label;

              return (
                <g key={`ev-${ev.id}`}>
                  {ev.showBadge ? (
                    <line
                      x1={ev.cx}
                      y1={ev.cy}
                      x2={ev.badgeX}
                      y2={ev.badgeY}
                      stroke={stroke}
                      strokeOpacity={0.55}
                      strokeWidth={1}
                    />
                  ) : null}

                  {ev.kind === "confirm" ? (
                    <polygon
                      points={`${ev.cx},${ev.cy - 4} ${ev.cx + 4},${ev.cy} ${ev.cx},${ev.cy + 4} ${ev.cx - 4},${ev.cy}`}
                      fill={stroke}
                      stroke="var(--background)"
                      strokeWidth={1.2}
                    />
                  ) : ev.kind === "entry" ? (
                    <>
                      <circle
                        cx={ev.cx}
                        cy={ev.cy}
                        r={4.2}
                        fill={stroke}
                        stroke="var(--background)"
                        strokeWidth={1.8}
                      />
                    </>
                  ) : (
                    <circle
                      cx={ev.cx}
                      cy={ev.cy}
                      r={4.5}
                      fill={stroke}
                      stroke="var(--background)"
                      strokeWidth={1.8}
                    />
                  )}

                  {ev.showBadge ? (
                    <g>
                      <rect
                        x={ev.badgeX - ev.badgeW / 2}
                        y={ev.badgeY - 8.5}
                        width={ev.badgeW}
                        height={17}
                        rx={4.5}
                        fill={pillBg}
                        stroke={stroke}
                        strokeOpacity={0.75}
                        strokeWidth={0.9}
                      />
                      <text
                        x={ev.badgeX}
                        y={ev.badgeY + 3.2}
                        textAnchor="middle"
                        fill={stroke}
                        fontSize={9.5}
                        fontWeight={700}
                        fontFamily="var(--font-mono, ui-monospace, monospace)"
                      >
                        {textStr}
                      </text>
                    </g>
                  ) : null}
                </g>
              );
            })}
          </g>

          {/* 8. Interactive crosshair */}
          {hoveredBar && hoverIdx != null ? (
            <g aria-hidden="true">
              <line
                x1={indexToX(hoverIdx)}
                x2={indexToX(hoverIdx)}
                y1={plotTop}
                y2={plotBottom}
                stroke="var(--foreground)"
                strokeOpacity={0.32}
                strokeDasharray="3 3"
                strokeWidth={1}
              />
              <line
                x1={plotLeft}
                x2={plotRight}
                y1={priceToY(hoveredBar.close)}
                y2={priceToY(hoveredBar.close)}
                stroke="var(--foreground)"
                strokeOpacity={0.28}
                strokeDasharray="3 3"
                strokeWidth={1}
              />
            </g>
          ) : null}

          {/* 9. Dedicated Right Price Gutter (collision-resolved semantic pills) */}
          <g aria-hidden="true">
            <line
              x1={plotRight}
              x2={plotRight}
              y1={plotTop}
              y2={plotBottom}
              stroke="var(--border)"
              strokeOpacity={0.65}
              strokeWidth={1}
            />

            {placedPills.map((pill) => {
              const stroke = COLOR_STROKE[pill.color];
              const bg = COLOR_PILL_BG[pill.color];
              const needsLeader = Math.abs(pill.pillY - pill.exactY) > 1.5;
              return (
                <g key={`pill-${pill.id}`} opacity={pill.subdued ? 0.65 : 1}>
                  {needsLeader ? (
                    <polyline
                      points={`${plotRight},${pill.exactY} ${plotRight + 3},${pill.exactY} ${plotRight + 5},${pill.pillY}`}
                      fill="none"
                      stroke={stroke}
                      strokeOpacity={0.75}
                      strokeWidth={1}
                    />
                  ) : (
                    <line
                      x1={plotRight}
                      x2={plotRight + 4}
                      y1={pill.pillY}
                      y2={pill.pillY}
                      stroke={stroke}
                      strokeWidth={1.1}
                    />
                  )}
                  <rect
                    x={plotRight + 4}
                    y={pill.pillY - 7.5}
                    width={RIGHT_GUTTER - 6}
                    height={15}
                    rx={4}
                    fill={bg}
                    stroke={stroke}
                    strokeOpacity={pill.subdued ? 0.45 : 0.78}
                    strokeWidth={0.85}
                  />
                  <text
                    x={plotRight + 8}
                    y={pill.pillY + 3}
                    fill={stroke}
                    fontSize={9}
                    fontWeight={700}
                    fontFamily="var(--font-mono, ui-monospace, monospace)"
                  >
                    {pill.tag}
                  </text>
                  <text
                    x={width - 5}
                    y={pill.pillY + 3}
                    textAnchor="end"
                    fill="var(--foreground)"
                    fontSize={9}
                    fontWeight={600}
                    fontFamily="var(--font-mono, ui-monospace, monospace)"
                  >
                    {formatPlaybookPrice(pill.price, decimals)}
                  </text>
                </g>
              );
            })}

            {/* Hover close price tag on right gutter */}
            {hoveredBar ? (
              <g>
                <rect
                  x={plotRight + 4}
                  y={clamp(priceToY(hoveredBar.close), plotTop + 8, plotBottom - 8) - 8}
                  width={RIGHT_GUTTER - 6}
                  height={16}
                  rx={3.5}
                  fill="var(--foreground)"
                />
                <text
                  x={plotRight + 4 + (RIGHT_GUTTER - 6) / 2}
                  y={clamp(priceToY(hoveredBar.close), plotTop + 8, plotBottom - 8) + 3.2}
                  textAnchor="middle"
                  fill="var(--background)"
                  fontSize={9.5}
                  fontWeight={700}
                  fontFamily="var(--font-mono, ui-monospace, monospace)"
                >
                  {formatPlaybookPrice(hoveredBar.close, decimals)}
                </text>
              </g>
            ) : null}
          </g>

          {/* 10. Bottom X-Axis time labels */}
          <g aria-hidden="true">
            <line
              x1={plotLeft}
              x2={plotRight}
              y1={plotBottom}
              y2={plotBottom}
              stroke="var(--border)"
              strokeOpacity={0.55}
              strokeWidth={1}
            />
            {xTicks.map((tick, idx) => (
              <text
                key={`${tick.index}-${idx}`}
                x={tick.x}
                y={effectiveHeight - 6}
                textAnchor={tick.anchor}
                fill="var(--muted-foreground)"
                fontSize={9.5}
                fontFamily="var(--font-mono, ui-monospace, monospace)"
              >
                {tick.label}
              </text>
            ))}
          </g>
        </svg>
      </div>
      <figcaption className="sr-only">
        {isVi
          ? `Ảnh chụp biểu đồ ${symbol.toUpperCase()} khung ${timeframe.toUpperCase()}, ${candles.length} nến.`
          : `${symbol.toUpperCase()} ${timeframe.toUpperCase()} trade snapshot with ${candles.length} bars.`}
      </figcaption>
    </figure>
  );
}

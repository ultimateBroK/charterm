"use client";

import { useMemo, useState, type KeyboardEvent } from "react";
import { Link } from "@tanstack/react-router";
import {
  ActivityIcon,
  AlertTriangleIcon,
  ArrowDownRightIcon,
  ArrowLeftRightIcon,
  ArrowUpRightIcon,
  InfoIcon,
  MessageSquareIcon,
} from "lucide-react";

import { Progress } from "@/components/panelui/progress";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Badge } from "@/components/panelui/badge";
import { Frame } from "@/components/panelui/frame";
import {
  FROSTED_CARD_SURFACE,
  FROSTED_COCKPIT_ISLAND,
  FROSTED_PANEL_CARD,
  FROSTED_PANEL_CHROME,
  FROSTED_PANEL_SUBCARD,
} from "@/components/panelui/frosted-surface";
import type { DeskCalendarEvent } from "@/lib/desk/types";
import { useI18n } from "@/lib/i18n";
import { formatDateTimeSeparated, LABEL_UTC7 } from "@/lib/time/display";
import { cn } from "@/lib/utils";
import { RollingNumber } from "@/components/panelui/rolling-number";
export type CorrelationPanelProps = {
  symbols: string[];
  matrix: Array<Array<number | null>>;
  pairs: Array<{
    a: string;
    b: string;
    pearson: number | null;
    samples?: number;
    rolling?: number[];
  }>;
  timeframe: string;
  from?: string;
  to?: string;
  lookbackDays?: number;
  upcomingHighEvents?: DeskCalendarEvent[];
  mobileMatrixMode?: boolean;
  onToggleMobileMatrix?: () => void;
  className?: string;
  /**
   * `desk`: large matrix cells for research desk.
   * `compact`: chat tool card (smaller).
   */
  variant?: "desk" | "compact";
};

/** Continuous heat styling using adaptive semantic tokens (fill = sign, outline = selection) */
function cellStyle(r: number | null, diagonal: boolean): string {
  if (diagonal) {
    return "bg-muted/20 dark:bg-black/45 text-muted-foreground/85 border border-border/30 dark:border-white/[0.06] font-medium select-none";
  }
  if (r == null) {
    return "bg-muted/20 dark:bg-black/35 text-muted-foreground border border-border/30 dark:border-white/[0.06]";
  }
  if (r >= 0.7) {
    return "bg-bull/25 text-bull border border-bull/45 font-semibold hover:bg-bull/35 cursor-pointer";
  }
  if (r >= 0.4) {
    return "bg-bull/15 text-bull border border-bull/30 font-semibold hover:bg-bull/25 cursor-pointer";
  }
  if (r > 0) {
    return "bg-bull/10 text-bull/85 border border-bull/20 hover:bg-bull/20 cursor-pointer";
  }
  if (r === 0) {
    return "bg-card/45 dark:bg-black/35 text-muted-foreground border border-border/30 dark:border-white/[0.07] hover:bg-muted/30 dark:hover:bg-white/[0.06] cursor-pointer";
  }
  if (r > -0.4) {
    return "bg-bear/10 text-bear/85 border border-bear/20 hover:bg-bear/20 cursor-pointer";
  }
  if (r > -0.7) {
    return "bg-bear/15 text-bear border border-bear/30 font-semibold hover:bg-bear/25 cursor-pointer";
  }
  return "bg-bear/25 text-bear border border-bear/45 font-semibold hover:bg-bear/35 cursor-pointer";
}

function formatPairCount(count: number, isVi: boolean) {
  return (
    <>
      <span className="font-mono tabular-nums">{count}</span>{" "}
      {isVi ? "cặp" : count === 1 ? "pair" : "pairs"}
    </>
  );
}

function extractMatchedCurrencies(symbol: string): string[] {
  const upper = symbol.trim().toUpperCase();
  const out = new Set<string>();
  if (/^[A-Z]{6}$/.test(upper)) {
    out.add(upper.slice(0, 3));
    out.add(upper.slice(3, 6));
  }
  if (upper.startsWith("XAU") || upper.startsWith("XAG") || upper.startsWith("XTI") || upper.startsWith("XBR") || upper.startsWith("US") || upper.startsWith("NAS") || upper.startsWith("SPX") || upper.startsWith("BTC") || upper.startsWith("ETH")) {
    out.add("USD");
  }
  if (upper.startsWith("GER") || upper.startsWith("EUR")) out.add("EUR");
  if (upper.startsWith("UK") || upper.startsWith("GBP")) out.add("GBP");
  if (upper.startsWith("JPN") || upper.includes("JPY")) out.add("JPY");
  return [...out];
}

function buildRealRollingPath(rolling?: number[]): {
  line: string;
  area: string;
  zeroY: number;
  plus70Y: number;
  minus70Y: number;
  lastX: number;
  lastY: number;
  min: number;
  max: number;
  delta: number;
} | null {
  if (!rolling || rolling.length < 3) return null;
  const W = 240;
  const H = 64;
  const padY = 5;
  const zeroY = H / 2;
  const amp = H / 2 - padY;
  const denom = rolling.length - 1;
  const pts = rolling.map((v, idx) => {
    const clamped = Math.max(-1, Math.min(1, v));
    const x = (idx / denom) * W;
    const y = zeroY - clamped * amp;
    return { x, y };
  });
  const line = pts
    .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const last = pts[pts.length - 1]!;
  const area = `${line} L ${W} ${zeroY.toFixed(1)} L 0 ${zeroY.toFixed(1)} Z`;
  const firstVal = rolling[0]!;
  const lastVal = rolling[rolling.length - 1]!;
  return {
    line,
    area,
    zeroY,
    plus70Y: zeroY - 0.7 * amp,
    minus70Y: zeroY + 0.7 * amp,
    lastX: last.x,
    lastY: last.y,
    min: Math.min(...rolling),
    max: Math.max(...rolling),
    delta: lastVal - firstVal,
  };
}

function arcPoint(cx: number, cy: number, radius: number, rVal: number) {
  const rad = ((270 + rVal * 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function arcSegment(cx: number, cy: number, radius: number, rStart: number, rEnd: number) {
  const p1 = arcPoint(cx, cy, radius, rStart);
  const p2 = arcPoint(cx, cy, radius, rEnd);
  const sweep = rEnd >= rStart ? 1 : 0;
  return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${radius} ${radius} 0 0 ${sweep} ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
}

function PhaseArcGauge({
  r,
  hasValue,
  regimeLabel,
  regimeCls,
}: {
  r: number;
  hasValue: boolean;
  regimeLabel: string;
  regimeCls: string;
}) {
  const clamped = Math.max(-1, Math.min(1, r));
  const cx = 110;
  const cy = 94;
  const radius = 72;
  const isPos = clamped >= 0;
  const activeColor = isPos ? "var(--bull)" : "var(--bear)";
  const tip = arcPoint(cx, cy, radius, clamped);
  const needleInner = arcPoint(cx, cy, radius - 14, clamped);
  const needleOuter = arcPoint(cx, cy, radius - 4, clamped);
  const ticks = [-1, -0.7, -0.35, 0, 0.35, 0.7, 1] as const;
  const labels = [
    { val: -1, text: "-1" },
    { val: -0.7, text: "-.7" },
    { val: 0, text: "0" },
    { val: 0.7, text: "+.7" },
    { val: 1, text: "+1" },
  ] as const;

  return (
    <div className="relative mx-auto w-full max-w-[228px] select-none">
      <svg viewBox="0 0 220 108" className="w-full h-auto block" aria-hidden>
        {/* Background regime arc segments */}
        <path
          d={arcSegment(cx, cy, radius, -1, -0.7)}
          fill="none"
          stroke="var(--bear)"
          strokeOpacity={0.3}
          strokeWidth={3.5}
          strokeLinecap="round"
        />
        <path
          d={arcSegment(cx, cy, radius, -0.68, 0.68)}
          fill="none"
          stroke="var(--border-strong)"
          strokeOpacity={0.55}
          strokeWidth={3.5}
          strokeLinecap="round"
        />
        <path
          d={arcSegment(cx, cy, radius, 0.7, 1)}
          fill="none"
          stroke="var(--bull)"
          strokeOpacity={0.3}
          strokeWidth={3.5}
          strokeLinecap="round"
        />

        {/* Precision tick bezel */}
        {ticks.map((t) => {
          const isMajor = t === -1 || t === -0.7 || t === 0 || t === 0.7 || t === 1;
          const p1 = arcPoint(cx, cy, radius - (isMajor ? 8 : 6.5), t);
          const p2 = arcPoint(cx, cy, radius - 3, t);
          return (
            <line
              key={t}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke="var(--muted-foreground)"
              strokeOpacity={isMajor ? 0.5 : 0.22}
              strokeWidth={isMajor ? 1 : 0.7}
            />
          );
        })}

        {/* Threshold labels */}
        {labels.map((lbl) => {
          const pos = arcPoint(cx, cy, radius + 12, lbl.val);
          return (
            <text
              key={lbl.text}
              x={pos.x}
              y={pos.y}
              textAnchor="middle"
              dominantBaseline="central"
              fill={
                lbl.val === -0.7
                  ? "var(--bear)"
                  : lbl.val === 0.7
                    ? "var(--bull)"
                    : "var(--muted-foreground)"
              }
              fillOpacity={0.85}
              fontSize={9}
              fontWeight={600}
              fontFamily="var(--font-mono)"
            >
              {lbl.text}
            </text>
          );
        })}

        {/* Active illuminated sweep from 0 to r */}
        {hasValue && Math.abs(clamped) > 0.01 ? (
          <path
            d={arcSegment(cx, cy, radius, 0, clamped)}
            fill="none"
            stroke={activeColor}
            strokeWidth={4.5}
            strokeLinecap="round"
          />
        ) : null}

        {/* Needle & live tip */}
        {hasValue ? (
          <g>
            <line
              x1={needleInner.x}
              y1={needleInner.y}
              x2={needleOuter.x}
              y2={needleOuter.y}
              stroke={activeColor}
              strokeWidth={1.6}
              strokeLinecap="round"
            />
            <circle
              cx={tip.x}
              cy={tip.y}
              r={3.8}
              fill={activeColor}
              stroke="var(--background)"
              strokeWidth={1.5}
            />
          </g>
        ) : null}
      </svg>

      {/* Center Readout inside the arch */}
      <div className="pointer-events-none absolute inset-x-0 bottom-1.5 flex flex-col items-center justify-end gap-1.5 text-center">
        <span
          className={cn(
            "font-mono text-3xl font-semibold tabular-nums leading-none",
            hasValue ? (isPos ? "text-bull" : "text-bear") : "text-muted-foreground",
          )}
        >
          {hasValue ? (
            <RollingNumber
              value={clamped}
              format={{
                signDisplay: "always",
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              }}
            />
          ) : (
            "--"
          )}
        </span>
        <span
          className={cn(
            "rounded-full border px-2.5 py-0.5 font-mono text-micro font-medium",
            regimeCls,
          )}
        >
          {regimeLabel}
        </span>
      </div>
    </div>
  );
}

function MiniRollingSpark({ rolling, isPos }: { rolling?: number[]; isPos: boolean }) {
  if (!rolling || rolling.length < 3) return null;
  const W = 40;
  const H = 12;
  const mid = H / 2;
  const amp = H / 2 - 1.5;
  const denom = rolling.length - 1;
  const d = rolling
    .map((v, i) => {
      const clamped = Math.max(-1, Math.min(1, v));
      const x = (i / denom) * W;
      const y = mid - clamped * amp;
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-3 w-10 shrink-0 opacity-85" aria-hidden>
      <line x1="0" y1={mid} x2={W} y2={mid} stroke="var(--border)" strokeWidth="0.6" strokeDasharray="1.5 1.5" />
      <path
        d={d}
        fill="none"
        stroke={isPos ? "var(--bull)" : "var(--bear)"}
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
export function CorrelationPanel({
  symbols,
  matrix,
  pairs,
  timeframe,
  from,
  to,
  className,
  variant = "compact",
  lookbackDays = 30,
  upcomingHighEvents = [],
  mobileMatrixMode = false,
  onToggleMobileMatrix,
}: CorrelationPanelProps) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const isDesk = variant === "desk";
  const n = symbols.length;
  const [matrixLayout, setMatrixLayout] = useState<"full" | "triangle">("full");
  const [selectedPair, setSelectedPair] = useState<{
    a: string;
    b: string;
    r: number | null;
    samples?: number;
    rolling?: number[];
  } | null>(null);
  const [hoveredCell, setHoveredCell] = useState<{
    a: string;
    b: string;
  } | null>(null);

  const allRanked = useMemo(() => {
    return [...pairs]
      .filter((p) => p.pearson != null)
      .sort(
        (a, b) => Math.abs(b.pearson ?? 0) - Math.abs(a.pearson ?? 0),
      );
  }, [pairs]);

  const ranked = useMemo(
    () => allRanked.slice(0, isDesk ? 3 : 6),
    [allRanked, isDesk],
  );
  const defaultPair = useMemo(() => {
    const top = ranked[0];
    if (!top) return null;
    return {
      a: top.a,
      b: top.b,
      r: top.pearson,
      samples: top.samples,
      rolling: top.rolling,
    };
  }, [ranked]);

  const effectiveSelected = useMemo(() => {
    if (
      selectedPair &&
      symbols.includes(selectedPair.a) &&
      symbols.includes(selectedPair.b)
    ) {
      const latest = pairs.find(
        (p) =>
          (p.a === selectedPair.a && p.b === selectedPair.b) ||
          (p.a === selectedPair.b && p.b === selectedPair.a),
      );
      if (latest?.pearson != null) {
        return {
          a: selectedPair.a,
          b: selectedPair.b,
          r: latest.pearson,
          samples: latest.samples,
          rolling: latest.rolling,
        };
      }
      return defaultPair;
    }
    return defaultPair;
  }, [selectedPair, defaultPair, symbols, pairs]);

  const crosshair = hoveredCell ?? effectiveSelected;

  const rangeLabel =
    from && to ? `${from.slice(0, 10)} → ${to.slice(0, 10)}` : null;

  const topPos = useMemo(() => {
    const valid = pairs.filter((p) => p.pearson != null && p.pearson > 0);
    return valid.sort((a, b) => (b.pearson ?? 0) - (a.pearson ?? 0))[0] ?? null;
  }, [pairs]);

  const topNeg = useMemo(() => {
    const valid = pairs.filter((p) => p.pearson != null && p.pearson < 0);
    return valid.sort((a, b) => (a.pearson ?? 0) - (b.pearson ?? 0))[0] ?? null;
  }, [pairs]);

  const avgAbsR = useMemo(() => {
    const valid = pairs.filter((p) => p.pearson != null);
    if (!valid.length) return 0;
    const sum = valid.reduce((acc, p) => acc + Math.abs(p.pearson ?? 0), 0);
    return sum / valid.length;
  }, [pairs]);

  const handleCellClick = (row: string, col: string, r: number | null) => {
    if (row === col) return;
    const match = pairs.find(
      (p) => (p.a === row && p.b === col) || (p.a === col && p.b === row),
    );
    setSelectedPair({
      a: row,
      b: col,
      r,
      samples: match?.samples,
      rolling: match?.rolling,
    });
  };

  const handleMatrixKeyDown = (
    e: KeyboardEvent<HTMLButtonElement>,
    rowIdx: number,
    colIdx: number,
  ) => {
    let dr = 0;
    let dc = 0;
    if (e.key === "ArrowRight") dc = 1;
    else if (e.key === "ArrowLeft") dc = -1;
    else if (e.key === "ArrowDown") dr = 1;
    else if (e.key === "ArrowUp") dr = -1;
    else return;

    e.preventDefault();
    let r = rowIdx + dr;
    let c = colIdx + dc;
    while (r >= 0 && r < n && c >= 0 && c < n) {
      if (r !== c) {
        const target = e.currentTarget.closest('[role="grid"]')
          ?.querySelector<HTMLButtonElement>(`[data-cell="${r * n + c}"]:enabled`);
        if (target) {
          target.focus();
          setHoveredCell({ a: symbols[r]!, b: symbols[c]! });
          return;
        }
      }
      r += dr;
      c += dc;
    }
  };

  if (isDesk) {
    const activeR = effectiveSelected?.r ?? 0;
    const validPairsCount = allRanked.length;
    const spark = buildRealRollingPath(effectiveSelected?.rolling);
    const couplingSentence = effectiveSelected?.r == null
      ? (isVi ? "Chưa đủ dữ liệu cho cặp này" : "Insufficient data for this pair")
      : activeR >= 0.7
        ? (isVi ? "Lợi suất hai mã thường biến động cùng chiều trong mẫu này" : "Returns tended to move together in this sample")
        : activeR <= -0.7
          ? (isVi ? "Lợi suất hai mã thường biến động ngược chiều trong mẫu này" : "Returns tended to move in opposite directions in this sample")
          : Math.abs(activeR) < 0.3
            ? (isVi ? "Mối liên hệ tuyến tính giữa hai chuỗi lợi suất yếu" : "Returns showed little linear correlation")
            : (isVi ? "Tương quan tuyến tính ở mức vừa phải" : "Returns showed moderate linear correlation");

    const regimeLabel = effectiveSelected?.r == null ? "—"
      : activeR >= 0.7 ? (isVi ? "Thuận mạnh" : "Strong positive")
      : activeR <= -0.7 ? (isVi ? "Nghịch mạnh" : "Strong negative")
      : Math.abs(activeR) < 0.3 ? (isVi ? "Yếu" : "Weak") : (isVi ? "Vừa" : "Moderate");

    const pairCurrencies = effectiveSelected
      ? new Set([
          ...extractMatchedCurrencies(effectiveSelected.a),
          ...extractMatchedCurrencies(effectiveSelected.b),
        ])
      : null;
    const nextRelease = upcomingHighEvents.find((event) =>
      pairCurrencies?.has(event.currency.toUpperCase()),
    );

    const valueFontExpr = `clamp(0.75rem, min((100cqi - 84px) / ${(n * 4.4).toFixed(1)}, (100cqb - 36px) / ${(n * 2.2).toFixed(1)}), ${n <= 3 ? "2rem" : n <= 5 ? "1.65rem" : "1.35rem"})`;
    const diagFontExpr = `clamp(0.75rem, min((100cqi - 96px) / ${(n * 6.5).toFixed(1)}, (100cqb - 36px) / ${(n * 3.5).toFixed(1)}), 0.95rem)`;
    const desktopRanked = allRanked;

    const renderDesktopMatrix = (responsiveFit = true) => (
      <div
        className={cn(
          "flex-1 min-h-0",
          responsiveFit
            ? "w-full h-full overflow-auto scrollbar-thin p-1"
            : "flex overflow-auto scrollbar-thin",
        )}
      >
        <div
          role="grid"
          aria-label={t.correlation.matrixTitle}
          className={cn(
            responsiveFit
              ? "grid w-full h-full gap-1"
              : n >= 5 ? "grid w-full gap-0.5" : "grid w-full gap-1",
          )}
          style={
            responsiveFit
              ? {
                  gridTemplateColumns: `max-content repeat(${n}, minmax(52px, 1fr))`,
                  gridTemplateRows: `auto repeat(${n}, minmax(2.25rem, 1fr))`,
                }
              : {
                  gridTemplateColumns: `max-content repeat(${n}, minmax(36px, 1fr))`,
                }
          }
          onMouseLeave={() => setHoveredCell(null)}
        >
          {/* Top-left corner */}
          <div className={cn("sticky left-0 z-20 bg-card flex items-end justify-end pb-1 font-mono text-xs font-medium text-muted-foreground", responsiveFit ? "pr-2.5" : "pr-1.5")}>
            r
          </div>

          {/* Column headers */}
          {symbols.map((s) => {
            const axisHot =
              crosshair != null && (crosshair.a === s || crosshair.b === s);
            return (
              <div
                key={`h-${s}`}
                className={cn(
                  "flex items-end justify-center pb-1 min-w-0 text-center font-mono font-semibold leading-tight transition-colors",
                  responsiveFit ? (n >= 6 ? "text-micro" : "text-body") : "text-micro",
                  axisHot ? "text-primary" : "text-foreground/90",
                )}
              >
                <span className="[overflow-wrap:anywhere]">
                  {s.slice(0, 3)}<wbr />{s.slice(3)}
                </span>
              </div>
            );
          })}

          {/* Rows */}
          {symbols.map((row, i) => {
            const rowHot =
              crosshair != null &&
              (crosshair.a === row || crosshair.b === row);
            return (
              <div key={`r-${row}`} className="contents">
                <div
                  className={cn(
                    "sticky left-0 z-20 bg-card flex items-center justify-end font-mono font-semibold transition-colors snap-start",
                    responsiveFit ? (n >= 6 ? "pr-1 text-micro" : "pr-2 text-body") : "pr-1.5 text-micro",
                    rowHot ? "text-primary" : "text-foreground/90",
                  )}
                >
                  {row}
                </div>
                {symbols.map((col, j) => {
                  const v = matrix[i]?.[j] ?? (i === j ? 1 : null);
                  const diagonal = i === j;
                  const lowerTriangle = i > j;
                  const hideLower =
                    responsiveFit &&
                    matrixLayout === "triangle" &&
                    lowerTriangle;
                  const isSelected =
                    effectiveSelected != null &&
                    ((effectiveSelected.a === row &&
                      effectiveSelected.b === col) ||
                      (effectiveSelected.a === col &&
                        effectiveSelected.b === row));
                  const inCrosshair =
                    hoveredCell != null &&
                    !diagonal &&
                    ((hoveredCell.a === row && hoveredCell.b === col) ||
                      (hoveredCell.a === col && hoveredCell.b === row));

                  if (hideLower) {
                    return (
                      <div
                        key={`${row}-${col}`}
                        aria-hidden
                        className="min-h-0 min-w-0"
                      />
                    );
                  }

                  return (
                    <button
                      key={`${row}-${col}`}
                      data-cell={i * n + j}
                      aria-label={`${row} / ${col}: ${v == null ? "N/A" : v.toFixed(2)}`}
                      aria-selected={isSelected}
                      type="button"
                      role="gridcell"
                      disabled={diagonal || v == null}
                      onFocus={() => setHoveredCell({ a: row, b: col })}
                      onBlur={() => setHoveredCell(null)}
                      onMouseEnter={() => {
                        if (!diagonal) setHoveredCell({ a: row, b: col });
                      }}
                      onKeyDown={(e) => handleMatrixKeyDown(e, i, j)}
                      onClick={() => handleCellClick(row, col, v)}
                      title={
                        diagonal
                          ? `${row}: 1.00`
                          : `${row} / ${col}: r=${v == null ? "N/A" : v.toFixed(3)}`
                      }
                      className={cn(
                        "relative flex items-center justify-center rounded-md font-mono tabular-nums transition-colors focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring",
                        responsiveFit
                          ? "w-full h-full min-h-0 min-w-0"
                          : "aspect-square min-h-[52px] w-full min-w-0",
                        diagonal || v == null ? "bg-foreground/[0.03] text-muted-foreground" :
                          Math.abs(v) < 0.3 ? "bg-foreground/[0.05] text-foreground hover:bg-foreground/[0.09]" :
                          v > 0 ? (v >= 0.7 ? "bg-bull/[0.22] text-bull" : "bg-bull/[0.11] text-foreground") :
                          (v <= -0.7 ? "bg-bear/[0.22] text-bear" : "bg-bear/[0.11] text-foreground"),
                        isSelected && (v != null && v < 0 ? "ring-1 ring-inset ring-bear/75" : "ring-1 ring-inset ring-bull/75"),
                        inCrosshair && !isSelected && "ring-1 ring-inset ring-foreground/30",
                      )}
                    >
                      <span
                        style={
                          responsiveFit
                            ? { fontSize: diagonal ? diagFontExpr : valueFontExpr }
                            : undefined
                        }
                        className={cn(
                          "leading-none font-semibold",
                          diagonal
                            ? cn(
                                "text-muted-foreground font-medium",
                                !responsiveFit && "text-micro",
                              )
                            : !responsiveFit && (n >= 5 ? "text-micro" : "text-xs"),
                        )}
                      >
                        {diagonal
                          ? "1.00"
                          : v == null
                            ? "--"
                            : `${v > 0 ? "+" : ""}${v.toFixed(2)}`}
                      </span>

                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    );

    return (
      <div
        className={cn(
          "grid w-full grid-cols-1 md:flex-1 md:min-h-0 md:grid-cols-[minmax(0,1fr)_300px] lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_384px] gap-2.5 md:gap-3",
          className,
        )}
        data-slot="forex-correlation"
        data-variant={variant}
      >
        {/* LEFT HERO FRAME: Sculpted Matrix + Basket Telemetry Cards */}
        <Frame data-macro-surface="true" className={cn("flex flex-col min-w-0 shrink-0 md:shrink md:min-h-0 justify-between rounded-2xl overflow-hidden", FROSTED_COCKPIT_ISLAND)}>
          <Frame.Header className="px-5 pt-4 pb-2 shrink-0 bg-transparent!">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Frame.Title className="text-heading font-semibold text-foreground truncate">
                  {t.correlation.matrixTitle}
                </Frame.Title>
                <span className="hidden min-[380px]:inline-flex rounded-full bg-foreground/[0.06] px-2.5 py-0.5 font-mono text-micro font-semibold uppercase text-muted-foreground">
                  {n}×{n} · {timeframe.toUpperCase()}
                </span>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div
                  role="group"
                  aria-label={isVi ? "Chế độ ma trận" : "Matrix layout"}
                  className="hidden md:inline-flex items-center gap-0.5 rounded-full bg-foreground/[0.05] p-0.5"
                >
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-pressed={matrixLayout === "full"}
                    onClick={() => setMatrixLayout("full")}
                    className={cn(
                      "h-7 rounded-full px-3 text-xs font-semibold transition-colors",
                      matrixLayout === "full"
                        ? "bg-card dark:bg-white/[0.14] text-foreground"
                        : "text-muted-foreground hover:text-foreground hover:bg-transparent",
                    )}
                  >
                    {isVi ? "Đầy đủ" : "Full"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-pressed={matrixLayout === "triangle"}
                    onClick={() => setMatrixLayout("triangle")}
                    className={cn(
                      "h-7 rounded-full px-3 text-xs font-semibold transition-colors",
                      matrixLayout === "triangle"
                        ? "bg-card dark:bg-white/[0.14] text-foreground"
                        : "text-muted-foreground hover:text-foreground hover:bg-transparent",
                    )}
                  >
                    {isVi ? "Tam giác" : "Triangle"}
                  </Button>
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onToggleMobileMatrix}
                  aria-pressed={mobileMatrixMode}
                  className="md:hidden h-8 rounded-full bg-foreground/[0.08] dark:bg-white/[0.11] backdrop-blur-md px-3 text-xs font-semibold text-foreground shadow-[inset_0_0_0_1px_rgb(15_23_42/0.10)] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] hover:not-disabled:bg-foreground/[0.12] dark:hover:not-disabled:bg-white/[0.16]"
                >
                  {mobileMatrixMode
                    ? isVi
                      ? "Xem danh sách"
                      : "View list"
                    : isVi
                      ? "Xem ma trận"
                      : "View matrix"}
                </Button>

                <div className="hidden lg:flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-bear tabular-nums">
                    -1.0
                  </span>
                  <div
                    className="grid h-2.5 w-24 grid-cols-5 gap-0.5 overflow-hidden rounded-full"
                    aria-hidden
                  >
                    <span className="bg-bear/75" />
                    <span className="bg-bear/35" />
                    <span className="bg-muted" />
                    <span className="bg-bull/35" />
                    <span className="bg-bull/75" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-bull tabular-nums">
                    +1.0
                  </span>
                </div>
              </div>
            </div>
          </Frame.Header>

          {/* Mobile < 768px: Bipolar |r|-sorted pair list OR fitted compact matrix */}
          <div className="md:hidden flex flex-col gap-2 px-2 py-1">
            {mobileMatrixMode ? (
              <div className="w-full overflow-x-auto scrollbar-thin pb-1">
                {renderDesktopMatrix(false)}
              </div>
            ) : (
              <div className="flex flex-col rounded-xl bg-foreground/[0.03] overflow-hidden">
                {allRanked.length === 0 && (
                  <p className="p-3 text-xs text-muted-foreground">
                    {isVi ? "Chưa đủ dữ liệu để tính tương quan" : "Not enough data to calculate correlation"}
                  </p>
                )}
                {allRanked.map((p) => {
                  const r = p.pearson!;
                  const pos = r >= 0;
                  const magHalfPct = Math.min(50, Math.round(Math.abs(r) * 50));
                  const active =
                    effectiveSelected != null &&
                    ((effectiveSelected.a === p.a &&
                      effectiveSelected.b === p.b) ||
                      (effectiveSelected.a === p.b &&
                        effectiveSelected.b === p.a));
                  return (
                    <button
                      type="button"
                      key={`${p.a}-${p.b}`}
                      aria-pressed={active}
                      onClick={() =>
                        setSelectedPair({
                          a: p.a,
                          b: p.b,
                          r: p.pearson,
                          samples: p.samples,
                          rolling: p.rolling,
                        })
                      }
                      className={cn(
                        "relative flex w-full items-center justify-start gap-2 px-3 py-2.5 text-left font-mono tabular-nums cursor-pointer outline-none touch-manipulation transition-colors",
                        "first:rounded-t-[11px] last:rounded-b-[11px]",
                        "focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                        active
                          ? pos
                            ? "bg-bull/[0.08] font-semibold"
                            : "bg-bear/[0.08] font-semibold"
                          : "hover:bg-muted/35",
                      )}
                    >
                      <span className="min-w-0 text-left text-body [overflow-wrap:anywhere] font-semibold text-foreground">
                        {p.a}/{p.b}
                      </span>
                      <div className="relative flex-1 h-2 rounded-full bg-muted/40 overflow-hidden">
                        <span className="absolute top-0 bottom-0 left-1/2 w-px bg-border" />
                        <span
                          className={cn(
                            "absolute top-0 bottom-0 rounded-full",
                            pos ? "bg-bull" : "bg-bear",
                          )}
                          style={
                            pos
                              ? { left: "50%", width: `${magHalfPct}%` }
                              : { right: "50%", width: `${magHalfPct}%` }
                          }
                        />
                      </div>
                      <span
                        className={cn(
                          "w-14 text-right text-body font-semibold shrink-0",
                          pos ? "text-bull" : "text-bear",
                        )}
                      >
                        {pos ? "+" : ""}
                        {r.toFixed(2)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Desktop/Tablet >= 768px: Container-fitted Square Matrix Hero */}
          <div className="hidden md:flex flex-col flex-1 min-h-0 md:[container-type:size] overflow-hidden p-2">
            {renderDesktopMatrix(true)}
          </div>

          <div className="grid grid-cols-2 min-[560px]:grid-cols-[auto_1fr_1fr] items-center gap-2 px-3 pb-2.5 shrink-0">
            <div className="col-span-2 min-[560px]:col-span-1 flex min-[560px]:flex-col items-center justify-center gap-1 rounded-xl bg-foreground/[0.035] px-4 py-2">
              <span className="block text-micro font-medium text-muted-foreground">
                {isVi ? "TB |r|" : "Mean |r|"}
              </span>
              <span className="font-mono text-lg font-semibold tabular-nums text-foreground">
                {validPairsCount ? avgAbsR.toFixed(2) : "—"}
              </span>
            </div>

            <button
              type="button"
              disabled={!topPos}
              onClick={() =>
                topPos &&
                setSelectedPair({
                  a: topPos.a,
                  b: topPos.b,
                  r: topPos.pearson,
                  samples: topPos.samples,
                  rolling: topPos.rolling,
                })
              }
              className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center justify-between gap-1 rounded-xl bg-bull/[0.06] px-3.5 py-2 text-left transition-colors hover:bg-bull/[0.11] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50"
            >
              <div className="min-w-0">
                <span className="block text-micro font-medium text-muted-foreground">
                  {isVi ? "Thuận nhất" : "Strongest +r"}
                </span>
                <span className="block font-mono text-xs font-medium text-foreground [overflow-wrap:anywhere]">
                  {topPos ? `${topPos.a}/${topPos.b}` : "--"}
                </span>
              </div>
              <span className="font-mono text-base font-semibold tabular-nums text-bull shrink-0">
                {topPos?.pearson != null ? `+${topPos.pearson.toFixed(2)}` : "--"}
              </span>
            </button>

            <button
              type="button"
              disabled={!topNeg}
              onClick={() =>
                topNeg &&
                setSelectedPair({
                  a: topNeg.a,
                  b: topNeg.b,
                  r: topNeg.pearson,
                  samples: topNeg.samples,
                  rolling: topNeg.rolling,
                })
              }
              className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center justify-between gap-1 rounded-xl bg-bear/[0.06] px-3.5 py-2 text-left transition-colors hover:bg-bear/[0.11] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50"
            >
              <div className="min-w-0">
                <span className="block text-micro font-medium text-muted-foreground">
                  {isVi ? "Nghịch nhất" : "Strongest -r"}
                </span>
                <span className="block font-mono text-xs font-medium text-foreground [overflow-wrap:anywhere]">
                  {topNeg ? `${topNeg.a}/${topNeg.b}` : "--"}
                </span>
              </div>
              <span className="font-mono text-base font-semibold tabular-nums text-bear shrink-0">
                {topNeg?.pearson != null ? topNeg.pearson.toFixed(2) : "--"}
              </span>
            </button>
          </div>

          {/* Concise Footer */}
          <p
            className="shrink-0 text-xs leading-snug text-muted-foreground/85 px-4 py-2 bg-foreground/[0.02]"
            title={t.correlation.footnote}
          >
            {validPairsCount}/
            {formatPairCount(pairs.length, isVi)}
            {rangeLabel ? (
              <>
                {" ("}
                <span className="font-mono tabular-nums">{rangeLabel}</span>
                {")"}
              </>
            ) : (
              ""
            )}
            {", "}
            {t.correlation.footnote}
          </p>
        </Frame>

        {/* RIGHT INSPECTOR FRAME (Phase Coupling Console + Bipolar Spectrum) */}
        <Frame data-macro-surface="true" className={cn("flex flex-col shrink-0 md:shrink md:min-h-0 overflow-hidden rounded-2xl", FROSTED_COCKPIT_ISLAND)}>
          {effectiveSelected ? (
            <>
              <Frame.Header className="px-5 pt-4 pb-2 shrink-0 bg-transparent!">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <h4 className="inline-flex items-center gap-1 font-mono text-body font-semibold leading-tight text-foreground">
                      <span>{effectiveSelected.a}</span>
                      <ArrowLeftRightIcon
                        className="size-3.5 text-muted-foreground/70 shrink-0"
                        aria-hidden
                      />
                      <span>{effectiveSelected.b}</span>
                    </h4>
                    <span className="rounded-full bg-foreground/[0.06] px-2 py-0.5 font-mono text-micro font-medium text-muted-foreground shrink-0">
                      {lookbackDays}D {timeframe.toUpperCase()}
                    </span>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 gap-1.5 rounded-full bg-foreground/[0.07] dark:bg-white/[0.10] backdrop-blur-md px-3 text-xs font-semibold text-foreground shrink-0 shadow-[inset_0_0_0_1px_rgb(15_23_42/0.10)] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] hover:bg-foreground/[0.12] dark:hover:bg-white/[0.16] hover:text-foreground"
                    render={
                      <Link
                        to="/chat"
                        search={{
                          q: `market_compare mode correlation symbols ${effectiveSelected.a},${effectiveSelected.b} timeframe ${timeframe}`,
                        }}
                      />
                    }
                  >
                    <MessageSquareIcon className="size-3.5" />
                    <span className="sr-only xl:not-sr-only">{isVi ? "Phân tích" : "Analyze"}</span>
                  </Button>
                </div>
              </Frame.Header>

              <div className="flex flex-1 flex-col gap-2 md:min-h-0 md:overflow-y-auto scrollbar-thin px-3.5 pb-3.5 pt-0.5">
                {/* Card 1: 180° Phase Coupling Arc Gauge + Strength & Samples */}
                <div className="rounded-xl bg-foreground/[0.035] p-2.5 space-y-2 shrink-0">
                  <PhaseArcGauge
                    r={activeR}
                    hasValue={effectiveSelected.r != null}
                    regimeLabel={regimeLabel}
                    regimeCls="border-transparent bg-foreground/[0.06] text-muted-foreground"
                  />

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="rounded-lg bg-foreground/[0.035] px-2.5 py-1.5 flex items-baseline justify-between gap-2">
                      <span className="text-micro font-medium text-muted-foreground">
                        |r| {isVi ? "độ gắn" : "strength"}
                      </span>
                      <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
                        {effectiveSelected.r != null
                          ? `${Math.round(Math.abs(activeR) * 100)}%`
                          : "--"}
                      </span>
                    </div>
                    <div className="rounded-lg bg-foreground/[0.035] px-2.5 py-1.5 flex items-baseline justify-between gap-2">
                      <span className="text-micro font-medium text-muted-foreground">
                        {isVi ? "Mẫu nến" : "Samples"}
                      </span>
                      <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
                        {effectiveSelected.samples ?? "--"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card 2: Rolling Coupling Waveform + Insight */}
                <div className="rounded-xl bg-foreground/[0.035] p-2.5 space-y-1.5 shrink-0">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-muted-foreground">
                      {spark
                        ? `Rolling ${lookbackDays}D`
                        : isVi
                          ? "Biên độ r"
                          : "r spectrum"}
                    </span>
                    {spark ? (
                      <div className="flex items-center gap-2 tabular-nums">
                        <span className="text-muted-foreground">
                          {`${spark.min >= 0 ? "+" : ""}${spark.min.toFixed(2)}..${spark.max >= 0 ? "+" : ""}${spark.max.toFixed(2)}`}
                        </span>
                        <span
                          className={cn(
                            "font-semibold",
                            spark.delta >= 0 ? "text-bull" : "text-bear",
                          )}
                        >
                          Δ{spark.delta >= 0 ? "+" : ""}
                          {spark.delta.toFixed(2)}
                        </span>
                      </div>
                    ) : effectiveSelected.samples ? (
                      <span className="tabular-nums text-muted-foreground">
                        {effectiveSelected.samples} {isVi ? "mẫu" : "bars"}
                      </span>
                    ) : null}
                  </div>

                  {spark ? (
                    <svg
                      viewBox="0 0 240 64"
                      className="h-[58px] w-full block"
                      aria-hidden
                    >
                      <defs>
                        <linearGradient
                          id="corrAreaGrad"
                          x1="0"
                          x2="0"
                          y1="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor={activeR >= 0 ? "var(--bull)" : "var(--bear)"}
                            stopOpacity="0.24"
                          />
                          <stop
                            offset="100%"
                            stopColor={activeR >= 0 ? "var(--bull)" : "var(--bear)"}
                            stopOpacity="0"
                          />
                        </linearGradient>
                      </defs>
                      <rect
                        x="0"
                        y="0"
                        width="240"
                        height={spark.plus70Y}
                        fill="var(--bull)"
                        fillOpacity="0.06"
                      />
                      <rect
                        x="0"
                        y={spark.minus70Y}
                        width="240"
                        height={64 - spark.minus70Y}
                        fill="var(--bear)"
                        fillOpacity="0.06"
                      />
                      <line
                        x1="0"
                        y1={spark.plus70Y}
                        x2="240"
                        y2={spark.plus70Y}
                        stroke="var(--bull)"
                        strokeOpacity="0.22"
                        strokeDasharray="2 3"
                        strokeWidth="0.75"
                      />
                      <line
                        x1="0"
                        y1={spark.zeroY}
                        x2="240"
                        y2={spark.zeroY}
                        stroke="var(--border)"
                        strokeDasharray="3 3"
                        strokeWidth="0.9"
                      />
                      <line
                        x1="0"
                        y1={spark.minus70Y}
                        x2="240"
                        y2={spark.minus70Y}
                        stroke="var(--bear)"
                        strokeOpacity="0.22"
                        strokeDasharray="2 3"
                        strokeWidth="0.75"
                      />
                      <path d={spark.area} fill="url(#corrAreaGrad)" />
                      <path
                        d={spark.line}
                        fill="none"
                        stroke={activeR >= 0 ? "var(--bull)" : "var(--bear)"}
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <circle
                        cx={spark.lastX}
                        cy={spark.lastY}
                        r="3"
                        fill={activeR >= 0 ? "var(--bull)" : "var(--bear)"}
                        stroke="var(--background)"
                        strokeWidth="1.2"
                      />
                    </svg>
                  ) : (
                    <p className="font-mono text-xs text-muted-foreground py-2">
                      {isVi
                        ? "Chưa đủ dữ liệu để vẽ đường tương quan"
                        : "Not enough data for the rolling correlation chart"}
                    </p>
                  )}

                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {couplingSentence}
                  </p>

                  {nextRelease ? (
                    <div className="flex items-start gap-2 rounded-xl bg-warn/[0.08] px-3 py-2 text-xs text-foreground">
                      <AlertTriangleIcon className="size-4 shrink-0 mt-0.5" />
                      <span className="min-w-0 font-medium leading-snug [overflow-wrap:anywhere]">
                        {isVi ? "Tin sắp tới:" : "Upcoming news:"} {nextRelease.currency}{" "}
                        {nextRelease.title} (
                        {formatDateTimeSeparated(nextRelease.at)}{" "}
                        {LABEL_UTC7})
                      </span>
                    </div>
                  ) : null}
                </div>

                {/* Card 3: Bipolar Spectrum Ladder (hidden on < md list mode to avoid duplication) */}
                {desktopRanked.length > 0 ? (
                  <div
                    className={cn(
                      "flex-col shrink-0 rounded-xl bg-foreground/[0.035]",
                      mobileMatrixMode ? "flex" : "hidden md:flex",
                    )}
                  >
                    <div className="flex items-center justify-between px-3 pt-2 pb-1">
                      <span className="text-micro font-medium text-muted-foreground">
                        {isVi ? "Phổ tương quan |r|" : "Correlation spectrum"}
                      </span>
                      <span className="font-mono text-micro text-muted-foreground">
                        {formatPairCount(pairs.length, isVi)}
                      </span>
                    </div>
                    <div className="flex flex-col p-1 pt-0 gap-0.5">
                      {desktopRanked.map((p) => {
                        const r = p.pearson!;
                        const pos = r >= 0;
                        const active =
                          effectiveSelected != null &&
                          ((effectiveSelected.a === p.a &&
                            effectiveSelected.b === p.b) ||
                            (effectiveSelected.a === p.b &&
                              effectiveSelected.b === p.a));
                        return (
                          <button
                            type="button"
                            key={`${p.a}-${p.b}`}
                            aria-pressed={active}
                            onClick={() =>
                              setSelectedPair({
                                a: p.a,
                                b: p.b,
                                r: p.pearson,
                                samples: p.samples,
                                rolling: p.rolling,
                              })
                            }
                            className={cn(
                              "relative w-full flex flex-col gap-1 px-2.5 py-1 font-mono tabular-nums text-left transition-colors outline-none cursor-pointer",
                              "rounded-lg first:rounded-t-[11px] last:rounded-b-[11px]",
                              "focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                              active
                                ? pos
                                  ? "bg-bull/[0.08]"
                                  : "bg-bear/[0.08]"
                                : "hover:bg-muted/35",
                            )}
                          >
                            <div className="flex items-center justify-between gap-2 w-full">
                              <span className="text-xs font-semibold truncate text-foreground">
                                {p.a}
                                <span className="text-muted-foreground/55 font-normal">
                                  /
                                </span>
                                {p.b}
                              </span>
                              <div className="flex items-center gap-2 shrink-0">
                                <MiniRollingSpark rolling={p.rolling} isPos={pos} />
                                <span
                                  className={cn(
                                    "w-12 text-right text-xs font-semibold tabular-nums",
                                    pos ? "text-bull" : "text-bear",
                                  )}
                                >
                                  {pos ? "+" : ""}
                                  {r.toFixed(2)}
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2 p-4 text-sm text-muted-foreground">
              <InfoIcon className="size-4 shrink-0" />
              <span>
                {isVi
                  ? "Nhấp vào ô trên ma trận để xem chi tiết cặp."
                  : "Select a pair to inspect its correlation"}
              </span>
            </div>
          )}
        </Frame>
      </div>
    );
  }
  return (
    <div
      className={cn(
        "w-full space-y-3",
        !isDesk &&
          cn("max-w-(--thread-max-width) rounded-lg px-3 py-2", FROSTED_CARD_SURFACE),
        className,
      )}
      data-slot="forex-correlation"
      data-variant={variant}
    >
      {/* 4 Quantitative Insight Metric Cards (2x2 on phones, 4 cols on lg) */}
      <div className="grid grid-cols-2 gap-1.5 sm:gap-2.5 lg:grid-cols-4">
        {/* Card 1: Top Positive Correlation */}
        <div className="flex flex-col justify-between rounded-xl border border-bull/30 bg-bull/10 p-2 sm:p-2.5">
          <div className="flex items-center justify-between gap-1">
            <span className="flex items-center gap-1 text-micro font-bold text-bull min-w-0">
              <ArrowUpRightIcon className="size-3 shrink-0" />
              <span className="truncate hidden sm:inline">{isVi ? "Thuận Mạnh Nhất (+r)" : "Strongest Positive (+r)"}</span>
              <span className="truncate sm:hidden">{isVi ? "Thuận (+r)" : "Top (+r)"}</span>
            </span>
            <span className="rounded border border-bull/30 bg-bull/15 px-1.5 py-0.5 font-mono text-micro font-bold text-bull shrink-0">
              +r
            </span>
          </div>
          <div className="mt-1 sm:mt-1.5 flex items-baseline gap-1.5 sm:gap-2 min-w-0">
            <span className="font-sans text-lg sm:text-2xl font-bold tracking-tight text-bull tabular-nums shrink-0">
              {topPos?.pearson != null ? (
                <RollingNumber
                  value={topPos.pearson}
                  format={{ signDisplay: "exceptZero", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                />
              ) : (
                "—"
              )}
            </span>
            <span className="truncate text-micro sm:text-xs font-bold text-foreground">
              {topPos ? `${topPos.a} / ${topPos.b}` : isVi ? "Không có" : "None"}
            </span>
          </div>
          <div className="hidden sm:block mt-0.5 text-micro text-muted-foreground truncate">
            {isVi
              ? "Biến động cùng chiều: mua cả 2 tăng gấp đôi rủi ro"
              : "Strong co-movement: doubles directional risk"}
          </div>
        </div>

        {/* Card 2: Top Negative Correlation */}
        <div className="flex flex-col justify-between rounded-xl border border-bear/30 bg-bear/10 p-2 sm:p-2.5">
          <div className="flex items-center justify-between gap-1">
            <span className="flex items-center gap-1 text-micro font-bold text-bear min-w-0">
              <ArrowDownRightIcon className="size-3 shrink-0" />
              <span className="truncate hidden sm:inline">{isVi ? "Nghịch Mạnh Nhất (-r)" : "Strongest Inverse (-r)"}</span>
              <span className="truncate sm:hidden">{isVi ? "Nghịch (-r)" : "Top (-r)"}</span>
            </span>
            <span className="rounded border border-bear/30 bg-bear/15 px-1.5 py-0.5 font-mono text-micro font-bold text-bear shrink-0">
              -r
            </span>
          </div>
          <div className="mt-1 sm:mt-1.5 flex items-baseline gap-1.5 sm:gap-2 min-w-0">
            <span className="font-sans text-lg sm:text-2xl font-bold tracking-tight text-bear tabular-nums shrink-0">
              {topNeg?.pearson != null ? (
                <RollingNumber
                  value={topNeg.pearson}
                  format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                />
              ) : (
                "—"
              )}
            </span>
            <span className="truncate text-micro sm:text-xs font-bold text-foreground">
              {topNeg ? `${topNeg.a} / ${topNeg.b}` : isVi ? "Không có" : "None"}
            </span>
          </div>
          <div className="hidden sm:block mt-0.5 text-micro text-muted-foreground truncate">
            {isVi
              ? "Phòng hộ tự nhiên: Mua A và Bán B là vị thế đồng pha"
              : "Natural hedge: Long A and Short B aligns risk"}
          </div>
        </div>

        {/* Card 3: Average Matrix Coupling */}
        <div className={cn("flex flex-col justify-between rounded-xl p-2 sm:p-2.5", isDesk ? FROSTED_CARD_SURFACE : FROSTED_PANEL_CARD)}>
          <div className="flex items-center justify-between gap-1">
            <span className="text-micro font-bold text-muted-foreground truncate">
              {isVi ? "Ghép Nối (|r|)" : "Mean |r|"}
            </span>
            <span
              className={cn(
                "rounded border px-1 sm:px-1.5 py-0.5 text-micro font-bold uppercase shrink-0",
                avgAbsR >= 0.6
                  ? "border-warn/40 bg-warn/15 text-warn"
                  : "border-bull/40 bg-bull/15 text-bull",
              )}
            >
              {avgAbsR >= 0.6
                ? isVi
                  ? "Tập trung"
                  : "High Risk"
                : isVi
                  ? "Phân tán"
                  : "Diversified"}
            </span>
          </div>
          <div className="mt-1 sm:mt-1.5 flex items-baseline gap-1.5 sm:gap-2 min-w-0">
            <span className="font-sans text-lg sm:text-2xl font-bold tracking-tight text-foreground tabular-nums shrink-0">
              <RollingNumber
                value={avgAbsR}
                format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
              />
            </span>
            <span className="text-micro sm:text-xs text-muted-foreground truncate">
              {avgAbsR >= 0.6
                ? isVi
                  ? "Rủi ro tập trung"
                  : "Concentration"
                : isVi
                  ? "Danh mục tốt"
                  : "Diversified"}
            </span>
          </div>
          <div className="hidden sm:block mt-0.5 text-micro text-muted-foreground">
            {isVi ? "Tương quan tuyệt đối bình quân" : "Average absolute correlation"}
          </div>
        </div>

        {/* Card 4: Matrix Dimension & TF */}
        <div className="flex flex-col justify-between rounded-xl border border-primary/30 bg-primary/10 p-2 sm:p-2.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-micro font-bold text-primary truncate">
              {isVi ? "Mẫu" : "Sample"}
            </span>
            <span className="rounded border border-primary/30 bg-primary/15 px-1.5 py-0.5 font-mono text-micro font-bold text-primary uppercase shrink-0">
              {timeframe}
            </span>
          </div>
          <div className="mt-1 sm:mt-1.5 flex items-baseline gap-1.5 sm:gap-2 min-w-0">
            <span className="font-sans text-lg sm:text-2xl font-bold tracking-tight text-foreground tabular-nums shrink-0">
              <RollingNumber value={n} />×<RollingNumber value={n} />
            </span>
            <span className="text-micro sm:text-xs font-semibold text-muted-foreground truncate">
              {pairs.length} {isVi ? "Cặp" : "Pairs"}
            </span>
          </div>
          <div className="hidden sm:block mt-0.5 text-micro text-muted-foreground truncate">
            {rangeLabel ? (
              <span className="font-mono tabular-nums">{rangeLabel}</span>
            ) : isVi ? (
              "30 ngày lookback log-return"
            ) : (
              "30 days lookback"
            )}
          </div>
        </div>
      </div>

      {/* Meta Bar */}
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 border-b border-border/30 pb-2 text-muted-foreground",
          isDesk ? "text-xs" : "text-micro",
        )}
      >
        <div className="flex items-center gap-2">
          <span className="font-semibold text-foreground">
            {t.correlation.matrixTitle}
          </span>
          <span className="rounded border border-border/40 bg-muted/30 px-1.5 py-0.2 font-mono text-micro uppercase text-foreground/80">
            {timeframe}
          </span>
          {rangeLabel ? (
            <span className="font-mono text-micro tabular-nums">{rangeLabel}</span>
          ) : null}
        </div>
        <div className="text-micro text-muted-foreground">
          {isVi
            ? "Nhấp vào ô bất kỳ để tra cứu khuyến nghị rủi ro"
            : "Click any cell to inspect detailed pair risk"}
        </div>
      </div>

      {/* Heat Matrix */}
      <div className="overflow-x-auto p-1.5 sm:p-2 scrollbar-thin">
        <div
          className={cn(
            "inline-grid gap-1 sm:gap-1.5",
            isDesk
              ? "min-w-full [--corr-label:3rem] sm:[--corr-label:4rem] [--corr-cell:2.6rem] sm:[--corr-cell:4rem]"
              : "gap-1 [--corr-label:3rem] [--corr-cell:2.75rem]",
          )}
          style={{
            gridTemplateColumns: `minmax(var(--corr-label), auto) repeat(${n}, minmax(var(--corr-cell), 1fr))`,
          }}
        >
          {/* Top-left corner */}
          <div className="min-h-0" aria-hidden />

          {/* Column headers */}
          {symbols.map((s) => (
            <div
              key={`h-${s}`}
              className={cn(
                "flex items-end justify-center pb-1 text-center font-mono font-bold tracking-tight text-foreground",
                isDesk ? "text-xs sm:text-sm" : "text-micro",
              )}
            >
              {s}
            </div>
          ))}

          {/* Rows */}
          {symbols.map((row, i) => (
            <div key={`r-${row}`} className="contents">
              <div
                className={cn(
                  "flex items-center font-mono font-bold tracking-tight text-foreground",
                  isDesk
                    ? "pr-2 text-xs sm:text-sm"
                    : "pr-1 text-micro",
                )}
              >
                {row}
              </div>
              {symbols.map((col, j) => {
                const v = matrix[i]?.[j] ?? (i === j ? 1 : null);
                const diagonal = i === j;
                const isSelected =
                  selectedPair &&
                  ((selectedPair.a === row && selectedPair.b === col) ||
                    (selectedPair.a === col && selectedPair.b === row));

                return (
                  <button
                    key={`${row}-${col}`}
                    type="button"
                    disabled={diagonal}
                    onClick={() => handleCellClick(row, col, v)}
                    title={
                      diagonal
                        ? `${row}: Tự tương quan 1.00`
                        : `${row} / ${col}: r=${v == null ? "N/A" : v.toFixed(3)}`
                    }
                    className={cn(
                      "flex items-center justify-center rounded-xl font-mono tabular-nums transition-[transform,background-color,border-color,box-shadow] duration-150 relative",
                      isDesk
                        ? "min-h-[2.25rem] sm:min-h-[2.5rem] text-xs sm:text-sm font-semibold"
                        : "min-h-8 px-1 text-xs font-medium",
                      cellStyle(v, diagonal),
                      isSelected
                        ? "ring-2 ring-primary ring-offset-1 ring-offset-background z-10 font-bold"
                        : "hover:scale-[1.01] hover:z-10",
                    )}
                  >
                    {diagonal
                      ? "1.00"
                      : v == null
                        ? "—"
                        : v.toFixed(2)}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Cell Inspector */}
      {selectedPair && (
        <div className={cn("animate-in fade-in slide-in-from-top-1 duration-200 rounded-xl p-2.5 sm:p-3", isDesk ? FROSTED_CARD_SURFACE : FROSTED_PANEL_CARD, "border-primary/40")}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex size-7.5 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
                <ActivityIcon className="size-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-mono text-xs font-black text-foreground sm:text-sm">
                    {selectedPair.a} / {selectedPair.b}
                  </h4>
                  <Badge
                    variant="outline"
                    className={cn(
                      "font-mono text-micro font-bold",
                      selectedPair.r != null && selectedPair.r >= 0.7
                        ? "border-bull/40 bg-bull/15 text-bull"
                        : selectedPair.r != null && selectedPair.r <= -0.7
                          ? "border-bear/40 bg-bear/15 text-bear"
                          : "border-border/50 bg-muted/20 text-muted-foreground",
                    )}
                  >
                    r = {selectedPair.r != null ? selectedPair.r.toFixed(3) : "N/A"}
                  </Badge>
                </div>
                <p className="mt-0.5 text-micro text-muted-foreground">
                  {selectedPair.r != null && selectedPair.r >= 0.7
                    ? isVi
                      ? "Tương quan thuận mạnh (r ≥ 0.7): Hai cặp cùng chiều. Mua cả hai sẽ làm tăng gấp đôi rủi ro vị thế."
                      : "Strong positive correlation (r ≥ 0.7): Long both pairs doubles directional risk exposure."
                    : selectedPair.r != null && selectedPair.r <= -0.7
                      ? isVi
                        ? "Tương quan nghịch mạnh (r ≤ -0.7): Hai cặp ngược chiều. Mua cặp này và Bán cặp kia là vị thế đồng pha."
                        : "Strong inverse correlation (r ≤ -0.7): Naturally hedged pair. Long A & Short B aligns direction."
                      : selectedPair.r != null && Math.abs(selectedPair.r) < 0.3
                        ? isVi
                          ? "Tương quan thấp hoặc độc lập (|r| < 0.3): Thích hợp để phân tán rủi ro danh mục."
                          : "Low/uncorrelated (|r| < 0.3): Ideal for portfolio diversification."
                        : isVi
                          ? "Tương quan mức độ vừa phải: Có liên kết nhưng vẫn có độ trễ giá."
                          : "Moderate correlation: Partial co-movement with manageable divergence."}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 border-t border-border/30 pt-1.5 sm:border-0 sm:pt-0 shrink-0">
              {selectedPair.samples ? (
                <span className="text-micro text-muted-foreground">
                  <span className="font-mono tabular-nums">{selectedPair.samples}</span>{" "}
                  {isVi ? "mẫu" : "samples"}
                </span>
              ) : null}
              <Link
                to="/chat"
                search={{
                  q: `market_compare mode correlation symbols ${selectedPair.a},${selectedPair.b} timeframe ${timeframe}`,
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/15 px-2 py-1 text-xs font-semibold text-primary transition-colors duration-150 hover:bg-primary/25 shadow-[0_0_8px_-2px_color-mix(in_oklab,var(--primary)_35%,transparent)]"
              >
                <MessageSquareIcon className="size-3" />
                <span>{isVi ? "Phân tích AI" : "AI Analyze"}</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Legend */}
      <div
        className={cn(
          "flex flex-wrap items-center gap-3",
          isDesk ? "mt-2" : "mt-1.5",
        )}
      >
        <div className="flex min-w-[12rem] flex-1 items-center gap-2 sm:min-w-[16rem] sm:max-w-sm">
          <span className="shrink-0 text-micro font-semibold text-bear">
            <span className="font-mono tabular-nums">-1.00</span> ({isVi ? "Nghịch mạnh" : "Inverse"})
          </span>
          <div
            className="grid h-2 flex-1 grid-cols-5 gap-0.5 overflow-hidden rounded-full"
            aria-hidden
          >
            <span className="bg-bear/65" />
            <span className="bg-bear/30" />
            <span className="bg-muted" />
            <span className="bg-bull/30" />
            <span className="bg-bull/65" />
          </div>
          <span className="shrink-0 text-micro font-semibold text-bull">
            <span className="font-mono tabular-nums">+1.00</span> ({isVi ? "Thuận mạnh" : "Positive"})
          </span>
        </div>
        <span className="font-mono text-micro text-muted-foreground">
          −1.00 / 0.00 / +1.00
        </span>
      </div>

      {/* Ranked pairs chips */}
      {ranked.length > 0 ? (
        <div className={cn(isDesk ? "mt-2" : "mt-1.5")}>
          <p
            className={cn(
"mb-1 text-micro font-bold text-muted-foreground",
            )}
          >
            {isVi ? "Cặp Tương Quan Nổi Bật Nhất" : "Ranked Correlation Pairs"}
          </p>
          <div className="flex flex-wrap gap-1 sm:gap-1.5">
            {ranked.map((p) => {
              const r = p.pearson!;
              const pos = r >= 0;
              return (
                <Button
                  key={`${p.a}-${p.b}`}
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setSelectedPair({
                      a: p.a,
                      b: p.b,
                      r: p.pearson,
                      samples: p.samples,
                    })
                  }
                  className={cn(
                    "h-auto gap-1.5 rounded-lg px-2 py-0.5 font-mono text-micro tabular-nums",
                    pos
                      ? "border-bull/30 bg-bull/10 text-bull hover:not-disabled:bg-bull/20 hover:not-disabled:text-bull shadow-[0_0_8px_-2px_color-mix(in_oklab,var(--bull)_30%,transparent)]"
                      : "border-bear/30 bg-bear/10 text-bear hover:not-disabled:bg-bear/20 hover:not-disabled:text-bear shadow-[0_0_8px_-2px_color-mix(in_oklab,var(--bear)_30%,transparent)]",
                  )}
                >
                  <span className="font-semibold text-foreground">
                    {p.a}/{p.b}
                  </span>
                  <span className="font-bold">
                    {pos ? "+" : ""}
                    {r.toFixed(2)}
                  </span>
                </Button>
              );
            })}
          </div>
        </div>
      ) : null}

      <p className="mt-1.5 text-micro leading-relaxed text-muted-foreground/80">
        {t.correlation.footnote}
      </p>
    </div>
  );
}

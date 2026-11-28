"use client";

import { useId, type ReactNode } from "react";
import { CheckCircle2Icon, Clock3Icon, XCircleIcon } from "lucide-react";
import {
  Gauge,
  GaugeArc,
  GaugeDot,
  GaugeMarks,
  GaugeText,
  GaugeTickFill,
  GaugeTrack,
  GaugeValue,
  GaugeZones,
  LinearGaugeInset,
} from "@/components/gauge";
import type { PlaybookPoiZoneItem, PlaybookTelemetryReport } from "@/lib/playbook";
import type { PriceActionSetupType } from "@/lib/signals/price-action-engine";
import { ICT_KILLZONES, convertNyWindowToVn, getNyDstInfo } from "@/lib/forex/sessions";
import { cn } from "@/lib/utils";
import { formatPlaybookPrice } from "./format";

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function pctOfRange(price: number, low: number, high: number): number {
  if (!Number.isFinite(price) || !Number.isFinite(low) || !Number.isFinite(high) || high <= low) {
    return 50;
  }
  return clamp(((price - low) / (high - low)) * 100, 0, 100);
}

/** Compact 30px circular SVG ring for the A+ 9-point score in the unified top ribbon. */
export function PlaybookScoreRing({
  score,
  maxScore = 9,
  grade,
  className,
}: {
  score: number;
  maxScore?: number;
  grade: "A" | "B" | "C";
  className?: string;
}) {
  const r = 12;
  const circ = 2 * Math.PI * r;
  const pct = clamp(maxScore > 0 ? score / maxScore : 0, 0, 1);
  const dashOffset = circ * (1 - pct);
  const strokeClass =
    grade === "A" ? "stroke-bull" : grade === "B" ? "stroke-warn" : "stroke-bear";
  const textClass =
    grade === "A" ? "text-bull" : grade === "B" ? "text-warn" : "text-bear";

  return (
    <div className={cn("relative inline-flex items-center justify-center size-8 shrink-0", className)}>
      <svg viewBox="0 0 32 32" className="size-full -rotate-90" aria-hidden="true">
        <circle
          cx="16"
          cy="16"
          r={r}
          fill="none"
          strokeWidth="2.5"
          className="stroke-border/60"
        />
        <circle
          cx="16"
          cy="16"
          r={r}
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          className={cn("transition-all duration-300", strokeClass)}
        />
      </svg>
      <span className={cn("absolute font-mono text-[10px] font-bold leading-none tabular-nums", textClass)}>
        {score}
      </span>
    </div>
  );
}

/** Compact horizontal Dealing Range + OTE ribbon for the chart bottom instrument strip. */
export function DealingRangeMiniRibbon({
  low,
  high,
  eq,
  ote618,
  ote79,
  positionPct,
  inOteZone,
  decimals,
}: {
  low: number;
  high: number;
  eq: number;
  ote618: number;
  ote79: number;
  positionPct: number;
  inOteZone: boolean;
  decimals: number;
}) {
  const p = clamp(positionPct, 0, 100);
  const oteStart = Math.min(pctOfRange(ote618, low, high), pctOfRange(ote79, low, high));
  const oteEnd = Math.max(pctOfRange(ote618, low, high), pctOfRange(ote79, low, high));
  const oteWidth = Math.max(4, oteEnd - oteStart);

  return (
    <div className="flex items-center gap-2 min-w-0">
      <span className="font-mono text-[11px] text-muted-foreground tabular-nums hidden sm:inline">
        {formatPlaybookPrice(low, decimals)}
      </span>
      <div className="relative h-4 w-32 sm:w-40 flex items-center shrink-0">
        <svg viewBox="0 0 160 16" className="w-full h-4 overflow-visible" aria-hidden="true">
          {/* Base rail */}
          <rect x="0" y="6" width="160" height="4" rx="2" className="fill-muted/70" />
          {/* Discount tint (0-50%) */}
          <rect x="0" y="6" width="80" height="4" rx="2" className="fill-bull/18" />
          {/* Premium tint (50-100%) */}
          <rect x="80" y="6" width="80" height="4" rx="2" className="fill-bear/18" />
          {/* OTE Band */}
          <rect
            x={(oteStart / 100) * 160}
            y="4.5"
            width={(oteWidth / 100) * 160}
            height="7"
            rx="1.5"
            className={inOteZone ? "fill-bull/45 stroke-bull/80" : "fill-warn/30 stroke-warn/60"}
            strokeWidth="0.75"
          />
          {/* EQ 50% marker */}
          <line x1="80" y1="2" x2="80" y2="14" className="stroke-foreground/60" strokeWidth="1" strokeDasharray="2 1.5" />
          {/* Live price diamond */}
          <circle
            cx={(p / 100) * 160}
            cy="8"
            r="3.5"
            className={inOteZone ? "fill-bull stroke-background" : "fill-foreground stroke-background"}
            strokeWidth="1.2"
          />
        </svg>
      </div>
      <span className="font-mono text-[11px] text-muted-foreground tabular-nums hidden sm:inline">
        {formatPlaybookPrice(high, decimals)}
      </span>
      <span
        className={cn(
          "font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded border tabular-nums shrink-0",
          inOteZone
            ? "border-bull/40 bg-bull/12 text-bull"
            : p < 48
              ? "border-bull/30 bg-bull/8 text-bull"
              : p > 52
                ? "border-bear/30 bg-bear/8 text-bear"
                : "border-warn/35 bg-warn/10 text-warn",
        )}
        title={`EQ ${formatPlaybookPrice(eq, decimals)}`}
      >
        {p.toFixed(0)}%
      </span>
    </div>
  );
}

type CheckTone = "pass" | "warn" | "fail";

interface StageCheckChip {
  label: string;
  tone: CheckTone;
}

/** Crisp, wrap-safe completion pill strip showing what passed vs waiting in each stage. */
function StageCheckStrip({ items, trailing }: { items: StageCheckChip[]; trailing?: ReactNode }) {
  return (
    <div className="shrink-0 flex flex-wrap items-center gap-1.5 rounded-lg border border-border/60 bg-muted/20 px-2 py-1 text-[11px]">
      {items.map((item) => {
        const Icon =
          item.tone === "pass"
            ? CheckCircle2Icon
            : item.tone === "fail"
              ? XCircleIcon
              : Clock3Icon;
        return (
          <span
            key={item.label}
            className={cn(
              "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 leading-tight",
              item.tone === "pass"
                ? "border-bull/35 bg-bull/12 text-bull"
                : item.tone === "fail"
                  ? "border-bear/35 bg-bear/12 text-bear"
                  : "border-warn/35 bg-warn/10 text-warn",
            )}
          >
            <Icon className="size-3 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </span>
        );
      })}
      {trailing != null ? (
        <span className="ml-auto font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
          {trailing}
        </span>
      ) : null}
    </div>
  );
}

/** Master switcher rendering the bespoke live SVG schematic for each of the 8 Playbook stages. */
export function PlaybookStageVisual({
  report,
  stageNumber,
  isVi,
  isLive = false,
}: {
  report: PlaybookTelemetryReport;
  stageNumber: number;
  isVi: boolean;
  isLive?: boolean;
}) {
  switch (stageNumber) {
    case 1:
      return <Stage1StructureVisual report={report} isVi={isVi} isLive={isLive} />;
    case 2:
      return <Stage2PoiVisual report={report} isVi={isVi} isLive={isLive} />;
    case 3:
      return <Stage3CandleVisual report={report} isVi={isVi} isLive={isLive} />;
    case 4:
      return <Stage4KillzoneVisual report={report} isVi={isVi} isLive={isLive} />;
    case 5:
      return <Stage5SetupsVisual report={report} isVi={isVi} isLive={isLive} />;
    case 6:
      return <Stage6ScorecardVisual report={report} isVi={isVi} />;
    case 7:
      return <Stage7SizingVisual report={report} isVi={isVi} isLive={isLive} />;
    case 8:
      return <Stage8AuditVisual report={report} isVi={isVi} />;
    default:
      return <Stage1StructureVisual report={report} isVi={isVi} isLive={isLive} />;
  }
}

/* ============================================================================
 * STAGE 1: Vertical Dealing Range + OTE Band + 5-Dot Structure Checklist
 * ========================================================================== */
function Stage1StructureVisual({
  report,
  isVi,
  isLive,
}: {
  report: PlaybookTelemetryReport;
  isVi: boolean;
  isLive: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const s = report.stage1Structure;
  const dec = report.decimals;
  const topY = 26;
  const botY = 150;
  const spanY = botY - topY; // 124
  const eqY = topY + spanY / 2; // 88
  const priceY = clamp(botY - (clamp(s.positionInRangePct, 0, 100) / 100) * spanY, topY + 2, botY - 2);
  const oteTopPct = Math.max(
    pctOfRange(s.ote618, s.dealingRangeLow, s.dealingRangeHigh),
    pctOfRange(s.ote79, s.dealingRangeLow, s.dealingRangeHigh),
  );
  const oteBotPct = Math.min(
    pctOfRange(s.ote618, s.dealingRangeLow, s.dealingRangeHigh),
    pctOfRange(s.ote79, s.dealingRangeLow, s.dealingRangeHigh),
  );
  const oteY = botY - (oteTopPct / 100) * spanY;
  const oteH = Math.max(12, ((oteTopPct - oteBotPct) / 100) * spanY);

  const biasStroke =
    s.htfBias === "bullish" ? "stroke-bull" : s.htfBias === "bearish" ? "stroke-bear" : "stroke-muted-foreground";
  const biasFill =
    s.htfBias === "bullish" ? "fill-bull" : s.htfBias === "bearish" ? "fill-bear" : "fill-muted-foreground";

  const zonePreferred =
    (s.htfBias === "bullish" && s.zone === "discount") ||
    (s.htfBias === "bearish" && s.zone === "premium") ||
    s.inOteZone;

  const chips: StageCheckChip[] = [
    {
      label:
        s.htfBias === "neutral"
          ? isVi
            ? `${s.htfTimeframe.toUpperCase()} Đi ngang`
            : `${s.htfTimeframe.toUpperCase()} Neutral`
          : `${s.htfTimeframe.toUpperCase()} ${s.htfBias === "bullish" ? "BULL" : "BEAR"}`,
      tone: s.htfBias === "neutral" ? "warn" : "pass",
    },
    {
      label: s.inOteZone
        ? "OTE 0.62–0.79"
        : s.zone === "discount"
          ? "Discount"
          : s.zone === "premium"
            ? "Premium"
            : "Equilibrium",
      tone: zonePreferred ? "pass" : "warn",
    },
    {
      label: `${isVi ? "Cấu trúc" : "Break"} ${s.structureChecklistScore}/${s.structureChecklist.length}`,
      tone: s.structureChecklistScore >= 3 ? "pass" : "warn",
    },
  ];

  return (
    <div className="flex flex-col gap-1.5 min-h-0">
      <div className="w-full aspect-[3/2] max-h-[clamp(118px,24dvh,248px)] max-lg:max-h-[220px] rounded-xl border border-border/60 bg-background/80 p-1.5 flex items-center justify-center overflow-hidden">
        <svg viewBox="0 0 264 176" preserveAspectRatio="xMidYMid meet" className="w-full h-full" role="img" aria-label="Dealing range and OTE schematic">
          <defs>
            <linearGradient id={`${uid}-prem`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--bear)" stopOpacity="0.16" />
              <stop offset="100%" stopColor="var(--bear)" stopOpacity="0.03" />
            </linearGradient>
            <linearGradient id={`${uid}-disc`} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="var(--bull)" stopOpacity="0.16" />
              <stop offset="100%" stopColor="var(--bull)" stopOpacity="0.03" />
            </linearGradient>
          </defs>

          {/* HI / LO boundary pills */}
          <rect x="12" y="5" width="24" height="15" rx="3.5" className="fill-bear/16 stroke-bear/45" strokeWidth="0.75" />
          <text x="24" y="15.5" textAnchor="middle" className="fill-bear font-sans text-[9px] font-bold">HI</text>
          <text x="41" y="16" className="fill-bear font-mono text-[9.5px] font-semibold tabular-nums">
            {formatPlaybookPrice(s.dealingRangeHigh, dec)}
          </text>

          <rect x="12" y="155" width="24" height="15" rx="3.5" className="fill-bull/16 stroke-bull/45" strokeWidth="0.75" />
          <text x="24" y="165.5" textAnchor="middle" className="fill-bull font-sans text-[9px] font-bold">LO</text>
          <text x="41" y="166" className="fill-bull font-mono text-[9.5px] font-semibold tabular-nums">
            {formatPlaybookPrice(s.dealingRangeLow, dec)}
          </text>

          {/* Premium & Discount dealing range container */}
          <rect x="12" y={topY} width="128" height={spanY / 2} rx="4" fill={`url(#${uid}-prem)`} className="stroke-bear/30" strokeWidth="0.9" />
          <rect x="12" y={eqY} width="128" height={spanY / 2} rx="4" fill={`url(#${uid}-disc)`} className="stroke-bull/30" strokeWidth="0.9" />

          <text x="18" y={topY + 13} className="fill-bear/85 font-sans text-[9px] font-semibold uppercase tracking-wider">
            PREMIUM
          </text>
          <text x="18" y={botY - 6} className="fill-bull/85 font-sans text-[9px] font-semibold uppercase tracking-wider">
            DISCOUNT
          </text>

          {/* OTE Highlight Band */}
          <rect
            x="14"
            y={oteY}
            width="124"
            height={oteH}
            rx="3.5"
            className={s.inOteZone ? "fill-bull/26 stroke-bull/85" : "fill-warn/18 stroke-warn/65"}
            strokeWidth="1"
          />
          <text
            x="20"
            y={oteY + oteH / 2 + 3.5}
            className={cn("font-mono text-[9px] font-bold", s.inOteZone ? "fill-bull" : "fill-warn")}
          >
            OTE 0.62–0.79
          </text>

          {/* Equilibrium 50% line + non-overlapping EQ tag inside range */}
          <line x1="10" y1={eqY} x2="144" y2={eqY} className="stroke-foreground/50" strokeWidth="1" strokeDasharray="3 2.5" />
          <text
            x="136"
            y={priceY < eqY ? eqY + 11 : eqY - 4}
            textAnchor="end"
            className="fill-muted-foreground font-mono text-[8.5px] font-medium tabular-nums"
          >
            EQ {formatPlaybookPrice(s.equilibrium, dec)}
          </text>

          {/* Live price rail + NOW % pill (clears EQ label completely) */}
          <line x1="10" y1={priceY} x2="144" y2={priceY} className="stroke-foreground/85" strokeWidth="1.2" />
          {isLive ? (
            <circle cx="140" cy={priceY} r="6.5" className="fill-foreground/20 motion-safe:animate-ping" />
          ) : null}
          <circle cx="140" cy={priceY} r="3.4" className="fill-foreground stroke-background" strokeWidth="1.2" />
          <rect x="147" y={priceY - 8} width="38" height="16" rx="4" className="fill-foreground stroke-background" strokeWidth="0.8" />
          <text x="166" y={priceY + 3.2} textAnchor="middle" className="fill-background font-mono text-[9px] font-bold tabular-nums">
            {s.positionInRangePct.toFixed(0)}%
          </text>

          {/* HTF Direction Vector Card on right (x: 192..254) */}
          <g transform="translate(224, 58)">
            <rect x="-32" y="-34" width="64" height="76" rx="8" className="fill-muted/25 stroke-border/70" strokeWidth="1" />
            <text x="0" y="-17" textAnchor="middle" className="fill-muted-foreground font-sans text-[8.5px] font-semibold uppercase tracking-wider">
              {s.htfTimeframe} BIAS
            </text>
            {s.htfBias === "bullish" ? (
              <path d="M-9 10 L0 -5 L9 10 M0 -5 L0 16" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={biasStroke} />
            ) : s.htfBias === "bearish" ? (
              <path d="M-9 -2 L0 13 L9 -2 M0 13 L0 -8" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={biasStroke} />
            ) : (
              <path d="M-12 4 L12 4" fill="none" strokeWidth="2.2" strokeLinecap="round" className={biasStroke} />
            )}
            <text x="0" y="32" textAnchor="middle" className={cn("font-mono text-[9.5px] font-bold uppercase", biasFill)}>
              {s.lastBreakType}
            </text>
          </g>

          {/* 5-dot break checklist summary inside right bottom */}
          <g transform="translate(192, 114)">
            <text x="32" y="10" textAnchor="middle" className="fill-muted-foreground font-sans text-[8.5px] font-semibold uppercase tracking-wide">
              {isVi ? "PHÁ CẤU TRÚC" : "BREAK CHECKS"}
            </text>
            {s.structureChecklist.map((item, idx) => (
              <circle
                key={item.id}
                cx={10 + idx * 11}
                cy="25"
                r="3.6"
                className={item.passed ? "fill-bull" : "fill-muted stroke-border"}
                strokeWidth={item.passed ? 0 : 1}
              >
                <title>{`${idx + 1}. ${isVi ? item.questionVi : item.questionEn}`}</title>
              </circle>
            ))}
          </g>
        </svg>
      </div>

      <StageCheckStrip items={chips} trailing={formatPlaybookPrice(s.currentPrice, dec)} />
    </div>
  );
}

/* ============================================================================
 * STAGE 2: POI & Liquidity Stack Diagram
 * ========================================================================== */
const POI_SHORT_KIND: Record<PlaybookPoiZoneItem["kind"], string> = {
  OB_FVG_CONFLUENCE: "OB+FVG",
  LIQUIDITY_POOL: "LIQ POOL",
  ROUND_NUMBER: "ROUND",
  PDH_PDL: "PDH/PDL",
  OB: "OB",
  FVG: "FVG",
};

interface PlacedPoiZone {
  zone: PlaybookPoiZoneItem;
  y: number;
}

/**
 * Places up to 4 POI cards in descending price order inside [trackTop, trackBottom - boxH]
 * while preserving proportional spacing when separated and guaranteeing zero overlap.
 */
function layoutPoiZones(
  zones: PlaybookPoiZoneItem[],
  minP: number,
  maxP: number,
  trackTop: number,
  trackBottom: number,
  boxH: number,
  minGap: number,
): PlacedPoiZone[] {
  if (zones.length === 0) return [];
  const sorted = [...zones].sort((a, b) => b.midpoint - a.midpoint);
  const maxY = trackBottom - boxH;
  const span = Math.max(1, maxY - trackTop);

  const ys = sorted.map((z) => {
    const pct = pctOfRange(z.midpoint, minP, maxP) / 100;
    return clamp(maxY - pct * span, trackTop, maxY);
  });

  // Forward pass: push overlapping lower cards downward
  for (let i = 1; i < ys.length; i++) {
    ys[i] = Math.max(ys[i]!, ys[i - 1]! + boxH + minGap);
  }
  // Backward pass: keep bottom card inside track and pull upper cards up if needed
  ys[ys.length - 1] = Math.min(ys[ys.length - 1]!, maxY);
  for (let i = ys.length - 2; i >= 0; i--) {
    ys[i] = Math.min(ys[i]!, ys[i + 1]! - boxH - minGap);
  }
  // Final clamp safety
  for (let i = 0; i < ys.length; i++) {
    ys[i] = clamp(ys[i]!, trackTop, maxY);
  }

  return sorted.map((zone, idx) => ({ zone, y: ys[idx]! }));
}

/** Interpolates current price Y smoothly against BSL, placed POI cards, and SSL. */
function interpolatePriceY(
  price: number,
  maxP: number,
  minP: number,
  placed: PlacedPoiZone[],
  bslY: number,
  sslY: number,
  boxH: number,
): number {
  const anchors: Array<{ p: number; y: number }> = [{ p: maxP, y: bslY + 4 }];
  for (const item of placed) {
    anchors.push({ p: item.zone.midpoint, y: item.y + boxH / 2 });
  }
  anchors.push({ p: minP, y: sslY - 4 });

  // Ensure strictly monotonic order from highest price to lowest price
  anchors.sort((a, b) => b.p - a.p);
  if (price >= anchors[0]!.p) return anchors[0]!.y;
  const last = anchors[anchors.length - 1]!;
  if (price <= last.p) return last.y;

  for (let i = 0; i < anchors.length - 1; i++) {
    const hi = anchors[i]!;
    const lo = anchors[i + 1]!;
    if (price <= hi.p && price >= lo.p) {
      const denom = hi.p - lo.p;
      if (denom <= 1e-9) return (hi.y + lo.y) / 2;
      const t = (hi.p - price) / denom;
      return hi.y + t * (lo.y - hi.y);
    }
  }
  return (bslY + sslY) / 2;
}

/** Computes a crisp chevron arrowhead aligned to the tangent from (fromX, fromY) to (tipX, tipY). */
function arrowHeadPath(tipX: number, tipY: number, fromX: number, fromY: number, size = 6.5): string {
  const angle = Math.atan2(tipY - fromY, tipX - fromX);
  const spread = 0.5;
  const x1 = tipX - size * Math.cos(angle - spread);
  const y1 = tipY - size * Math.sin(angle - spread);
  const x2 = tipX - size * Math.cos(angle + spread);
  const y2 = tipY - size * Math.sin(angle + spread);
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${tipX.toFixed(1)} ${tipY.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

function Stage2PoiVisual({
  report,
  isVi,
  isLive,
}: {
  report: PlaybookTelemetryReport;
  isVi: boolean;
  isLive: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const poi = report.stage2Poi;
  const dec = report.decimals;
  const topZones = poi.activeZones.slice(0, 4);

  const BSL_Y = 26;
  const SSL_Y = 150;
  const BOX_H = 19;
  const TRACK_TOP = 35;
  const TRACK_BOT = 141;

  const allPrices = [
    poi.bslTarget,
    poi.sslTarget,
    report.currentPrice,
    ...topZones.flatMap((z) => [z.low, z.high, z.midpoint]),
  ].filter((v) => Number.isFinite(v) && v > 0);
  const minP = allPrices.length ? Math.min(...allPrices) : report.currentPrice - 1;
  const maxP = allPrices.length ? Math.max(...allPrices) : report.currentPrice + 1;

  const placed = layoutPoiZones(topZones, minP, maxP, TRACK_TOP, TRACK_BOT, BOX_H, 5);
  const curY = clamp(
    interpolatePriceY(report.currentPrice, maxP, minP, placed, BSL_Y, SSL_Y, BOX_H),
    BSL_Y + 5,
    SSL_Y - 5,
  );

  const effectiveSweepType: "sweep_high" | "sweep_low" | "none" = !poi.hasLiquiditySweep
    ? "none"
    : poi.sweepType !== "none"
      ? poi.sweepType
      : Math.abs(report.currentPrice - poi.bslTarget) <= Math.abs(report.currentPrice - poi.sslTarget)
        ? "sweep_high"
        : "sweep_low";

  // Dedicated Sweep Lane (x: 204..252) so the sweep curve & arrowhead are never clipped or obscured
  const sweepCurve =
    effectiveSweepType === "sweep_high"
      ? "M 208 52 C 214 28, 218 12, 225 12 C 232 12, 238 32, 246 56"
      : "M 208 124 C 214 148, 218 164, 225 164 C 232 164, 238 144, 246 120";
  const sweepHead =
    effectiveSweepType === "sweep_high"
      ? arrowHeadPath(246, 56, 238, 32, 6.5)
      : arrowHeadPath(246, 120, 238, 144, 6.5);

  return (
    <div className="flex flex-col gap-1.5 min-h-0">
      <div className="w-full aspect-[3/2] max-h-[clamp(118px,24dvh,248px)] max-lg:max-h-[220px] rounded-xl border border-border/60 bg-background/80 p-1.5 flex items-center justify-center overflow-hidden">
        <svg viewBox="0 0 264 176" preserveAspectRatio="xMidYMid meet" className="w-full h-full" role="img" aria-label="POI and liquidity stack">
          <defs>
            <linearGradient id={`${uid}-bsl`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--bear)" stopOpacity="0.16" />
              <stop offset="100%" stopColor="var(--bear)" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={`${uid}-ssl`} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="var(--bull)" stopOpacity="0.16" />
              <stop offset="100%" stopColor="var(--bull)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Subtle liquidity zone bands above BSL / below SSL */}
          <rect x="10" y="6" width="244" height="20" rx="4" fill={`url(#${uid}-bsl)`} />
          <rect x="10" y="150" width="244" height="20" rx="4" fill={`url(#${uid}-ssl)`} />

          {/* Vertical price spine separating POI stack (left) from NOW & Sweep lanes (right) */}
          <line x1="166" y1={BSL_Y} x2="166" y2={SSL_Y} className="stroke-border/55" strokeWidth="1" />

          {/* BSL / PDH top liquidity rail + header pill */}
          <line x1="10" y1={BSL_Y} x2="166" y2={BSL_Y} className="stroke-bear/80" strokeWidth="1.1" strokeDasharray="3 2.5" />
          <line x1="166" y1={BSL_Y} x2="252" y2={BSL_Y} className="stroke-bear/35" strokeWidth="1" strokeDasharray="2.5 2.5" />
          <rect x="10" y="8" width="24" height="13" rx="3" className="fill-bear/18 stroke-bear/50" strokeWidth="0.75" />
          <text x="22" y="17" textAnchor="middle" className="fill-bear font-mono text-[7.5px] font-bold">
            BSL
          </text>
          <text x="39" y="17.5" className="fill-bear font-mono text-[8.5px] font-semibold tabular-nums">
            {formatPlaybookPrice(poi.bslTarget, dec)}
          </text>

          {/* SSL / PDL bottom liquidity rail + footer pill */}
          <line x1="10" y1={SSL_Y} x2="166" y2={SSL_Y} className="stroke-bull/80" strokeWidth="1.1" strokeDasharray="3 2.5" />
          <line x1="166" y1={SSL_Y} x2="252" y2={SSL_Y} className="stroke-bull/35" strokeWidth="1" strokeDasharray="2.5 2.5" />
          <rect x="10" y="155" width="24" height="13" rx="3" className="fill-bull/18 stroke-bull/50" strokeWidth="0.75" />
          <text x="22" y="164" textAnchor="middle" className="fill-bull font-mono text-[7.5px] font-bold">
            SSL
          </text>
          <text x="39" y="164.5" className="fill-bull font-mono text-[8.5px] font-semibold tabular-nums">
            {formatPlaybookPrice(poi.sslTarget, dec)}
          </text>

          {/* Current price reference line (drawn behind POI cards so card labels stay crisp) */}
          <line
            x1="10"
            y1={curY}
            x2="166"
            y2={curY}
            className="stroke-foreground/55"
            strokeWidth="1"
            strokeDasharray="2 2"
          />

          {/* Active POI cards (anti-collision stacked, clean left accent + right price) */}
          {placed.length > 0 ? (
            placed.map(({ zone: z, y }) => {
              const isBull = z.direction === "bull";
              const isNeutral = z.direction === "neutral";
              const fresh = z.freshnessScore >= 2;
              const shortKind = POI_SHORT_KIND[z.kind] ?? z.kind;
              const toneFill = isNeutral
                ? "fill-muted/35"
                : isBull
                  ? fresh
                    ? "fill-bull/18"
                    : "fill-bull/10"
                  : fresh
                    ? "fill-bear/18"
                    : "fill-bear/10";
              const toneStroke = isNeutral
                ? "stroke-border"
                : isBull
                  ? fresh
                    ? "stroke-bull/85"
                    : "stroke-bull/45"
                  : fresh
                    ? "stroke-bear/85"
                    : "stroke-bear/45";
              const toneAccent = isNeutral ? "fill-muted-foreground" : isBull ? "fill-bull" : "fill-bear";
              const toneText = isNeutral ? "fill-foreground" : isBull ? "fill-bull" : "fill-bear";

              return (
                <g key={z.id}>
                  <title>{`${isVi ? z.labelVi : z.labelEn} · ${formatPlaybookPrice(z.midpoint, dec)} (${isVi ? z.freshnessLabelVi : z.freshnessLabelEn})`}</title>
                  {/* Connector tick to right price spine */}
                  <line x1="160" y1={y + BOX_H / 2} x2="166" y2={y + BOX_H / 2} className={toneStroke} strokeWidth="0.9" />
                  <circle cx="166" cy={y + BOX_H / 2} r="1.6" className={toneAccent} />

                  {/* Solid backdrop prevents dashed NOW line from bleeding through card text */}
                  <rect x="10" y={y} width="150" height={BOX_H} rx="4" className="fill-background/95" />
                  <rect
                    x="10"
                    y={y}
                    width="150"
                    height={BOX_H}
                    rx="4"
                    className={cn(toneFill, toneStroke)}
                    strokeWidth="0.9"
                    strokeDasharray={fresh ? undefined : "2.5 2"}
                  />
                  {/* Left 2.5px direction accent bar */}
                  <rect x="10" y={y} width="3" height={BOX_H} rx="1.5" className={toneAccent} />
                  {/* Freshness indicator dot */}
                  <circle
                    cx="20"
                    cy={y + BOX_H / 2}
                    r="2"
                    className={fresh ? toneAccent : cn("fill-background", toneStroke)}
                    strokeWidth={fresh ? 0 : 1}
                  />
                  <text x="26" y={y + 12.5} className={cn("font-mono text-[8px] font-semibold tracking-tight", toneText)}>
                    {shortKind}
                  </text>
                  <text
                    x="154"
                    y={y + 12.5}
                    textAnchor="end"
                    className="fill-foreground/90 font-mono text-[8px] font-medium tabular-nums"
                  >
                    {formatPlaybookPrice(z.midpoint, dec)}
                  </text>
                </g>
              );
            })
          ) : (
            <text x="85" y="91" textAnchor="middle" className="fill-muted-foreground font-mono text-[8.5px]">
              {isVi ? "Chưa có POI gần giá" : "No active POI zones"}
            </text>
          )}

          {/* Current price NOW marker & pill in its own clear column (x: 166..199) */}
          {isLive ? (
            <circle cx="166" cy={curY} r="5.5" className="fill-foreground/25 motion-safe:animate-ping" />
          ) : null}
          <circle cx="166" cy={curY} r="2.6" className="fill-foreground stroke-background" strokeWidth="1" />
          <line x1="166" y1={curY} x2="171" y2={curY} className="stroke-foreground" strokeWidth="1.2" />
          <rect
            x="171"
            y={curY - 6.5}
            width="28"
            height="13"
            rx="3.5"
            className="fill-foreground stroke-background"
            strokeWidth="0.8"
          />
          <text
            x="185"
            y={curY + 2.7}
            textAnchor="middle"
            className="fill-background font-mono text-[7.5px] font-bold tracking-tight"
          >
            NOW
          </text>

          {/* Dedicated Sweep Lane (x: 204..254) — completely unobstructed, haloed arrow */}
          {effectiveSweepType !== "none" ? (
            <g>
              {/* Soft glow at the liquidity pierce extreme */}
              <circle
                cx="225"
                cy={effectiveSweepType === "sweep_high" ? 12 : 164}
                r="7"
                className="fill-warn/18"
              />
              {/* Background halo under curve & arrowhead so dashed BSL/SSL line never obscures arrow */}
              <path
                d={sweepCurve}
                fill="none"
                strokeWidth="4.8"
                strokeLinecap="round"
                className="stroke-background"
              />
              <path
                d={sweepHead}
                fill="none"
                strokeWidth="4.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="stroke-background"
              />
              {/* Main sweep curve + crisp arrowhead */}
              <path
                d={sweepCurve}
                fill="none"
                strokeWidth="2"
                strokeLinecap="round"
                className="stroke-warn"
              />
              <path
                d={sweepHead}
                fill="none"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="stroke-warn"
              />
              {/* Sweep turning point dot */}
              {isLive ? (
                <circle
                  cx="225"
                  cy={effectiveSweepType === "sweep_high" ? 12 : 164}
                  r="5"
                  className="fill-warn/30 motion-safe:animate-ping"
                />
              ) : null}
              <circle
                cx="225"
                cy={effectiveSweepType === "sweep_high" ? 12 : 164}
                r="2.4"
                className="fill-warn stroke-background"
                strokeWidth="0.9"
              />
              <text
                x="228"
                y={effectiveSweepType === "sweep_high" ? 70 : 109}
                textAnchor="middle"
                className="fill-warn font-mono text-[7px] font-bold tracking-wider"
              >
                SWEEP
              </text>
            </g>
          ) : (
            <g opacity="0.55">
              <line x1="228" y1={BSL_Y + 6} x2="228" y2={SSL_Y - 6} className="stroke-border" strokeWidth="1" strokeDasharray="2 2.5" />
              <circle cx="228" cy={BSL_Y} r="2.2" className="fill-background stroke-bear/70" strokeWidth="1" />
              <circle cx="228" cy={SSL_Y} r="2.2" className="fill-background stroke-bull/70" strokeWidth="1" />
              <rect x="210" y="81" width="36" height="14" rx="3" className="fill-muted/50 stroke-border/60" strokeWidth="0.75" />
              <text x="228" y="90.5" textAnchor="middle" className="fill-muted-foreground font-mono text-[7px] font-medium">
                {isVi ? "CHỜ" : "WAIT"}
              </text>
            </g>
          )}
        </svg>
      </div>

      <StageCheckStrip
        items={[
          {
            label: isVi
              ? `POI giữ lại: ${poi.activeZones.length}`
              : `POI kept: ${poi.activeZones.length}`,
            tone: poi.activeZones.length > 0 ? "pass" : "fail",
          },
          {
            label:
              effectiveSweepType === "sweep_high"
                ? isVi
                  ? "Sweep BSL xong"
                  : "SWEEP HIGH"
                : effectiveSweepType === "sweep_low"
                  ? isVi
                    ? "Sweep SSL xong"
                    : "SWEEP LOW"
                  : isVi
                    ? "Chưa sweep"
                    : "No sweep yet",
            tone: effectiveSweepType !== "none" ? "pass" : "warn",
          },
        ]}
      />
    </div>
  );
}

/* ============================================================================
 * STAGE 3: Live Magnified Candlestick Anatomy SVG
 * ========================================================================== */
function Stage3CandleVisual({
  report,
  isVi,
  isLive,
}: {
  report: PlaybookTelemetryReport;
  isVi: boolean;
  isLive: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const c = report.stage3Candle;
  const isBull = c.close >= c.open;
  const totalH = 126;
  const topY = 24;
  const range = Math.max(c.high - c.low, 1e-9);
  const bodyTopVal = Math.max(c.open, c.close);
  const bodyBotVal = Math.min(c.open, c.close);
  const bodyTopY = topY + ((c.high - bodyTopVal) / range) * totalH;
  const bodyBotY = topY + ((c.high - bodyBotVal) / range) * totalH;
  const bodyH = Math.max(6, bodyBotY - bodyTopY);
  const closeY = clamp(topY + ((c.high - c.close) / range) * totalH, topY + 2, topY + totalH - 2);
  const openY = clamp(topY + ((c.high - c.open) / range) * totalH, topY + 2, topY + totalH - 2);
  const atrFill = clamp((c.rangeToAtr / 2.2) * 100, 6, 100);
  const atrThresholdX = 136 + (1.2 / 2.2) * 114; // 1.2x displacement gate tick

  const closeShort =
    c.closeThird === "top_third"
      ? isVi
        ? "Đóng 1/3 trên"
        : "Close Top 1/3"
      : c.closeThird === "bottom_third"
        ? isVi
          ? "Đóng 1/3 dưới"
          : "Close Bot 1/3"
        : isVi
          ? "Đóng 1/3 giữa"
          : "Close Mid 1/3";

  const chips: StageCheckChip[] = [
    {
      label:
        c.regime === "displacement"
          ? isVi
            ? "Xung lực ≥1.2×"
            : "Impulse ≥1.2×"
          : c.regime === "compression"
            ? isVi
              ? `Nén ${c.rangeToAtr.toFixed(2)}× (chờ)`
              : `Compress ${c.rangeToAtr.toFixed(2)}×`
            : isVi
              ? `Biên độ ${c.rangeToAtr.toFixed(2)}×`
              : `Normal ${c.rangeToAtr.toFixed(2)}×`,
      tone: c.regime === "displacement" ? "pass" : "warn",
    },
    {
      label: closeShort,
      tone: c.closeThird === "middle_third" ? "warn" : "pass",
    },
    ...(c.isPinbarRejection
      ? [{ label: "Pinbar ≥67%", tone: "pass" as CheckTone }]
      : c.leavesFvgImbalance
        ? [{ label: "FVG", tone: "pass" as CheckTone }]
        : []),
  ];

  return (
    <div className="flex flex-col gap-1.5 min-h-0">
      <div className="w-full aspect-[3/2] max-h-[clamp(118px,24dvh,248px)] max-lg:max-h-[220px] rounded-xl border border-border/60 bg-background/80 p-1.5 flex items-center justify-center overflow-hidden">
        <svg viewBox="0 0 264 176" preserveAspectRatio="xMidYMid meet" className="w-full h-full" role="img" aria-label="Candle anatomy schematic">
          <defs>
            <linearGradient id={`${uid}-body`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isBull ? "var(--bull)" : "var(--bear)"} stopOpacity="0.92" />
              <stop offset="100%" stopColor={isBull ? "var(--bull)" : "var(--bear)"} stopOpacity="0.58" />
            </linearGradient>
          </defs>

          {/* Outer candle chamber + thirds bands */}
          <rect x="12" y="24" width="108" height="42" rx="3" className={c.closeThird === "top_third" ? "fill-bull/14" : "fill-muted/10"} />
          <rect x="12" y="66" width="108" height="42" className={c.closeThird === "middle_third" ? "fill-warn/12" : "fill-muted/5"} />
          <rect x="12" y="108" width="108" height="42" rx="3" className={c.closeThird === "bottom_third" ? "fill-bear/14" : "fill-muted/10"} />
          <rect x="12" y="24" width="108" height="126" rx="6" fill="none" className="stroke-border/55" strokeWidth="0.9" />
          <line x1="12" y1="66" x2="120" y2="66" className="stroke-border/50" strokeDasharray="2.5 2" />
          <line x1="12" y1="108" x2="120" y2="108" className="stroke-border/50" strokeDasharray="2.5 2" />

          {/* Thirds micro-labels */}
          <text x="17" y="34" className="fill-muted-foreground/80 font-mono text-[7px]">1/3</text>
          <text x="17" y="76" className="fill-muted-foreground/80 font-mono text-[7px]">2/3</text>
          <text x="17" y="118" className="fill-muted-foreground/80 font-mono text-[7px]">3/3</text>

          {/* Magnified Wick */}
          <line
            x1="68"
            y1={topY + 2}
            x2="68"
            y2={topY + totalH - 2}
            strokeWidth="2.4"
            strokeLinecap="round"
            className={isBull ? "stroke-bull" : "stroke-bear"}
          />
          {/* Magnified Body */}
          <rect
            x="51"
            y={bodyTopY}
            width="34"
            height={bodyH}
            rx="3.5"
            fill={`url(#${uid}-body)`}
            className={isBull ? "stroke-bull" : "stroke-bear"}
            strokeWidth="1.2"
          />

          {/* Open tick on left + live Close pointer on right */}
          <line x1="41" y1={openY} x2="51" y2={openY} className="stroke-muted-foreground" strokeWidth="1" />
          <text x="38" y={openY + 2.5} textAnchor="end" className="fill-muted-foreground font-mono text-[7px]">O</text>

          <line x1="85" y1={closeY} x2="118" y2={closeY} className="stroke-foreground/80" strokeWidth="1.1" />
          {isLive ? (
            <circle cx="98" cy={closeY} r="5.5" className="fill-foreground/25 motion-safe:animate-ping" />
          ) : null}
          <circle cx="98" cy={closeY} r="2.8" className="fill-foreground stroke-background" strokeWidth="1" />
          <text x="115" y={closeY - 4} textAnchor="end" className="fill-foreground font-mono text-[7px] font-bold">C</text>

          {/* Top status caption */}
          <text x="12" y="15" className="fill-muted-foreground font-mono text-[8px] uppercase tracking-wider">
            {isBull ? (isVi ? "NẾN TĂNG" : "BULL CANDLE") : isVi ? "NẾN GIẢM" : "BEAR CANDLE"}
          </text>

          {/* Right side telemetry callouts (x: 136..252) */}
          <text x="136" y="34" className="fill-muted-foreground font-mono text-[8px]">
            {isVi ? "Râu trên" : "Upper wick"}
          </text>
          <text x="250" y="34" textAnchor="end" className="fill-foreground font-mono text-[10px] font-bold tabular-nums">
            {c.upperWickPct.toFixed(0)}%
          </text>
          <rect x="136" y="40" width="114" height="4.5" rx="2.25" className="fill-muted/60" />
          <rect
            x="136"
            y="40"
            width={(clamp(c.upperWickPct, 0, 100) / 100) * 114}
            height="4.5"
            rx="2.25"
            className={c.upperWickPct >= 66.7 ? "fill-warn" : "fill-foreground/75"}
          />

          <text x="136" y="76" className="fill-muted-foreground font-mono text-[8px]">
            Range / ATR
          </text>
          <text
            x="250"
            y="76"
            textAnchor="end"
            className={cn(
              "font-mono text-[10.5px] font-bold tabular-nums",
              c.regime === "displacement" ? "fill-bull" : c.regime === "compression" ? "fill-warn" : "fill-foreground",
            )}
          >
            {c.rangeToAtr.toFixed(2)}×
          </text>
          <rect x="136" y="83" width="114" height="6" rx="3" className="fill-muted/65" />
          <rect
            x="136"
            y="83"
            width={(atrFill / 100) * 114}
            height="6"
            rx="3"
            className={c.regime === "displacement" ? "fill-bull" : c.regime === "compression" ? "fill-warn" : "fill-primary"}
          />
          {/* 1.2x Displacement threshold tick */}
          <line x1={atrThresholdX} y1="80" x2={atrThresholdX} y2="92" className="stroke-bull/85" strokeWidth="1.2" />
          <text x={atrThresholdX} y="101" textAnchor="middle" className="fill-muted-foreground font-mono text-[7px]">
            1.2×
          </text>

          <text x="136" y="128" className="fill-muted-foreground font-mono text-[8px]">
            {isVi ? "Râu dưới" : "Lower wick"}
          </text>
          <text x="250" y="128" textAnchor="end" className="fill-foreground font-mono text-[10px] font-bold tabular-nums">
            {c.lowerWickPct.toFixed(0)}%
          </text>
          <rect x="136" y="134" width="114" height="4.5" rx="2.25" className="fill-muted/60" />
          <rect
            x="136"
            y="134"
            width={(clamp(c.lowerWickPct, 0, 100) / 100) * 114}
            height="4.5"
            rx="2.25"
            className={c.lowerWickPct >= 66.7 ? "fill-warn" : "fill-foreground/75"}
          />
        </svg>
      </div>

      <StageCheckStrip items={chips} />
    </div>
  );
}

/* ============================================================================
 * STAGE 4: 24h Killzone Radial Clock + News Shield
 * ========================================================================== */
function Stage4KillzoneVisual({
  report,
  isVi,
  isLive,
}: {
  report: PlaybookTelemetryReport;
  isVi: boolean;
  isLive: boolean;
}) {
  const t = report.stage4Timing;
  const match = t.vnTimeFormatted.match(/(\d{1,2}):(\d{2})/);
  const vnHours = match ? Number(match[1]) + Number(match[2]) / 60 : 12;
  const handAngle = ((vnHours / 24) * 360 - 90) * (Math.PI / 180);
  const cx = 78;
  const cy = 88;
  const handX = cx + Math.cos(handAngle) * 44;
  const handY = cy + Math.sin(handAngle) * 44;

  const arcPath = (startH: number, endH: number, r: number) => {
    const a1 = ((startH / 24) * 360 - 90) * (Math.PI / 180);
    const a2 = ((endH / 24) * 360 - 90) * (Math.PI / 180);
    const x1 = cx + Math.cos(a1) * r;
    const y1 = cy + Math.sin(a1) * r;
    const x2 = cx + Math.cos(a2) * r;
    const y2 = cy + Math.sin(a2) * r;
    const span = ((endH - startH) % 24 + 24) % 24;
    const large = span > 12 ? 1 : 0;
    return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
  };

  const dstInfo = getNyDstInfo(t.timestamp);
  const dstAbbr = t.nyDstAbbr ?? dstInfo.abbr;

  const resolveArc = (id: "asia" | "london_kz" | "ny_am" | "ny_pm") => {
    const kz = t.killzones.find((k) => k.id === id);
    if (kz?.vnStartMin != null && kz?.vnEndMin != null) {
      return { startH: kz.vnStartMin / 60, endH: kz.vnEndMin / 60, active: kz.active };
    }
    const def = ICT_KILLZONES.find((k) => k.id === id);
    if (def) {
      const win = convertNyWindowToVn(def.startMin, def.endMin, t.timestamp);
      return { startH: win.startMinVn / 60, endH: win.endMinVn / 60, active: Boolean(kz?.active) };
    }
    return { startH: 0, endH: 3, active: Boolean(kz?.active) };
  };

  const asiaArc = resolveArc("asia");
  const londonArc = resolveArc("london_kz");
  const nyAmArc = resolveArc("ny_am");
  const nyPmArc = resolveArc("ny_pm");

  const chips: StageCheckChip[] = [
    {
      label: t.isInKillzone
        ? t.activeKillzoneLabel ?? "Killzone"
        : isVi
          ? "Ngoài Killzone"
          : "Outside KZ",
      tone: t.isInKillzone ? "pass" : "warn",
    },
    {
      label: t.hasHighImpactNewsSoon
        ? isVi
          ? `Tin đỏ T-${t.minutesToNews ?? 30}m`
          : `News T-${t.minutesToNews ?? 30}m`
        : isVi
          ? "Tin sạch ±30p"
          : "News clear ±30m",
      tone: t.hasHighImpactNewsSoon ? "fail" : "pass",
    },
    ...(t.isInSilverBullet ? [{ label: "Silver Bullet", tone: "pass" as CheckTone }] : []),
  ];

  return (
    <div className="flex flex-col gap-1.5 min-h-0">
      <div className="w-full aspect-[3/2] max-h-[clamp(118px,24dvh,248px)] max-lg:max-h-[220px] rounded-xl border border-border/60 bg-background/80 p-1.5 flex items-center justify-center overflow-hidden">
        <svg viewBox="0 0 264 176" preserveAspectRatio="xMidYMid meet" className="w-full h-full" role="img" aria-label="24-hour killzone clock">
          {/* Outer clock ring + subtle inner dial */}
          <circle cx={cx} cy={cy} r="56" fill="none" strokeWidth="6.5" className="stroke-muted/35" />
          <circle cx={cx} cy={cy} r="44" fill="none" strokeWidth="0.75" className="stroke-border/40" strokeDasharray="2 3" />

          {/* Asia (DST-aware VN) */}
          <path
            d={arcPath(asiaArc.startH, asiaArc.endH, 56)}
            fill="none"
            strokeWidth={asiaArc.active ? "7.5" : "6.5"}
            strokeLinecap="round"
            className={asiaArc.active ? "stroke-primary" : "stroke-primary/45"}
          />
          {/* London Open (DST-aware VN) */}
          <path
            d={arcPath(londonArc.startH, londonArc.endH, 56)}
            fill="none"
            strokeWidth={londonArc.active ? "7.5" : "6.5"}
            strokeLinecap="round"
            className={londonArc.active ? "stroke-bull" : "stroke-bull/65"}
          />
          {/* NY AM (DST-aware VN) */}
          <path
            d={arcPath(nyAmArc.startH, nyAmArc.endH, 56)}
            fill="none"
            strokeWidth={nyAmArc.active ? "7.5" : "6.5"}
            strokeLinecap="round"
            className={nyAmArc.active ? "stroke-warn" : "stroke-warn/75"}
          />
          {/* NY PM (DST-aware VN) */}
          <path
            d={arcPath(nyPmArc.startH, nyPmArc.endH, 56)}
            fill="none"
            strokeWidth={nyPmArc.active ? "7.5" : "6.5"}
            strokeLinecap="round"
            className={nyPmArc.active ? "stroke-bull" : "stroke-bull/50"}
          />

          {/* Cardinal 24h ticks */}
          <text x={cx} y="20" textAnchor="middle" className="fill-muted-foreground font-mono text-[8px]">00</text>
          <text x={cx + 68} y={cy + 3} textAnchor="middle" className="fill-muted-foreground font-mono text-[8px]">06</text>
          <text x={cx} y="160" textAnchor="middle" className="fill-muted-foreground font-mono text-[8px]">12</text>
          <text x={cx - 68} y={cy + 3} textAnchor="middle" className="fill-muted-foreground font-mono text-[8px]">18</text>

          {/* Live time hand */}
          <line x1={cx} y1={cy} x2={handX} y2={handY} strokeWidth="2" strokeLinecap="round" className="stroke-foreground" />
          {isLive ? (
            <circle cx={handX} cy={handY} r="5" className={cn("motion-safe:animate-ping", t.isInKillzone ? "fill-bull/35" : "fill-foreground/25")} />
          ) : null}
          <circle cx={handX} cy={handY} r="2.4" className={t.isInKillzone ? "fill-bull" : "fill-foreground"} />
          <circle cx={cx} cy={cy} r="3.5" className={t.isInKillzone ? "fill-bull" : "fill-foreground"} />

          {/* Right side Live Clocks + Session Gate + News Shield (x: 158..254) */}
          <g transform="translate(158, 18)">
            <text x="0" y="9" className="fill-muted-foreground font-sans text-[8px] font-medium uppercase tracking-wider">
              {isVi ? "GIỜ VN / NY" : "VN / NY TIME"}
            </text>
            <text x="96" y="9" textAnchor="end" className="fill-primary font-mono text-[7.5px] font-bold">
              {`${dstAbbr} +${dstInfo.offsetHoursFromVn}h`}
            </text>
            <text x="0" y="25" className="fill-foreground font-mono text-[13px] font-bold tabular-nums">
              {t.vnTimeFormatted}
            </text>
            <text x="50" y="24" className="fill-muted-foreground font-mono text-[9.5px] tabular-nums">
              NY {t.nyTimeFormatted}
            </text>

            {/* Killzone status card */}
            <rect
              x="0"
              y="36"
              width="96"
              height="40"
              rx="7"
              className={t.isInKillzone ? "fill-bull/12 stroke-bull/55" : "fill-muted/25 stroke-border/70"}
              strokeWidth="0.9"
            />
            <text x="48" y="52" textAnchor="middle" className="fill-muted-foreground font-mono text-[7.5px] uppercase">
              KILLZONE
            </text>
            <text
              x="48"
              y="66"
              textAnchor="middle"
              className={cn("font-mono text-[9.5px] font-bold", t.isInKillzone ? "fill-bull" : "fill-warn")}
            >
              {t.isInKillzone ? (t.activeKillzoneLabel ?? "ACTIVE") : isVi ? "NGOÀI GIỜ" : "OUTSIDE"}
            </text>

            {/* News Shield card */}
            <rect
              x="0"
              y="84"
              width="96"
              height="48"
              rx="7"
              className={
                t.hasHighImpactNewsSoon
                  ? "fill-bear/14 stroke-bear/65"
                  : "fill-bull/10 stroke-bull/45"
              }
              strokeWidth="0.9"
            />
            <text
              x="48"
              y="104"
              textAnchor="middle"
              className={cn("font-mono text-[9.5px] font-bold", t.hasHighImpactNewsSoon ? "fill-bear" : "fill-bull")}
            >
              {t.hasHighImpactNewsSoon ? (isVi ? "TIN MẠNH" : "NEWS RISK") : isVi ? "TIN SẠCH" : "NEWS CLEAR"}
            </text>
            <text x="48" y="120" textAnchor="middle" className="fill-muted-foreground font-mono text-[8.5px] tabular-nums">
              {t.minutesToNews != null ? `T-${t.minutesToNews}m` : "±30m OK"}
            </text>
          </g>
        </svg>
      </div>

      <StageCheckStrip items={chips} />
    </div>
  );
}

/* ============================================================================
 * STAGE 5: 6 Core Setups Pictogram Grid (2x3 SVG Price-Path Mini Cards)
 * ========================================================================== */
const SETUP_TIPS: Record<
  Exclude<PriceActionSetupType, "none">,
  { path: string; levelY: number; entryX: number; entryY: number; tip: [number, number]; from: [number, number] }
> = {
  trend_pullback: { path: "M4 20 L14 8 L20 14 L35 4", levelY: 14, entryX: 20, entryY: 14, tip: [35, 4], from: [20, 14] },
  breakout_retest: { path: "M4 18 L12 18 L18 7 L24 13 L35 4", levelY: 13, entryX: 24, entryY: 13, tip: [35, 4], from: [24, 13] },
  liquidity_sweep_reversal: { path: "M4 10 L13 17 L19 22 L24 12 L35 5", levelY: 17, entryX: 24, entryY: 12, tip: [35, 5], from: [24, 12] },
  range_fade: { path: "M4 6 L13 19 L22 7 L30 19 L36 11", levelY: 19, entryX: 30, entryY: 19, tip: [36, 11], from: [30, 19] },
  false_breakout: { path: "M4 13 L13 13 L19 4 L24 15 L35 20", levelY: 13, entryX: 24, entryY: 15, tip: [35, 20], from: [24, 15] },
  smc_a_sequence: { path: "M4 12 L11 20 L17 7 L23 14 L35 4", levelY: 14, entryX: 23, entryY: 14, tip: [35, 4], from: [23, 14] },
};

const SETUP_SHORT: Record<Exclude<PriceActionSetupType, "none">, { vi: string; en: string }> = {
  trend_pullback: { vi: "Pullback", en: "Pullback" },
  breakout_retest: { vi: "Retest", en: "Retest" },
  liquidity_sweep_reversal: { vi: "Sweep", en: "Sweep" },
  range_fade: { vi: "Range", en: "Range" },
  false_breakout: { vi: "Fakey", en: "False Brk" },
  smc_a_sequence: { vi: "SMC-A", en: "SMC-A" },
};

function Stage5SetupsVisual({
  report,
  isVi,
  isLive,
}: {
  report: PlaybookTelemetryReport;
  isVi: boolean;
  isLive: boolean;
}) {
  const s5 = report.stage5Setups;
  const matchedSetup = s5.setups.find((r) => r.matched);

  const chips: StageCheckChip[] = [
    {
      label: matchedSetup
        ? `${isVi ? "Khớp" : "Match"}: ${isVi ? SETUP_SHORT[matchedSetup.setup].vi : SETUP_SHORT[matchedSetup.setup].en}`
        : isVi
          ? "Chưa khớp setup"
          : "No setup matched",
      tone: matchedSetup ? "pass" : "warn",
    },
    {
      label: s5.isChased
        ? isVi
          ? `Đuổi giá ${s5.chasedProgressPct.toFixed(0)}% (>65%)`
          : `Chased ${s5.chasedProgressPct.toFixed(0)}%`
        : isVi
          ? `Tiến độ ${s5.chasedProgressPct.toFixed(0)}% (<65%)`
          : `Run ${s5.chasedProgressPct.toFixed(0)}% (<65%)`,
      tone: s5.isChased ? "fail" : "pass",
    },
  ];

  return (
    <div className="flex flex-col gap-1.5 min-h-0">
      <div className="grid grid-cols-2 @[310px]/inspector:grid-cols-3 auto-rows-fr gap-1.5">
        {s5.setups.map((row) => {
          const cfg = SETUP_TIPS[row.setup];
          const label = isVi ? SETUP_SHORT[row.setup].vi : SETUP_SHORT[row.setup].en;
          const head = arrowHeadPath(cfg.tip[0], cfg.tip[1], cfg.from[0], cfg.from[1], 3.4);
          return (
            <div
              key={row.setup}
              title={`${isVi ? row.nameVi : row.nameEn} — ${isVi ? row.reasonVi : row.reasonEn}`}
              className={cn(
                "h-[clamp(76px,11dvh,104px)] rounded-xl border p-2 flex flex-col gap-1 transition-colors",
                row.matched
                  ? "border-bull/65 bg-bull/12"
                  : "border-border/55 bg-background/70 opacity-80",
              )}
            >
              <div className="shrink-0 flex items-center justify-between gap-1">
                <span className="font-mono text-[10px] font-semibold text-foreground">
                  {label}
                </span>
                <span
                  className={cn(
                    "font-mono text-[9px] font-bold px-1.5 py-0.5 rounded",
                    row.matched
                      ? "bg-bull/20 text-bull"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {row.grade} {row.score}
                </span>
              </div>
              <div className="flex-1 min-h-0 flex items-center justify-center">
                <svg viewBox="0 0 40 24" preserveAspectRatio="xMidYMid meet" className="w-full h-full max-w-[84px] max-h-[46px]" aria-hidden="true">
                  <line x1="2" y1={cfg.levelY} x2="38" y2={cfg.levelY} className="stroke-border/60" strokeWidth="0.6" strokeDasharray="1.8 1.8" />
                  <path
                    d={cfg.path}
                    fill="none"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={row.matched ? "stroke-bull" : "stroke-muted-foreground/75"}
                  />
                  <path
                    d={head}
                    fill="none"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={row.matched ? "stroke-bull" : "stroke-muted-foreground/75"}
                  />
                  {row.matched && isLive ? (
                    <circle
                      cx={cfg.entryX}
                      cy={cfg.entryY}
                      r="3.4"
                      className="fill-bull/30 motion-safe:animate-ping"
                      style={{ transformBox: "fill-box", transformOrigin: "center" }}
                    />
                  ) : null}
                  <circle
                    cx={cfg.entryX}
                    cy={cfg.entryY}
                    r="1.7"
                    className={row.matched ? "fill-bull stroke-background" : "fill-muted-foreground/80"}
                    strokeWidth={row.matched ? 0.6 : 0}
                  />
                </svg>
              </div>
            </div>
          );
        })}
      </div>

      <StageCheckStrip items={chips} />
    </div>
  );
}

/* ============================================================================
 * STAGE 6: 9-Point A+ Composable Gauge UI Dial + Nested SOP 10.2 Linear Gauge
 * ========================================================================== */
function Stage6ScorecardVisual({ report, isVi }: { report: PlaybookTelemetryReport; isVi: boolean }) {
  const sc = report.stage6Scorecard.scorecard;
  const maxScore = Math.max(1, sc.maxPossibleScore || 9);
  const sopPassed = report.stage6Scorecard.sopPassedCount;
  const sopTotal = Math.max(1, report.stage6Scorecard.sopChecklist.length || 9);

  const gradeColor =
    sc.grade === "A" ? "var(--bull)" : sc.grade === "B" ? "var(--warn)" : "var(--bear)";
  const gradeTag =
    sc.grade === "A"
      ? isVi
        ? "HẠNG A · ĐƯỢC VÀO"
        : "GRADE A · EXECUTE"
      : sc.grade === "B"
        ? isVi
          ? "HẠNG B · BỎ QUA"
          : "GRADE B · STAND ASIDE"
        : isVi
          ? "HẠNG C · ĐÓNG CHART"
          : "GRADE C · CLOSE CHART";

  const chips: StageCheckChip[] = [
    {
      label:
        sc.totalScore >= 7
          ? isVi
            ? `Đủ điểm (${sc.totalScore}/${maxScore} ≥ 7)`
            : `Qualified (${sc.totalScore}/${maxScore} ≥ 7)`
          : isVi
            ? `Chưa đủ (${sc.totalScore}/${maxScore} < 7)`
            : `Below gate (${sc.totalScore}/${maxScore} < 7)`,
      tone: sc.totalScore >= 7 ? "pass" : sc.totalScore >= 5 ? "warn" : "fail",
    },
    {
      label: `SOP ${sopPassed}/${sopTotal}`,
      tone: sopPassed >= 7 ? "pass" : "warn",
    },
  ];

  return (
    <div className="flex flex-col gap-1.5 min-h-0">
      <div className="w-full h-[clamp(132px,24dvh,224px)] max-lg:h-[200px] rounded-xl border border-border/60 bg-background/80 p-2 flex items-center justify-center overflow-hidden">
        <Gauge
          value={sc.totalScore}
          min={0}
          max={maxScore}
          startAngle={48}
          endAngle={312}
          radius={156}
          padding={34}
          fit="content"
          transition={{ type: "spring", visualDuration: 0.45, bounce: 0.15 }}
          className="h-full w-auto max-w-[236px] max-h-full"
          role="img"
          aria-label="9-point A+ radial scorecard"
        >
          {/* Grade C (0-5), B (5-7), A (7-9) zone bands */}
          <GaugeZones
            zones={[
              { to: 5, color: "var(--bear)" },
              { to: 7, color: "var(--warn)" },
              { to: maxScore, color: "var(--bull)" },
            ]}
            width={14}
            opacity={0.22}
            gap={2}
            cap="round"
          />

          {/* 9 discrete criterion ticks lit up to current score */}
          <GaugeTickFill
            count={maxScore}
            offset={-18}
            length={9}
            litLength={14}
            width={3}
            color={gradeColor}
            dimColor="color-mix(in oklab, var(--muted-foreground) 22%, transparent)"
          />

          {/* Active spring-animated progress arc */}
          <GaugeArc width={14} color={gradeColor} cap="round" />

          {/* Clean 7/9 execution threshold notch on outer rim */}
          <GaugeMarks
            values={[Math.min(7, maxScore)]}
            length={20}
            width={2.5}
            offset={3}
            color="var(--foreground)"
            opacity={0.9}
          />

          {/* Leading indicator dot */}
          <GaugeDot radius={6.5} color={gradeColor} halo={4} haloColor="var(--background)" />

          {/* Center score & verdict (sits cleanly inside r=156 with wide margins) */}
          <GaugeValue
            y={-24}
            fontSize={70}
            font="mono"
            weight="bold"
            color="var(--foreground)"
            format={(v) => `${Math.round(v)}/${maxScore}`}
          />
          <GaugeText
            y={24}
            fontSize={18}
            font="mono"
            weight="semibold"
            color={gradeColor}
          >
            {gradeTag}
          </GaugeText>

          {/* Nested SOP 10.2 horizontal progress bar inside the bottom opening */}
          <LinearGaugeInset
            value={sopPassed}
            min={0}
            max={sopTotal}
            orientation="horizontal"
            length={156}
            x={0}
            y={104}
            transition={{ type: "spring", visualDuration: 0.45, bounce: 0.12 }}
          >
            <GaugeText y={-18} fontSize={15} font="mono" weight="medium" color="var(--muted-foreground)">
              SOP {sopPassed}/{sopTotal}
            </GaugeText>
            <GaugeTrack width={8} color="var(--muted-foreground)" opacity={0.22} cap="round" />
            <GaugeArc
              width={8}
              color={sopPassed >= 7 ? "var(--bull)" : "var(--warn)"}
              cap="round"
            />
            <GaugeMarks
              values={[Math.min(7, sopTotal)]}
              length={12}
              width={2}
              color="var(--foreground)"
              opacity={0.75}
            />
          </LinearGaugeInset>
        </Gauge>
      </div>

      <StageCheckStrip items={chips} />
    </div>
  );
}

/* ============================================================================
 * STAGE 7: Trade Geometry R:R Ladder SVG (synced to active trackedSignal when present)
 * ========================================================================== */
function Stage7SizingVisual({
  report,
  isVi,
  isLive,
}: {
  report: PlaybookTelemetryReport;
  isVi: boolean;
  isLive: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const s7 = report.stage7Sizing;
  const tracked = report.trackedSignal;
  const useTracked = Boolean(tracked && tracked.entryPrice > 0 && tracked.stopLoss > 0);

  const direction = useTracked ? tracked!.stance : s7.direction;
  const entryPrice = useTracked ? tracked!.entryPrice : s7.entryPrice;
  const stopLoss = useTracked
    ? tracked!.status === "TP1_HIT"
      ? tracked!.activeStopLoss
      : tracked!.stopLoss
    : s7.stopLoss;
  const takeProfit1 = useTracked ? tracked!.takeProfit1 : s7.takeProfit1;
  const takeProfit2 = useTracked ? tracked!.takeProfit2 : s7.takeProfit2;
  const rrRatio = useTracked
    ? tracked!.status === "TP1_HIT"
      ? tracked!.rrTp2
      : tracked!.rrTp1
    : s7.rrRatio;
  const lotSize = useTracked ? tracked!.lotSize : s7.recommendedLotSize;
  const riskPercent = useTracked ? tracked!.riskPercent : s7.riskPercent;
  const riskUsd = useTracked ? (report.accountBalance * riskPercent) / 100 : s7.riskUsd;
  const stopDistance = Math.abs(entryPrice - stopLoss);

  const dec = report.decimals;
  const isBuy = direction === "buy";
  const rrOk = stopDistance > 0 && rrRatio >= 1.95;

  // Proper SELL vs BUY ladder geometry: BUY has Reward on top; SELL has Risk on top and Reward below
  const rewardY = isBuy ? 22 : 74;
  const rewardH = 84;
  const riskY = isBuy ? 106 : 22;
  const riskH = 52;
  const entryY = isBuy ? 106 : 74;
  const tp1Y = isBuy ? 64 : 116;
  const tp2Y = isBuy ? 24 : 156;
  const slY = isBuy ? 156 : 24;

  // Map live currentPrice onto ladder Y between SL and TP2
  let nowY: number | null = null;
  if (Number.isFinite(report.currentPrice) && entryPrice > 0 && takeProfit2 > 0 && stopLoss > 0) {
    const p = report.currentPrice;
    const isInProfit = isBuy ? p >= entryPrice : p <= entryPrice;
    if (isInProfit && Math.abs(takeProfit2 - entryPrice) > 1e-9) {
      const t = clamp(Math.abs(p - entryPrice) / Math.abs(takeProfit2 - entryPrice), 0, 1);
      nowY = entryY + t * (tp2Y - entryY);
    } else if (!isInProfit && Math.abs(stopLoss - entryPrice) > 1e-9) {
      const t = clamp(Math.abs(p - entryPrice) / Math.abs(stopLoss - entryPrice), 0, 1);
      nowY = entryY + t * (slY - entryY);
    }
  }

  const tp2R =
    stopDistance > 0 && takeProfit2 > 0
      ? Math.abs(takeProfit2 - entryPrice) / stopDistance
      : rrRatio;

  const chips: StageCheckChip[] = [
    ...(useTracked
      ? [
          {
            label: `${direction.toUpperCase()} · ${isVi ? tracked!.statusLabelVi : tracked!.statusLabelEn}`,
            tone: (tracked!.status === "SL_HIT" ? "fail" : "pass") as CheckTone,
          },
        ]
      : []),
    {
      label: rrOk ? `R:R ${rrRatio.toFixed(1)} ≥ 2.0` : `R:R ${rrRatio.toFixed(1)} < 2.0`,
      tone: rrOk ? "pass" : "warn",
    },
    {
      label: `${lotSize.toFixed(2)} lot · ${riskPercent}% ($${riskUsd.toFixed(0)})`,
      tone: stopDistance > 0 || useTracked ? "pass" : "fail",
    },
  ];

  return (
    <div className="flex flex-col gap-1.5 min-h-0">
      <div className="w-full aspect-[3/2] max-h-[clamp(118px,24dvh,248px)] max-lg:max-h-[220px] rounded-xl border border-border/60 bg-background/80 p-1.5 flex items-center justify-center overflow-hidden">
        <svg viewBox="0 0 264 176" preserveAspectRatio="xMidYMid meet" className="w-full h-full" role="img" aria-label="Risk reward ladder">
          <defs>
            <linearGradient id={`${uid}-rew`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--bull)" stopOpacity="0.24" />
              <stop offset="100%" stopColor="var(--bull)" stopOpacity="0.08" />
            </linearGradient>
            <linearGradient id={`${uid}-rsk`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--bear)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--bear)" stopOpacity="0.08" />
            </linearGradient>
          </defs>

          {/* Direction pill top-left */}
          <rect
            x="16"
            y="4"
            width="42"
            height="13"
            rx="3"
            className={isBuy ? "fill-bull/18 stroke-bull/50" : "fill-bear/18 stroke-bear/50"}
            strokeWidth="0.75"
          />
          <text
            x="37"
            y="13"
            textAnchor="middle"
            className={cn("font-mono text-[7.5px] font-bold uppercase", isBuy ? "fill-bull" : "fill-bear")}
          >
            {direction}
          </text>
          {useTracked ? (
            <text x="64" y="13" className="fill-muted-foreground font-mono text-[7.5px] tabular-nums">
              {tracked!.floatingRr >= 0 ? "+" : ""}
              {tracked!.floatingRr.toFixed(2)}R
            </text>
          ) : null}

          {/* Reward block */}
          <rect
            x="16"
            y={rewardY}
            width="108"
            height={rewardH}
            rx="5"
            fill={`url(#${uid}-rew)`}
            className="stroke-bull/70"
            strokeWidth="1"
          />
          {/* Risk block */}
          <rect
            x="16"
            y={riskY}
            width="108"
            height={riskH}
            rx="5"
            fill={`url(#${uid}-rsk)`}
            className="stroke-bear/70"
            strokeWidth="1"
          />

          {/* TP1 dashed midpoint */}
          <line x1="18" y1={tp1Y} x2="122" y2={tp1Y} className="stroke-bull/55" strokeWidth="1" strokeDasharray="2.5 2" />
          {/* Entry rail */}
          <line x1="12" y1={entryY} x2="128" y2={entryY} className="stroke-primary" strokeWidth="2" />
          <circle cx="124" cy={entryY} r="2.6" className="fill-primary stroke-background" strokeWidth="1" />

          {/* Direction arrow inside reward block */}
          <path
            d={isBuy ? `M 30 ${entryY - 12} L 30 ${tp2Y + 6}` : `M 30 ${entryY + 12} L 30 ${tp2Y - 6}`}
            fill="none"
            strokeWidth="1.6"
            strokeLinecap="round"
            className="stroke-bull"
          />
          <path
            d={
              isBuy
                ? arrowHeadPath(30, tp2Y + 6, 30, entryY - 12, 5)
                : arrowHeadPath(30, tp2Y - 6, 30, entryY + 12, 5)
            }
            fill="none"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="stroke-bull"
          />

          {/* Live current price tick on ladder */}
          {nowY != null ? (
            <g>
              <line x1="14" y1={nowY} x2="126" y2={nowY} className="stroke-foreground/85" strokeWidth="1" strokeDasharray="2 1.5" />
              {isLive ? <circle cx="124" cy={nowY} r="4.5" className="fill-foreground/25 motion-safe:animate-ping" /> : null}
              <circle cx="124" cy={nowY} r="2.2" className="fill-foreground stroke-background" strokeWidth="0.9" />
            </g>
          ) : null}

          {/* Center R:R badges */}
          <text
            x="76"
            y={isBuy ? tp1Y - 14 : tp1Y + 24}
            textAnchor="middle"
            className="fill-bull font-mono text-[12.5px] font-bold tabular-nums"
          >
            +{tp2R.toFixed(1)}R
          </text>
          <text
            x="76"
            y={isBuy ? entryY + 30 : entryY - 22}
            textAnchor="middle"
            className="fill-bear font-mono text-[11px] font-bold tabular-nums"
          >
            -1.0R
          </text>

          {/* Right side price labels ordered top-to-bottom naturally */}
          {isBuy ? (
            <>
              <text x="136" y={tp2Y + 3} className="fill-bull font-mono text-[9.5px] font-semibold tabular-nums">
                TP2 {formatPlaybookPrice(takeProfit2, dec)}
              </text>
              <text x="136" y={tp1Y + 3} className="fill-bull/85 font-mono text-[9px] tabular-nums">
                TP1 {formatPlaybookPrice(takeProfit1, dec)}
              </text>
              <text x="136" y={entryY + 3} className="fill-primary font-mono text-[9.5px] font-bold tabular-nums">
                E {formatPlaybookPrice(entryPrice, dec)}
              </text>
              <text x="136" y={slY + 3} className="fill-bear font-mono text-[9.5px] font-semibold tabular-nums">
                SL {formatPlaybookPrice(stopLoss, dec)}
              </text>
            </>
          ) : (
            <>
              <text x="136" y={slY + 3} className="fill-bear font-mono text-[9.5px] font-semibold tabular-nums">
                SL {formatPlaybookPrice(stopLoss, dec)}
              </text>
              <text x="136" y={entryY + 3} className="fill-primary font-mono text-[9.5px] font-bold tabular-nums">
                E {formatPlaybookPrice(entryPrice, dec)}
              </text>
              <text x="136" y={tp1Y + 3} className="fill-bull/85 font-mono text-[9px] tabular-nums">
                TP1 {formatPlaybookPrice(takeProfit1, dec)}
              </text>
              <text x="136" y={tp2Y + 3} className="fill-bull font-mono text-[9.5px] font-semibold tabular-nums">
                TP2 {formatPlaybookPrice(takeProfit2, dec)}
              </text>
            </>
          )}
        </svg>
      </div>

      <StageCheckStrip items={chips} />
    </div>
  );
}

/* ============================================================================
 * STAGE 8: MAE vs MFE Butterfly Bar + Outcome Mix
 * ========================================================================== */
function Stage8AuditVisual({ report, isVi }: { report: PlaybookTelemetryReport; isVi: boolean }) {
  const a = report.stage8Audit;
  const ob = a.outcomeBreakdown;
  const maePct = clamp(a.maeToStopRatio * 100, 4, 100);
  const mfePct = clamp(a.mfeToTpRatio * 100, 4, 100);
  const sampleOk = a.totalTrades >= 20;

  const chips: StageCheckChip[] = [
    {
      label: sampleOk
        ? isVi
          ? `Mẫu ${a.totalTrades} lệnh (≥20)`
          : `Sample ${a.totalTrades} (≥20)`
        : isVi
          ? `Mẫu ${a.totalTrades}/20 lệnh`
          : `Sample ${a.totalTrades}/20`,
      tone: sampleOk ? "pass" : "warn",
    },
    {
      label: `PF ${a.profitFactor.toFixed(2)} · DD ${a.maxDrawdownPct.toFixed(1)}%`,
      tone: a.profitFactor >= 1.3 ? "pass" : "warn",
    },
  ];

  return (
    <div className="flex flex-col gap-1.5 min-h-0">
      <div className="w-full aspect-[3/2] max-h-[clamp(118px,24dvh,248px)] max-lg:max-h-[220px] rounded-xl border border-border/60 bg-background/80 p-1.5 flex items-center justify-center overflow-hidden">
        <svg viewBox="0 0 264 176" preserveAspectRatio="xMidYMid meet" className="w-full h-full" role="img" aria-label="MAE MFE and outcome breakdown">
          {/* Top KPI cards */}
          <rect x="12" y="12" width="114" height="44" rx="6" className="fill-muted/20 stroke-border/55" strokeWidth="0.8" />
          <text x="20" y="26" className="fill-muted-foreground font-mono text-[8px]">WINRATE ({a.totalTrades})</text>
          <text x="20" y="47" className="fill-bull font-mono text-[17px] font-bold tabular-nums">
            {a.winRatePct.toFixed(0)}%
          </text>

          <rect x="138" y="12" width="114" height="44" rx="6" className="fill-muted/20 stroke-border/55" strokeWidth="0.8" />
          <text x="146" y="26" className="fill-muted-foreground font-mono text-[8px]">EXPECTANCY</text>
          <text
            x="146"
            y="47"
            className={cn("font-mono text-[17px] font-bold tabular-nums", a.expectancyR >= 0 ? "fill-bull" : "fill-bear")}
          >
            {a.expectancyR >= 0 ? "+" : ""}
            {a.expectancyR.toFixed(2)}R
          </text>

          {/* Butterfly MAE vs MFE */}
          <text x="12" y="78" className="fill-bear font-mono text-[8.5px] font-medium tabular-nums">
            MAE {(a.maeToStopRatio * 100).toFixed(0)}% SL
          </text>
          <text x="252" y="78" textAnchor="end" className="fill-bull font-mono text-[8.5px] font-medium tabular-nums">
            MFE {(a.mfeToTpRatio * 100).toFixed(0)}% TP
          </text>

          <rect x="12" y="84" width="116" height="11" rx="3" className="fill-muted/40" />
          <rect x={128 - (maePct / 100) * 116} y="84" width={(maePct / 100) * 116} height="11" rx="3" className="fill-bear/80" />

          <rect x="136" y="84" width="116" height="11" rx="3" className="fill-muted/40" />
          <rect x="136" y="84" width={(mfePct / 100) * 116} height="11" rx="3" className="fill-bull/80" />
          <line x1="132" y1="81" x2="132" y2="98" className="stroke-border" strokeWidth="1" />

          {/* Outcome stacked bar TP2 / BE / SL */}
          <text x="12" y="122" className="fill-muted-foreground font-sans text-[8.5px] font-medium uppercase tracking-wider">
            {isVi ? "PHÂN BỔ KẾT QUẢ" : "OUTCOME MIX"}
          </text>
          <rect x="12" y="128" width="240" height="11" rx="5.5" className="fill-muted/40" />
          <rect x="12" y="128" width={(clamp(ob.tp2HitRatePct, 0, 100) / 100) * 240} height="11" rx="5.5" className="fill-bull" />
          <rect
            x={12 + (clamp(ob.tp2HitRatePct, 0, 100) / 100) * 240}
            y="128"
            width={(clamp(ob.beHitRatePct, 0, 100) / 100) * 240}
            height="11"
            className="fill-warn"
          />
          <rect
            x={12 + (clamp(ob.tp2HitRatePct + ob.beHitRatePct, 0, 100) / 100) * 240}
            y="128"
            width={(clamp(ob.slHitRatePct, 0, 100) / 100) * 240}
            height="11"
            rx="5.5"
            className="fill-bear"
          />
          <text x="12" y="156" className="fill-bull font-mono text-[8.5px] tabular-nums">TP2 {ob.tp2HitRatePct.toFixed(0)}%</text>
          <text x="132" y="156" textAnchor="middle" className="fill-warn font-mono text-[8.5px] tabular-nums">BE {ob.beHitRatePct.toFixed(0)}%</text>
          <text x="252" y="156" textAnchor="end" className="fill-bear font-mono text-[8.5px] tabular-nums">SL {ob.slHitRatePct.toFixed(0)}%</text>
        </svg>
      </div>

      <StageCheckStrip items={chips} />
    </div>
  );
}

/** Compact visual micro-list for the second Inspector section so the right panel has balanced visual density and zero truncation. */
export function PlaybookStageQuickStrip({
  report,
  stageNumber,
  isVi,
}: {
  report: PlaybookTelemetryReport;
  stageNumber: number;
  isVi: boolean;
}) {
  const dec = report.decimals;

  if (stageNumber === 1) {
    return (
      <div className="flex-1 flex flex-col justify-evenly divide-y divide-border/35">
        {report.stage1Structure.structureChecklist.map((item, idx) => (
          <div
            key={item.id}
            className="flex-1 min-h-[26px] max-h-[42px] flex items-center justify-between gap-2.5 py-1 text-xs leading-snug min-w-0"
          >
            <span className="min-w-0 text-muted-foreground">
              <span className="font-mono text-[11px] text-foreground/60 me-1.5">0{idx + 1}</span>
              {isVi ? item.questionVi : item.questionEn}
            </span>
            <span
              className={cn(
                "size-1.5 rounded-full shrink-0",
                item.passed ? "bg-bull" : "bg-warn/75",
              )}
              aria-label={item.passed ? "Yes" : "No"}
            />
          </div>
        ))}
      </div>
    );
  }

  if (stageNumber === 2) {
    const zones = report.stage2Poi.activeZones.slice(0, 4);
    if (!zones.length) {
      return (
        <div className="my-auto py-2 text-xs text-muted-foreground text-center">
          {isVi ? "Chưa có POI gần giá" : "No active POI zones"}
        </div>
      );
    }
    return (
      <div className="flex-1 flex flex-col justify-evenly divide-y divide-border/35">
        {zones.map((z) => (
          <div
            key={z.id}
            className="flex-1 min-h-[26px] max-h-[46px] flex items-center justify-between gap-2 py-1 text-xs leading-snug min-w-0"
          >
            <span className={cn("font-semibold min-w-0", z.direction === "bull" ? "text-bull" : z.direction === "bear" ? "text-bear" : "text-foreground")}>
              {POI_SHORT_KIND[z.kind] ?? z.kind}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-mono text-xs text-foreground tabular-nums">{formatPlaybookPrice(z.midpoint, dec)}</span>
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded text-[11px] font-medium leading-none",
                  z.freshnessScore >= 2 ? "bg-bull/15 text-bull" : "bg-muted text-muted-foreground",
                )}
              >
                {z.freshnessScore >= 2 ? (isVi ? "Tươi" : "Fresh") : isVi ? "Đã test" : "Tested"}
              </span>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (stageNumber === 3) {
    const c = report.stage3Candle;
    const rows = [
      { k: "O / C", v: `${formatPlaybookPrice(c.open, dec)} → ${formatPlaybookPrice(c.close, dec)}` },
      { k: "H / L", v: `${formatPlaybookPrice(c.high, dec)} / ${formatPlaybookPrice(c.low, dec)}` },
      { k: "ATR14", v: formatPlaybookPrice(c.atr14, dec) },
    ];
    return (
      <div className="flex-1 flex flex-col justify-evenly divide-y divide-border/35">
        {rows.map((r) => (
          <div
            key={r.k}
            className="flex-1 min-h-[26px] max-h-[46px] flex items-center justify-between gap-2 py-1 text-xs leading-snug min-w-0"
          >
            <span className="text-muted-foreground font-medium shrink-0">{r.k}</span>
            <span className="font-mono text-xs text-foreground font-semibold tabular-nums text-right">{r.v}</span>
          </div>
        ))}
      </div>
    );
  }

  if (stageNumber === 4) {
    const kzs = report.stage4Timing.killzones.filter((k) => k.id !== "ny_lunch").slice(0, 4);
    const dstInfo = getNyDstInfo(report.stage4Timing.timestamp);
    const dstAbbr = report.stage4Timing.nyDstAbbr ?? dstInfo.abbr;
    return (
      <div className="flex-1 flex flex-col justify-evenly divide-y divide-border/35">
        <div className="shrink-0 flex items-center justify-between gap-2 pb-1 text-[11px] font-mono text-muted-foreground">
          <span>{isVi ? "Khung giờ VN (theo DST Mỹ)" : "VN Windows (NY DST-synced)"}</span>
          <span className="font-semibold text-primary">
            {dstAbbr} · {dstInfo.isDst ? (isVi ? "Mùa hè +11h" : "Summer +11h") : (isVi ? "Mùa đông +12h" : "Winter +12h")}
          </span>
        </div>
        {kzs.map((kz) => (
          <div
            key={kz.id}
            className="flex-1 min-h-[26px] max-h-[44px] flex items-center justify-between gap-2 py-1 text-xs leading-snug min-w-0"
          >
            <span className={cn("inline-flex items-center gap-1.5 min-w-0", kz.active ? "text-bull font-semibold" : "text-muted-foreground")}>
              <span
                className={cn(
                  "size-1.5 rounded-full shrink-0",
                  kz.active ? "bg-bull motion-safe:animate-pulse" : "bg-border",
                )}
                aria-hidden="true"
              />
              {kz.label}
            </span>
            <span className="font-mono text-xs text-foreground/85 tabular-nums shrink-0">{kz.vnHours}</span>
          </div>
        ))}
      </div>
    );
  }

  if (stageNumber === 5) {
    return (
      <div className="flex-1 flex flex-col justify-evenly divide-y divide-border/35">
        {report.stage5Setups.executionModels.map((m) => (
          <div
            key={m.model}
            className={cn(
              "flex-1 min-h-[26px] max-h-[46px] flex items-center justify-between gap-2 py-1 text-xs leading-snug min-w-0",
              m.recommended && "text-primary",
            )}
          >
            <span className={cn("font-medium min-w-0 leading-snug", m.recommended ? "text-primary" : "text-foreground")}>
              {isVi ? m.nameVi : m.nameEn}
            </span>
            <span className="font-mono text-xs text-bull font-semibold tabular-nums shrink-0">1:{m.rrRatio.toFixed(1)}</span>
          </div>
        ))}
      </div>
    );
  }

  if (stageNumber === 6) {
    return (
      <div className="flex-1 flex flex-col justify-evenly divide-y divide-border/35">
        {report.stage6Scorecard.scorecard.items.map((item) => {
          const full = item.score >= item.maxScore;
          const partial = item.score > 0 && !full;
          return (
            <div
              key={item.id}
              className="flex-1 min-h-[22px] max-h-[34px] flex items-center justify-between gap-2 py-0.5 text-xs leading-snug min-w-0"
            >
              <span className="inline-flex items-center gap-1.5 min-w-0 text-muted-foreground">
                <span
                  className={cn(
                    "size-1.5 rounded-full shrink-0",
                    full ? "bg-bull" : partial ? "bg-warn" : "bg-muted-foreground/35",
                  )}
                  aria-hidden="true"
                />
                <span>{(isVi ? item.nameVi : item.name).replace(/^\d+\.\s*/, "")}</span>
              </span>
              <span
                className={cn(
                  "font-mono text-xs font-bold shrink-0 tabular-nums",
                  full ? "text-bull" : partial ? "text-warn" : "text-muted-foreground",
                )}
              >
                {item.score}/{item.maxScore}
              </span>
            </div>
          );
        })}
      </div>
    );
  }

  if (stageNumber === 7) {
    return (
      <div className="flex-1 flex flex-col justify-evenly divide-y divide-border/35">
        {report.stage7Sizing.stopPlacementOptions.slice(0, 4).map((opt) => (
          <div
            key={opt.id}
            className="flex-1 min-h-[26px] max-h-[46px] flex items-center justify-between gap-2 py-1 text-xs leading-snug min-w-0"
          >
            <span className="text-muted-foreground min-w-0">{isVi ? opt.nameVi : opt.nameEn}</span>
            <div className="flex items-center gap-2 shrink-0 font-mono text-xs">
              <span className="text-foreground font-semibold tabular-nums">{opt.lotSize.toFixed(2)}L</span>
              <span className="text-bull tabular-nums">1:{opt.rrToTp1.toFixed(1)}</span>
            </div>
          </div>
        ))}
      </div>
    );
  }

  const gd = report.stage8Audit.gradeDistribution;
  return (
    <div className="my-auto grid grid-cols-3 divide-x divide-border/40 border-y border-border/40 py-[clamp(8px,1.2dvh,14px)] text-xs">
      <div className="px-2 text-center">
        <div className="text-[11px] text-muted-foreground">A</div>
        <div className="font-mono font-bold text-bull tabular-nums">{gd.gradeA}</div>
      </div>
      <div className="px-2 text-center">
        <div className="text-[11px] text-muted-foreground">B</div>
        <div className="font-mono font-bold text-warn tabular-nums">{gd.gradeB}</div>
      </div>
      <div className="px-2 text-center">
        <div className="text-[11px] text-muted-foreground">Skip</div>
        <div className="font-mono font-bold text-muted-foreground tabular-nums">{gd.skippedTrades}</div>
      </div>
    </div>
  );
}

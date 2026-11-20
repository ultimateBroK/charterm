"use client";

import type { PlaybookTelemetryReport } from "@/lib/playbook";
import type { PriceActionSetupType } from "@/lib/signals/price-action-engine";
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
      <svg viewBox="0 0 32 32" className="size-8 -rotate-90" aria-hidden="true">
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
      <span className="font-mono text-[10px] text-muted-foreground tabular-nums hidden sm:inline">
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
      <span className="font-mono text-[10px] text-muted-foreground tabular-nums hidden sm:inline">
        {formatPlaybookPrice(high, decimals)}
      </span>
      <span
        className={cn(
          "font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded border tabular-nums shrink-0",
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

/** Master switcher rendering the bespoke live SVG schematic for each of the 8 Playbook stages. */
export function PlaybookStageVisual({
  report,
  stageNumber,
  isVi,
}: {
  report: PlaybookTelemetryReport;
  stageNumber: number;
  isVi: boolean;
}) {
  switch (stageNumber) {
    case 1:
      return <Stage1StructureVisual report={report} isVi={isVi} />;
    case 2:
      return <Stage2PoiVisual report={report} isVi={isVi} />;
    case 3:
      return <Stage3CandleVisual report={report} isVi={isVi} />;
    case 4:
      return <Stage4KillzoneVisual report={report} isVi={isVi} />;
    case 5:
      return <Stage5SetupsVisual report={report} isVi={isVi} />;
    case 6:
      return <Stage6ScorecardVisual report={report} isVi={isVi} />;
    case 7:
      return <Stage7SizingVisual report={report} isVi={isVi} />;
    case 8:
      return <Stage8AuditVisual report={report} isVi={isVi} />;
    default:
      return <Stage1StructureVisual report={report} isVi={isVi} />;
  }
}

/* ============================================================================
 * STAGE 1: Vertical Dealing Range + OTE Band + 5-Dot Structure Checklist
 * ========================================================================== */
function Stage1StructureVisual({ report, isVi }: { report: PlaybookTelemetryReport; isVi: boolean }) {
  const s = report.stage1Structure;
  const dec = report.decimals;
  const priceY = 148 - (clamp(s.positionInRangePct, 0, 100) / 100) * 124;
  const oteTopPct = Math.max(
    pctOfRange(s.ote618, s.dealingRangeLow, s.dealingRangeHigh),
    pctOfRange(s.ote79, s.dealingRangeLow, s.dealingRangeHigh),
  );
  const oteBotPct = Math.min(
    pctOfRange(s.ote618, s.dealingRangeLow, s.dealingRangeHigh),
    pctOfRange(s.ote79, s.dealingRangeLow, s.dealingRangeHigh),
  );
  const oteY = 148 - (oteTopPct / 100) * 124;
  const oteH = Math.max(10, ((oteTopPct - oteBotPct) / 100) * 124);

  const biasTone =
    s.htfBias === "bullish" ? "text-bull" : s.htfBias === "bearish" ? "text-bear" : "text-muted-foreground";
  const biasStroke =
    s.htfBias === "bullish" ? "stroke-bull" : s.htfBias === "bearish" ? "stroke-bear" : "stroke-muted-foreground";

  return (
    <div className="flex flex-col gap-2 min-h-0">
      <div className="rounded-xl border border-border/60 bg-background/80 p-2">
        <svg viewBox="8 0 232 164" className="w-full h-[212px]" role="img" aria-label="Dealing range and OTE schematic">
          {/* Premium half */}
          <rect x="24" y="24" width="116" height="62" rx="4" className="fill-bear/10 stroke-bear/25" strokeWidth="1" />
          {/* Discount half */}
          <rect x="24" y="86" width="116" height="62" rx="4" className="fill-bull/10 stroke-bull/25" strokeWidth="1" />
          {/* OTE Highlight Band */}
          <rect
            x="24"
            y={oteY}
            width="116"
            height={oteH}
            rx="3"
            className={s.inOteZone ? "fill-bull/28 stroke-bull/80" : "fill-warn/20 stroke-warn/65"}
            strokeWidth="1"
          />
          <text
            x="30"
            y={oteY + Math.min(oteH / 2 + 3, 12)}
            className={cn("font-mono text-[8.5px] font-semibold", s.inOteZone ? "fill-bull" : "fill-warn")}
          >
            OTE 0.62–0.79
          </text>

          {/* Equilibrium 50% line */}
          <line x1="20" y1="86" x2="144" y2="86" className="stroke-foreground/45" strokeWidth="1" strokeDasharray="3 2.5" />
          <text x="148" y="89" className="fill-muted-foreground font-mono text-[9px]">
            EQ {formatPlaybookPrice(s.equilibrium, dec)}
          </text>

          {/* High & Low labels */}
          <text x="24" y="16" className="fill-bear font-mono text-[9px] font-medium">
            HI {formatPlaybookPrice(s.dealingRangeHigh, dec)}
          </text>
          <text x="24" y="160" className="fill-bull font-mono text-[9px] font-medium">
            LO {formatPlaybookPrice(s.dealingRangeLow, dec)}
          </text>

          {/* HTF Direction Vector on right */}
          <g transform="translate(194, 34)">
            <rect x="-26" y="-10" width="52" height="44" rx="8" className="fill-muted/30 stroke-border/70" strokeWidth="1" />
            {s.htfBias === "bullish" ? (
              <path d="M-10 18 L0 2 L10 18 M0 2 L0 24" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={biasStroke} />
            ) : s.htfBias === "bearish" ? (
              <path d="M-10 6 L0 22 L10 6 M0 22 L0 0" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={biasStroke} />
            ) : (
              <path d="M-12 12 L12 12" fill="none" strokeWidth="2.2" strokeLinecap="round" className={biasStroke} />
            )}
            <text x="0" y="47" textAnchor="middle" className="fill-muted-foreground font-mono text-[8.5px] uppercase">
              {s.htfTimeframe} · {s.lastBreakType}
            </text>
          </g>

          {/* Live Price Line & Dot */}
          <line x1="20" y1={priceY} x2="144" y2={priceY} className="stroke-foreground/85" strokeWidth="1.2" />
          <circle cx="140" cy={priceY} r="4" className="fill-foreground stroke-background" strokeWidth="1.5" />
          <text x="148" y={priceY + 3} className="fill-foreground font-mono text-[9.5px] font-bold">
            {s.positionInRangePct.toFixed(0)}%
          </text>
        </svg>
      </div>

      {/* 5-dot visual checklist bar (zero scrolling) */}
      <div className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/20 px-2.5 py-1.5">
        <span className={cn("font-mono text-[10px] font-semibold uppercase tracking-wide", biasTone)}>
          {isVi ? "Phá vỡ cấu trúc" : "Break checks"} {s.structureChecklistScore}/{s.structureChecklist.length}
        </span>
        <div className="flex items-center gap-1.5">
          {s.structureChecklist.map((item, idx) => (
            <span
              key={item.id}
              title={`${idx + 1}. ${isVi ? item.questionVi : item.questionEn} → ${item.passed ? "YES" : "NO"}`}
              className={cn(
                "size-3 rounded-full border transition-transform hover:scale-125 cursor-help",
                item.passed
                  ? "bg-bull/85 border-bull"
                  : "bg-muted border-border/80",
              )}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * STAGE 2: POI & Liquidity Stack Diagram
 * ========================================================================== */
function Stage2PoiVisual({ report, isVi }: { report: PlaybookTelemetryReport; isVi: boolean }) {
  const poi = report.stage2Poi;
  const dec = report.decimals;
  const topZones = poi.activeZones.slice(0, 4);
  const allPrices = [
    poi.bslTarget,
    poi.sslTarget,
    report.currentPrice,
    ...topZones.flatMap((z) => [z.low, z.high]),
  ].filter((v) => Number.isFinite(v) && v > 0);
  const minP = allPrices.length ? Math.min(...allPrices) : report.currentPrice - 1;
  const maxP = allPrices.length ? Math.max(...allPrices) : report.currentPrice + 1;
  const mapY = (p: number) => 144 - (pctOfRange(p, minP, maxP) / 100) * 116;
  const curY = mapY(report.currentPrice);

  return (
    <div className="flex flex-col gap-2 min-h-0">
      <div className="rounded-xl border border-border/60 bg-background/80 p-2">
        <svg viewBox="8 0 232 164" className="w-full h-[212px]" role="img" aria-label="POI and liquidity stack">
          {/* BSL / PDH top liquidity line */}
          <line x1="16" y1="22" x2="156" y2="22" className="stroke-bear/70" strokeWidth="1" strokeDasharray="3 2" />
          <text x="162" y="25" className="fill-bear font-mono text-[8.5px]">
            BSL {formatPlaybookPrice(poi.bslTarget, dec)}
          </text>

          {/* SSL / PDL bottom liquidity line */}
          <line x1="16" y1="148" x2="156" y2="148" className="stroke-bull/70" strokeWidth="1" strokeDasharray="3 2" />
          <text x="162" y="151" className="fill-bull font-mono text-[8.5px]">
            SSL {formatPlaybookPrice(poi.sslTarget, dec)}
          </text>

          {/* Active POI blocks */}
          {topZones.map((z, idx) => {
            const y1 = mapY(z.high);
            const y2 = mapY(z.low);
            const h = Math.max(12, y2 - y1);
            const isBull = z.direction === "bull";
            const fresh = z.freshnessScore >= 2;
            return (
              <g key={z.id}>
                <rect
                  x={20 + idx * 4}
                  y={clamp(y1, 26, 132)}
                  width={132 - idx * 4}
                  height={Math.min(h, 24)}
                  rx="3"
                  className={cn(
                    isBull
                      ? fresh
                        ? "fill-bull/28 stroke-bull/85"
                        : "fill-bull/12 stroke-bull/40"
                      : fresh
                        ? "fill-bear/28 stroke-bear/85"
                        : "fill-bear/12 stroke-bear/40",
                  )}
                  strokeWidth="1"
                  strokeDasharray={fresh ? undefined : "2.5 2"}
                />
                <text
                  x={26 + idx * 4}
                  y={clamp(y1, 26, 132) + 9}
                  className={cn("font-mono text-[8px] font-semibold", isBull ? "fill-bull" : "fill-bear")}
                >
                  {z.kind.replace("_CONFLUENCE", "")} · {formatPlaybookPrice(z.midpoint, dec)}
                </text>
              </g>
            );
          })}

          {/* Current price crosshair */}
          <line x1="12" y1={curY} x2="160" y2={curY} className="stroke-foreground" strokeWidth="1.2" />
          <circle cx="16" cy={curY} r="3" className="fill-foreground" />
          <text x="164" y={curY + 3} className="fill-foreground font-mono text-[9px] font-bold">
            NOW
          </text>

          {/* Sweep indicator arc if swept */}
          {poi.hasLiquiditySweep ? (
            <path
              d={poi.sweepType === "sweep_high" ? "M138 38 Q154 12 138 22" : "M138 132 Q154 158 138 148"}
              fill="none"
              strokeWidth="1.8"
              className="stroke-warn"
            />
          ) : null}
        </svg>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/20 px-2.5 py-1.5 font-mono text-[10px]">
        <span className="text-muted-foreground">
          {isVi ? "Vùng tươi" : "Fresh POI"}: <strong className="text-foreground">{poi.activeZones.length}</strong>
        </span>
        <span className={poi.hasLiquiditySweep ? "text-warn font-semibold" : "text-muted-foreground"}>
          {poi.hasLiquiditySweep
            ? poi.sweepType === "sweep_high"
              ? "SWEEP HIGH"
              : "SWEEP LOW"
            : isVi
              ? "Chưa quét"
              : "No sweep"}
        </span>
      </div>
    </div>
  );
}

/* ============================================================================
 * STAGE 3: Live Magnified Candlestick Anatomy SVG
 * ========================================================================== */
function Stage3CandleVisual({ report, isVi }: { report: PlaybookTelemetryReport; isVi: boolean }) {
  const c = report.stage3Candle;
  const isBull = c.close >= c.open;
  const totalH = 120;
  const topY = 20;
  const range = Math.max(c.high - c.low, 1e-9);
  const bodyTopVal = Math.max(c.open, c.close);
  const bodyBotVal = Math.min(c.open, c.close);
  const bodyTopY = topY + ((c.high - bodyTopVal) / range) * totalH;
  const bodyBotY = topY + ((c.high - bodyBotVal) / range) * totalH;
  const bodyH = Math.max(5, bodyBotY - bodyTopY);
  const closeY = topY + ((c.high - c.close) / range) * totalH;
  const atrFill = clamp((c.rangeToAtr / 2.2) * 100, 8, 100);

  return (
    <div className="flex flex-col gap-2 min-h-0">
      <div className="rounded-xl border border-border/60 bg-background/80 p-2">
        <svg viewBox="8 0 232 164" className="w-full h-[212px]" role="img" aria-label="Candle anatomy schematic">
          {/* Thirds background bands */}
          <rect
            x="24"
            y="20"
            width="92"
            height="40"
            className={c.closeThird === "top_third" ? "fill-bull/14" : "fill-muted/12"}
          />
          <rect
            x="24"
            y="60"
            width="92"
            height="40"
            className={c.closeThird === "middle_third" ? "fill-warn/12" : "fill-muted/6"}
          />
          <rect
            x="24"
            y="100"
            width="92"
            height="40"
            className={c.closeThird === "bottom_third" ? "fill-bear/14" : "fill-muted/12"}
          />
          <line x1="24" y1="60" x2="116" y2="60" className="stroke-border/50" strokeDasharray="2 2" />
          <line x1="24" y1="100" x2="116" y2="100" className="stroke-border/50" strokeDasharray="2 2" />

          {/* Magnified Wick */}
          <line
            x1="70"
            y1={topY}
            x2="70"
            y2={topY + totalH}
            strokeWidth="2.5"
            className={isBull ? "stroke-bull" : "stroke-bear"}
          />
          {/* Magnified Body */}
          <rect
            x="52"
            y={bodyTopY}
            width="36"
            height={bodyH}
            rx="3"
            className={isBull ? "fill-bull/85 stroke-bull" : "fill-bear/85 stroke-bear"}
            strokeWidth="1.2"
          />
          {/* Close pointer */}
          <circle cx="96" cy={closeY} r="3" className="fill-foreground" />
          <line x1="90" y1={closeY} x2="116" y2={closeY} className="stroke-foreground/70" strokeWidth="1" />

          {/* Right side telemetry callouts */}
          <text x="128" y="34" className="fill-muted-foreground font-mono text-[8.5px]">
            {isVi ? "Râu trên" : "Upper wick"}
          </text>
          <text x="128" y="48" className="fill-foreground font-mono text-[11px] font-bold">
            {c.upperWickPct.toFixed(0)}%
          </text>

          <text x="128" y="74" className="fill-muted-foreground font-mono text-[8.5px]">
            Range / ATR
          </text>
          <text
            x="128"
            y="88"
            className={cn(
              "font-mono text-[11px] font-bold",
              c.regime === "displacement" ? "fill-bull" : c.regime === "compression" ? "fill-warn" : "fill-foreground",
            )}
          >
            {c.rangeToAtr.toFixed(2)}×
          </text>
          <rect x="128" y="94" width="104" height="5" rx="2.5" className="fill-muted/70" />
          <rect
            x="128"
            y="94"
            width={(atrFill / 100) * 104}
            height="5"
            rx="2.5"
            className={c.regime === "displacement" ? "fill-bull" : c.regime === "compression" ? "fill-warn" : "fill-primary"}
          />

          <text x="128" y="122" className="fill-muted-foreground font-mono text-[8.5px]">
            {isVi ? "Râu dưới" : "Lower wick"}
          </text>
          <text x="128" y="136" className="fill-foreground font-mono text-[11px] font-bold">
            {c.lowerWickPct.toFixed(0)}%
          </text>
        </svg>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/20 px-2.5 py-1.5 font-mono text-[10px]">
        <span className="uppercase text-foreground font-semibold">
          {isVi ? c.regimeLabelVi : c.regimeLabelEn}
        </span>
        <div className="flex items-center gap-1">
          {c.isPinbarRejection ? <span className="px-1.5 py-0.5 rounded bg-warn/15 text-warn">PINBAR</span> : null}
          {c.leavesFvgImbalance ? <span className="px-1.5 py-0.5 rounded bg-bull/15 text-bull">FVG</span> : null}
          {!c.isPinbarRejection && !c.leavesFvgImbalance ? (
            <span className="text-muted-foreground">{c.closeThird.replace("_third", "").toUpperCase()}</span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * STAGE 4: 24h Killzone Radial Clock + News Shield
 * ========================================================================== */
function Stage4KillzoneVisual({ report, isVi }: { report: PlaybookTelemetryReport; isVi: boolean }) {
  const t = report.stage4Timing;
  // Parse VN HH:MM to angle on 24h dial
  const match = t.vnTimeFormatted.match(/(\d{1,2}):(\d{2})/);
  const vnHours = match ? Number(match[1]) + Number(match[2]) / 60 : 12;
  const handAngle = ((vnHours / 24) * 360 - 90) * (Math.PI / 180);
  const cx = 76;
  const cy = 80;
  const handX = cx + Math.cos(handAngle) * 44;
  const handY = cy + Math.sin(handAngle) * 44;

  const arcPath = (startH: number, endH: number, r: number) => {
    const a1 = ((startH / 24) * 360 - 90) * (Math.PI / 180);
    const a2 = ((endH / 24) * 360 - 90) * (Math.PI / 180);
    const x1 = cx + Math.cos(a1) * r;
    const y1 = cy + Math.sin(a1) * r;
    const x2 = cx + Math.cos(a2) * r;
    const y2 = cy + Math.sin(a2) * r;
    const large = endH - startH > 12 ? 1 : 0;
    return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
  };

  return (
    <div className="flex flex-col gap-2 min-h-0">
      <div className="rounded-xl border border-border/60 bg-background/80 p-2">
        <svg viewBox="8 0 232 164" className="w-full h-[212px]" role="img" aria-label="24-hour killzone clock">
          {/* Outer clock ring */}
          <circle cx={cx} cy={cy} r="54" fill="none" strokeWidth="6" className="stroke-muted/40" />
          {/* Asian 07-11 VN */}
          <path d={arcPath(7, 11, 54)} fill="none" strokeWidth="6" strokeLinecap="round" className="stroke-primary/45" />
          {/* London 13-16 VN */}
          <path d={arcPath(13, 16, 54)} fill="none" strokeWidth="6" strokeLinecap="round" className="stroke-bull/75" />
          {/* NY AM 19-22 VN */}
          <path d={arcPath(19, 22, 54)} fill="none" strokeWidth="6" strokeLinecap="round" className="stroke-warn/80" />
          {/* NY PM 00.5-03 VN */}
          <path d={arcPath(0.5, 3, 54)} fill="none" strokeWidth="6" strokeLinecap="round" className="stroke-bull/55" />

          {/* Cardinal 24h ticks */}
          <text x={cx} y="18" textAnchor="middle" className="fill-muted-foreground font-mono text-[8px]">00</text>
          <text x={cx + 64} y={cy + 3} textAnchor="middle" className="fill-muted-foreground font-mono text-[8px]">06</text>
          <text x={cx} y="150" textAnchor="middle" className="fill-muted-foreground font-mono text-[8px]">12</text>
          <text x={cx - 64} y={cy + 3} textAnchor="middle" className="fill-muted-foreground font-mono text-[8px]">18</text>

          {/* Live time hand */}
          <line x1={cx} y1={cy} x2={handX} y2={handY} strokeWidth="2" strokeLinecap="round" className="stroke-foreground" />
          <circle cx={cx} cy={cy} r="3.5" className={t.isInKillzone ? "fill-bull" : "fill-foreground"} />

          {/* Right side Session + News indicators */}
          <g transform="translate(152, 24)">
            <text x="0" y="10" className="fill-muted-foreground font-mono text-[8.5px]">VN / NY</text>
            <text x="0" y="25" className="fill-foreground font-mono text-[11px] font-bold">
              {t.vnTimeFormatted}
            </text>
            <text x="0" y="39" className="fill-muted-foreground font-mono text-[10px]">
              NY {t.nyTimeFormatted}
            </text>

            {/* News Shield box */}
            <rect
              x="0"
              y="56"
              width="86"
              height="48"
              rx="8"
              className={
                t.hasHighImpactNewsSoon
                  ? "fill-bear/14 stroke-bear/60"
                  : "fill-bull/10 stroke-bull/40"
              }
              strokeWidth="1"
            />
            <text
              x="43"
              y="76"
              textAnchor="middle"
              className={cn("font-mono text-[9.5px] font-bold", t.hasHighImpactNewsSoon ? "fill-bear" : "fill-bull")}
            >
              {t.hasHighImpactNewsSoon ? (isVi ? "TIN MẠNH" : "NEWS RISK") : isVi ? "TIN SẠCH" : "NEWS CLEAR"}
            </text>
            <text x="43" y="92" textAnchor="middle" className="fill-muted-foreground font-mono text-[8.5px]">
              {t.minutesToNews != null ? `T-${t.minutesToNews}m` : "±30m OK"}
            </text>
          </g>
        </svg>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/20 px-2.5 py-1.5 font-mono text-[10px]">
        <span className={t.isInKillzone ? "text-bull font-semibold" : "text-muted-foreground"}>
          {t.activeKillzoneLabel ?? (isVi ? "Ngoài Killzone" : "Outside KZ")}
        </span>
        <span className={t.isInSilverBullet ? "text-warn font-semibold" : "text-muted-foreground"}>
          {t.isInSilverBullet ? "SILVER BULLET" : `SL Buf ${t.slSpreadBuffer.toFixed(2)}`}
        </span>
      </div>
    </div>
  );
}

/* ============================================================================
 * STAGE 5: 6 Core Setups Pictogram Grid (2x3 SVG Price-Path Mini Cards)
 * ========================================================================== */
const SETUP_PATHS: Record<Exclude<PriceActionSetupType, "none">, string> = {
  trend_pullback: "M4 20 L14 8 L20 14 L34 4",
  breakout_retest: "M4 18 L14 18 L19 7 L25 14 L36 4",
  liquidity_sweep_reversal: "M4 10 L14 18 L20 22 L24 12 L36 5",
  range_fade: "M4 6 L13 19 L22 7 L31 19 L36 12",
  false_breakout: "M4 14 L14 14 L19 4 L24 16 L36 21",
  smc_a_sequence: "M4 12 L11 20 L17 7 L23 14 L36 4",
};

const SETUP_SHORT: Record<Exclude<PriceActionSetupType, "none">, { vi: string; en: string }> = {
  trend_pullback: { vi: "Pullback", en: "Pullback" },
  breakout_retest: { vi: "Retest", en: "Retest" },
  liquidity_sweep_reversal: { vi: "Sweep", en: "Sweep" },
  range_fade: { vi: "Range", en: "Range" },
  false_breakout: { vi: "Fakey", en: "False Brk" },
  smc_a_sequence: { vi: "SMC-A", en: "SMC-A" },
};

function Stage5SetupsVisual({ report, isVi }: { report: PlaybookTelemetryReport; isVi: boolean }) {
  const s5 = report.stage5Setups;
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {s5.setups.map((row) => {
        const path = SETUP_PATHS[row.setup];
        const label = isVi ? SETUP_SHORT[row.setup].vi : SETUP_SHORT[row.setup].en;
        return (
          <div
            key={row.setup}
            title={`${isVi ? row.nameVi : row.nameEn} — ${isVi ? row.reasonVi : row.reasonEn}`}
            className={cn(
              "rounded-xl border p-2 flex flex-col gap-1 transition-colors",
              row.matched
                ? "border-bull/55 bg-bull/10"
                : "border-border/55 bg-background/60 opacity-75",
            )}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="font-mono text-[10px] font-semibold text-foreground truncate">
                {label}
              </span>
              <span
                className={cn(
                  "font-mono text-[9px] font-bold px-1 rounded",
                  row.matched
                    ? "bg-bull/20 text-bull"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {row.grade} {row.score}
              </span>
            </div>
            <svg viewBox="0 0 40 24" className="w-full h-9" aria-hidden="true">
              <path
                d={path}
                fill="none"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={row.matched ? "stroke-bull" : "stroke-muted-foreground/70"}
              />
            </svg>
          </div>
        );
      })}
    </div>
  );
}

/* ============================================================================
 * STAGE 6: 9-Point A+ Segmented Radial Arc
 * ========================================================================== */
function Stage6ScorecardVisual({ report, isVi }: { report: PlaybookTelemetryReport; isVi: boolean }) {
  const sc = report.stage6Scorecard.scorecard;
  const items = sc.items;
  const cx = 124;
  const cy = 84;
  const r = 56;
  const totalSlots = items.length || 7;
  const spanDeg = 250;
  const startDeg = 145;
  const step = spanDeg / totalSlots;

  const gradeColor =
    sc.grade === "A" ? "text-bull" : sc.grade === "B" ? "text-warn" : "text-bear";

  return (
    <div className="flex flex-col gap-2 min-h-0">
      <div className="rounded-xl border border-border/60 bg-background/80 p-2">
        <svg viewBox="8 0 232 156" className="w-full h-[208px]" role="img" aria-label="9-point A+ radial scorecard">
          {items.map((item, idx) => {
            const a1 = ((startDeg + idx * step + 3) * Math.PI) / 180;
            const a2 = ((startDeg + (idx + 1) * step - 3) * Math.PI) / 180;
            const x1 = cx + Math.cos(a1) * r;
            const y1 = cy + Math.sin(a1) * r;
            const x2 = cx + Math.cos(a2) * r;
            const y2 = cy + Math.sin(a2) * r;
            const full = item.score >= item.maxScore;
            const partial = item.score > 0 && !full;
            return (
              <path
                key={item.id}
                d={`M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`}
                fill="none"
                strokeWidth="10"
                strokeLinecap="round"
                className={full ? "stroke-bull" : partial ? "stroke-warn" : "stroke-muted/50"}
              >
                <title>{`${isVi ? item.nameVi : item.name}: ${item.score}/${item.maxScore}`}</title>
              </path>
            );
          })}
          <text x={cx} y={cy - 4} textAnchor="middle" className="fill-foreground font-mono text-[24px] font-bold">
            {sc.totalScore}
            <tspan className="fill-muted-foreground text-[12px] font-normal">/{sc.maxPossibleScore}</tspan>
          </text>
          <text
            x={cx}
            y={cy + 16}
            textAnchor="middle"
            className={cn(
              "font-mono text-[11px] font-bold uppercase",
              sc.grade === "A" ? "fill-bull" : sc.grade === "B" ? "fill-warn" : "fill-bear",
            )}
          >
            {isVi ? `HẠNG ${sc.grade}` : `GRADE ${sc.grade}`}
          </text>
          <text x={cx} y="144" textAnchor="middle" className="fill-muted-foreground font-mono text-[9px]">
            SOP {report.stage6Scorecard.sopPassedCount}/{report.stage6Scorecard.sopChecklist.length}
          </text>
        </svg>
      </div>
      <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/20 px-2.5 py-1.5 font-mono text-[10px]">
        <span className="text-muted-foreground">{isVi ? "Ngưỡng thực thi" : "Threshold"}: ≥7/9</span>
        <span className={cn("font-bold", gradeColor)}>
          {sc.totalScore >= 7 ? (isVi ? "ĐƯỢC VÀO" : "EXECUTABLE") : isVi ? "ĐỨNG NGOÀI" : "STAND ASIDE"}
        </span>
      </div>
    </div>
  );
}

/* ============================================================================
 * STAGE 7: Trade Geometry R:R Ladder SVG
 * ========================================================================== */
function Stage7SizingVisual({ report, isVi }: { report: PlaybookTelemetryReport; isVi: boolean }) {
  const s7 = report.stage7Sizing;
  const dec = report.decimals;
  const isBuy = s7.direction === "buy";

  return (
    <div className="flex flex-col gap-2 min-h-0">
      <div className="rounded-xl border border-border/60 bg-background/80 p-2">
        <svg viewBox="8 0 232 164" className="w-full h-[212px]" role="img" aria-label="Risk reward ladder">
          {/* Reward block TP2 -> Entry */}
          <rect
            x="24"
            y={isBuy ? 18 : 96}
            width="88"
            height={isBuy ? 78 : 50}
            rx="4"
            className="fill-bull/18 stroke-bull/65"
            strokeWidth="1"
          />
          {/* Risk block Entry -> SL */}
          <rect
            x="24"
            y={isBuy ? 96 : 18}
            width="88"
            height={isBuy ? 50 : 78}
            rx="4"
            className="fill-bear/18 stroke-bear/65"
            strokeWidth="1"
          />
          {/* Entry line */}
          <line x1="18" y1="96" x2="118" y2="96" className="stroke-primary" strokeWidth="2" />

          {/* Labels on right */}
          <text x="124" y={isBuy ? 28 : 142} className="fill-bull font-mono text-[9.5px] font-semibold">
            TP2 {formatPlaybookPrice(s7.takeProfit2, dec)}
          </text>
          <text x="124" y={isBuy ? 60 : 120} className="fill-bull/85 font-mono text-[9px]">
            TP1 {formatPlaybookPrice(s7.takeProfit1, dec)}
          </text>
          <text x="124" y="99" className="fill-primary font-mono text-[9.5px] font-bold">
            E {formatPlaybookPrice(s7.entryPrice, dec)}
          </text>
          <text x="124" y={isBuy ? 142 : 28} className="fill-bear font-mono text-[9.5px] font-semibold">
            SL {formatPlaybookPrice(s7.stopLoss, dec)}
          </text>

          {/* Center R:R & Lot stamp */}
          <text x="68" y={isBuy ? 62 : 125} textAnchor="middle" className="fill-bull font-mono text-[13px] font-bold">
            {s7.rrRatio.toFixed(1)}R
          </text>
          <text x="68" y={isBuy ? 125 : 62} textAnchor="middle" className="fill-bear font-mono text-[11px] font-bold">
            -1.0R
          </text>
        </svg>
      </div>
      <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/20 px-2.5 py-1.5 font-mono text-[10px]">
        <span className="text-foreground font-bold">{s7.recommendedLotSize.toFixed(2)} lot</span>
        <span className="text-muted-foreground">
          {isVi ? "Rủi ro" : "Risk"} {s7.riskPercent}% (${s7.riskUsd.toFixed(0)})
        </span>
      </div>
    </div>
  );
}

/* ============================================================================
 * STAGE 8: MAE vs MFE Butterfly Bar + Outcome Donut
 * ========================================================================== */
function Stage8AuditVisual({ report, isVi }: { report: PlaybookTelemetryReport; isVi: boolean }) {
  const a = report.stage8Audit;
  const ob = a.outcomeBreakdown;
  const maePct = clamp(a.maeToStopRatio * 100, 5, 100);
  const mfePct = clamp(a.mfeToTpRatio * 100, 5, 100);

  return (
    <div className="flex flex-col gap-2 min-h-0">
      <div className="rounded-xl border border-border/60 bg-background/80 p-2">
        <svg viewBox="8 0 232 164" className="w-full h-[212px]" role="img" aria-label="MAE MFE and outcome breakdown">
          {/* Top KPI pair */}
          <text x="16" y="24" className="fill-muted-foreground font-mono text-[8.5px]">WINRATE ({a.totalTrades})</text>
          <text x="16" y="42" className="fill-bull font-mono text-[18px] font-bold">
            {a.winRatePct.toFixed(0)}%
          </text>

          <text x="132" y="24" className="fill-muted-foreground font-mono text-[8.5px]">EXPECTANCY</text>
          <text
            x="132"
            y="42"
            className={cn("font-mono text-[18px] font-bold", a.expectancyR >= 0 ? "fill-bull" : "fill-bear")}
          >
            {a.expectancyR >= 0 ? "+" : ""}
            {a.expectancyR.toFixed(2)}R
          </text>

          {/* Butterfly MAE vs MFE */}
          <text x="16" y="72" className="fill-bear font-mono text-[8.5px]">MAE {(a.maeToStopRatio * 100).toFixed(0)}% SL</text>
          <text x="232" y="72" textAnchor="end" className="fill-bull font-mono text-[8.5px]">MFE {(a.mfeToTpRatio * 100).toFixed(0)}% TP</text>

          <rect x="16" y="78" width="106" height="10" rx="3" className="fill-muted/40" />
          <rect x={122 - (maePct / 100) * 106} y="78" width={(maePct / 100) * 106} height="10" rx="3" className="fill-bear/75" />

          <rect x="126" y="78" width="106" height="10" rx="3" className="fill-muted/40" />
          <rect x="126" y="78" width={(mfePct / 100) * 106} height="10" rx="3" className="fill-bull/75" />

          {/* Outcome stacked bar TP2 / BE / SL */}
          <text x="16" y="114" className="fill-muted-foreground font-mono text-[8.5px]">
            {isVi ? "PHÂN BỔ KẾT QUẢ" : "OUTCOME MIX"}
          </text>
          <rect x="16" y="120" width="216" height="10" rx="5" className="fill-muted/40" />
          <rect x="16" y="120" width={(clamp(ob.tp2HitRatePct, 0, 100) / 100) * 216} height="10" rx="5" className="fill-bull" />
          <rect
            x={16 + (clamp(ob.tp2HitRatePct, 0, 100) / 100) * 216}
            y="120"
            width={(clamp(ob.beHitRatePct, 0, 100) / 100) * 216}
            height="10"
            className="fill-warn"
          />
          <rect
            x={16 + (clamp(ob.tp2HitRatePct + ob.beHitRatePct, 0, 100) / 100) * 216}
            y="120"
            width={(clamp(ob.slHitRatePct, 0, 100) / 100) * 216}
            height="10"
            rx="5"
            className="fill-bear"
          />
          <text x="16" y="146" className="fill-bull font-mono text-[8.5px]">TP2 {ob.tp2HitRatePct.toFixed(0)}%</text>
          <text x="124" y="146" textAnchor="middle" className="fill-warn font-mono text-[8.5px]">BE {ob.beHitRatePct.toFixed(0)}%</text>
          <text x="232" y="146" textAnchor="end" className="fill-bear font-mono text-[8.5px]">SL {ob.slHitRatePct.toFixed(0)}%</text>
        </svg>
      </div>
      <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/20 px-2.5 py-1.5 font-mono text-[10px]">
        <span className="text-muted-foreground">PF <strong className="text-foreground">{a.profitFactor.toFixed(2)}</strong></span>
        <span className="text-bear">DD {a.maxDrawdownPct.toFixed(1)}%</span>
      </div>
    </div>
  );
}

/** Compact visual micro-list for the second Inspector section so the right panel has balanced visual density and zero dead void. */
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
      <div className="divide-y divide-border/35">
        {report.stage1Structure.structureChecklist.map((item, idx) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-2 py-1.5 text-[10.5px] min-w-0"
          >
            <span className="truncate min-w-0 text-muted-foreground" title={isVi ? item.questionVi : item.questionEn}>
              <span className="font-mono text-[9.5px] text-foreground/55 me-1.5">0{idx + 1}</span>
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
        <div className="py-2 font-mono text-[10px] text-muted-foreground text-center">
          {isVi ? "Chưa có POI gần giá" : "No active POI zones"}
        </div>
      );
    }
    return (
      <div className="divide-y divide-border/35">
        {zones.map((z) => (
          <div
            key={z.id}
            className="flex items-center justify-between gap-2 py-1.5 font-mono text-[10px] min-w-0"
          >
            <span className={cn("font-semibold truncate min-w-0", z.direction === "bull" ? "text-bull" : "text-bear")}>
              {z.kind.replace("_CONFLUENCE", "")}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-foreground tabular-nums">{formatPlaybookPrice(z.midpoint, dec)}</span>
              <span
                className={cn(
                  "px-1 rounded text-[9px]",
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
      <div className="divide-y divide-border/35">
        {rows.map((r) => (
          <div
            key={r.k}
            className="flex items-center justify-between gap-2 py-1.5 font-mono text-[10px] min-w-0"
          >
            <span className="text-muted-foreground shrink-0">{r.k}</span>
            <span className="text-foreground font-semibold tabular-nums truncate">{r.v}</span>
          </div>
        ))}
      </div>
    );
  }

  if (stageNumber === 4) {
    const kzs = report.stage4Timing.killzones.filter((k) => k.id !== "ny_lunch").slice(0, 4);
    return (
      <div className="divide-y divide-border/35">
        {kzs.map((kz) => (
          <div
            key={kz.id}
            className="flex items-center justify-between gap-2 py-1.5 font-mono text-[10px] min-w-0"
          >
            <span className={cn("truncate min-w-0", kz.active ? "text-bull font-semibold" : "text-muted-foreground")}>
              {kz.label}
            </span>
            <span className="text-foreground/80 tabular-nums shrink-0">{kz.vnHours}</span>
          </div>
        ))}
      </div>
    );
  }

  if (stageNumber === 5) {
    return (
      <div className="divide-y divide-border/35">
        {report.stage5Setups.executionModels.map((m) => (
          <div
            key={m.model}
            className={cn(
              "flex items-center justify-between gap-2 py-1.5 font-mono text-[10px] min-w-0",
              m.recommended && "text-primary",
            )}
          >
            <span className={cn("font-medium truncate min-w-0", m.recommended ? "text-primary" : "text-foreground")}>
              {isVi ? m.nameVi : m.nameEn}
            </span>
            <span className="text-bull font-semibold tabular-nums shrink-0">1:{m.rrRatio.toFixed(1)}</span>
          </div>
        ))}
      </div>
    );
  }

  if (stageNumber === 6) {
    return (
      <div className="grid grid-cols-2 gap-x-3 gap-y-1">
        {report.stage6Scorecard.scorecard.items.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-1 border-b border-border/30 py-1 font-mono text-[9.5px] min-w-0"
          >
            <span className="truncate min-w-0 text-muted-foreground">{(isVi ? item.nameVi : item.name).replace(/^\d+\.\s*/, "")}</span>
            <span
              className={cn(
                "font-bold shrink-0 tabular-nums",
                item.score >= item.maxScore ? "text-bull" : item.score > 0 ? "text-warn" : "text-muted-foreground",
              )}
            >
              {item.score}/{item.maxScore}
            </span>
          </div>
        ))}
      </div>
    );
  }

  if (stageNumber === 7) {
    return (
      <div className="divide-y divide-border/35">
        {report.stage7Sizing.stopPlacementOptions.slice(0, 4).map((opt) => (
          <div
            key={opt.id}
            className="flex items-center justify-between gap-2 py-1.5 font-mono text-[10px] min-w-0"
          >
            <span className="text-muted-foreground truncate min-w-0">{isVi ? opt.nameVi : opt.nameEn}</span>
            <div className="flex items-center gap-2 shrink-0">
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
    <div className="grid grid-cols-3 divide-x divide-border/40 border-y border-border/40 py-1.5 font-mono text-[10px]">
      <div className="px-2 text-center">
        <div className="text-[9px] text-muted-foreground">A</div>
        <div className="font-bold text-bull tabular-nums">{gd.gradeA}</div>
      </div>
      <div className="px-2 text-center">
        <div className="text-[9px] text-muted-foreground">B</div>
        <div className="font-bold text-warn tabular-nums">{gd.gradeB}</div>
      </div>
      <div className="px-2 text-center">
        <div className="text-[9px] text-muted-foreground">Skip</div>
        <div className="font-bold text-muted-foreground tabular-nums">{gd.skippedTrades}</div>
      </div>
    </div>
  );
}

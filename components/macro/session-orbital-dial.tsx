"use client";

import { useMemo, type MouseEvent } from "react";

import { DurationFlow } from "@/components/desk/rolling-time";
import {
  sessionLiquidityAtMinute,
  type TimelineNewsPin,
} from "@/lib/desk/macro-timeline";
import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  ICT_MACROS,
  isInWindow,
  windowMinuteOfDay,
  type SessionWindow,
} from "@/lib/forex/sessions/definitions";
import {
  minToHhMm,
  shiftMin,
  toUtcClockWindow,
} from "@/lib/forex/sessions/window-math";
import { cn } from "@/lib/utils";

const CX = 140;
const CY = 140;
const DAY_MIN = 1440;
const MAJOR_HOURS = [0, 3, 6, 9, 12, 15, 18, 21] as const;
const ALL_HOURS = Array.from({ length: 24 }, (_, i) => i);

export type SessionOrbitalDialProps = {
  minuteOfDay: number;
  inspectedMinute: number | null;
  onInspectMinute?: (minute: number | null) => void;
  baseDate: Date;
  newsPins: TimelineNewsPin[];
  isClosed: boolean;
  hasLiveClock: boolean;
  activeLabel: string;
  remainingMins: number | null;
  isVi: boolean;
  className?: string;
};

function polar(cx: number, cy: number, r: number, minute: number) {
  const safeMin = Number.isFinite(minute) ? minute : 0;
  const rad = ((safeMin / DAY_MIN) * 360 - 90) * (Math.PI / 180);
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function windowDuration(startMin: number, endMin: number): number {
  if (!Number.isFinite(startMin) || !Number.isFinite(endMin)) return 0;
  if (startMin === endMin) return DAY_MIN;
  if (startMin < endMin) return endMin - startMin;
  return DAY_MIN - startMin + endMin;
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startMin: number,
  endMin: number,
): string {
  const dur = windowDuration(startMin, endMin);
  if (dur <= 0 || dur >= DAY_MIN) return "";
  const p1 = polar(cx, cy, r, startMin);
  const p2 = polar(cx, cy, r, (startMin + dur) % DAY_MIN);
  const largeArc = dur > 720 ? 1 : 0;
  return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
}

function describeSector(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startMin: number,
  endMin: number,
): string {
  const dur = windowDuration(startMin, endMin);
  if (dur <= 0 || dur >= DAY_MIN) return "";
  const largeArc = dur > 720 ? 1 : 0;
  const endMod = (startMin + dur) % DAY_MIN;
  const o1 = polar(cx, cy, rOuter, startMin);
  const o2 = polar(cx, cy, rOuter, endMod);
  const i2 = polar(cx, cy, rInner, endMod);
  const i1 = polar(cx, cy, rInner, startMin);
  return [
    `M ${o1.x.toFixed(2)} ${o1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${o2.x.toFixed(2)} ${o2.y.toFixed(2)}`,
    `L ${i2.x.toFixed(2)} ${i2.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${i1.x.toFixed(2)} ${i1.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function buildRingArcs(
  windows: SessionWindow[],
  baseDate: Date,
  isClosed: boolean,
  ringForIndex: (w: SessionWindow, idx: number) => number,
) {
  return windows.map((w, idx) => {
    const utcWin = toUtcClockWindow(w, baseDate);
    const radius = ringForIndex(w, idx);
    const isActive = !isClosed && isInWindow(windowMinuteOfDay(baseDate, w), w);
    const d = describeArc(CX, CY, radius, utcWin.startMin, utcWin.endMin);
    const title = `${w.label}: ${minToHhMm(shiftMin(utcWin.startMin, 7))}–${minToHhMm(shiftMin(utcWin.endMin, 7))} UTC+7`;
    return { id: w.id, label: w.label, d, isActive, title };
  });
}

const SESSION_BEACON_LABELS = [
  { label: "SYD", utcMin: 23.5 * 60 },
  { label: "TYO", utcMin: 3.5 * 60 },
  { label: "LDN", utcMin: 11.5 * 60 },
  { label: "NY", utcMin: 17.5 * 60 },
] as const;

export function SessionOrbitalDial({
  minuteOfDay,
  inspectedMinute,
  onInspectMinute,
  baseDate,
  newsPins,
  isClosed,
  hasLiveClock,
  activeLabel,
  remainingMins,
  isVi,
  className,
}: SessionOrbitalDialProps) {
  const safeLiveMin = Number.isFinite(minuteOfDay)
    ? ((Math.round(minuteOfDay) % DAY_MIN) + DAY_MIN) % DAY_MIN
    : 0;
  const displayMin =
    inspectedMinute != null && Number.isFinite(inspectedMinute)
      ? ((Math.round(inspectedMinute) % DAY_MIN) + DAY_MIN) % DAY_MIN
      : safeLiveMin;

  const liquidityPct = useMemo(
    () => Math.round(sessionLiquidityAtMinute(displayMin) * 100),
    [displayMin],
  );

  const sessionArcs = useMemo(
    () =>
      buildRingArcs(FOREX_SESSIONS, baseDate, isClosed, (w) =>
        w.id === "tokyo" || w.id === "new_york" ? 91 : 99,
      ),
    [baseDate, isClosed],
  );

  const killzoneArcs = useMemo(
    () => buildRingArcs(ICT_KILLZONES, baseDate, isClosed, () => 80),
    [baseDate, isClosed],
  );

  const macroMarkers = useMemo(
    () =>
      ICT_MACROS.map((w) => {
        const utcWin = toUtcClockWindow(w, baseDate);
        const dur = windowDuration(utcWin.startMin, utcWin.endMin);
        const midMin = (utcWin.startMin + dur / 2) % DAY_MIN;
        const pIn = polar(CX, CY, 65, midMin);
        const pOut = polar(CX, CY, 72, midMin);
        const isActive =
          !isClosed && isInWindow(windowMinuteOfDay(baseDate, w), w);
        return {
          id: w.id,
          label: w.label,
          x1: pIn.x,
          y1: pIn.y,
          x2: pOut.x,
          y2: pOut.y,
          isActive,
        };
      }),
    [baseDate, isClosed],
  );

  const overlapSectorPath = useMemo(
    () => describeSector(CX, CY, 62, 105, 13 * 60, 16 * 60),
    [],
  );
  const overlapStartLine = useMemo(() => {
    const a = polar(CX, CY, 62, 13 * 60);
    const b = polar(CX, CY, 105, 13 * 60);
    return { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
  }, []);
  const overlapEndLine = useMemo(() => {
    const a = polar(CX, CY, 62, 16 * 60);
    const b = polar(CX, CY, 105, 16 * 60);
    return { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
  }, []);

  const liveHand = useMemo(() => {
    const inner = polar(CX, CY, 56, safeLiveMin);
    const outer = polar(CX, CY, 121, safeLiveMin);
    return { inner, outer };
  }, [safeLiveMin]);

  const inspectHand = useMemo(() => {
    if (inspectedMinute == null) return null;
    const inner = polar(CX, CY, 56, displayMin);
    const outer = polar(CX, CY, 121, displayMin);
    return { inner, outer };
  }, [inspectedMinute, displayMin]);

  const handleDialClick = (e: MouseEvent<SVGSVGElement>) => {
    if (!onInspectMinute) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((e.clientX - rect.left) / rect.width) * 280 - CX;
    const y = ((e.clientY - rect.top) / rect.height) * 280 - CY;
    const dist = Math.hypot(x, y);
    if (dist < 44) return;
    let deg = (Math.atan2(y, x) * 180) / Math.PI + 90;
    if (deg < 0) deg += 360;
    const snapped = Math.round(((deg / 360) * DAY_MIN) / 15) * 15;
    onInspectMinute(((snapped % DAY_MIN) + DAY_MIN) % DAY_MIN);
  };

  const activeKzArc = useMemo(() => {
    if (isClosed) return null;
    const kz = ICT_KILLZONES.find((w) => isInWindow(windowMinuteOfDay(baseDate, w), w));
    if (!kz) return null;
    const utcWin = toUtcClockWindow(kz, baseDate);
    return describeSector(CX, CY, 54, 118, utcWin.startMin, utcWin.endMin);
  }, [baseDate, isClosed]);

  const inspectUtc7 = minToHhMm(shiftMin(displayMin, 7));

  return (
    <div
      className={cn(
        "relative mx-auto w-full max-w-[332px] aspect-square select-none",
        className,
      )}
    >
      <svg
        viewBox="0 0 280 280"
        role="img"
        aria-label={
          isVi
            ? "Đồng hồ 24 giờ phiên giao dịch và ICT Killzones"
            : "24-hour Forex Sessions and ICT Killzones Orbital Chronometer"
        }
        onClick={handleDialClick}
        className={cn(
          "w-full h-full overflow-visible",
          onInspectMinute && "cursor-crosshair",
        )}
      >
        <defs>
          <radialGradient id="orbitalPlate" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--foreground)" stopOpacity="0.045" />
            <stop offset="72%" stopColor="var(--foreground)" stopOpacity="0.018" />
            <stop offset="100%" stopColor="var(--foreground)" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Sculpted tonal watch plate — zero hard outer wireframe */}
        <circle cx={CX} cy={CY} r={126} fill="url(#orbitalPlate)" />
        <circle
          cx={CX}
          cy={CY}
          r={112}
          fill="none"
          stroke="var(--foreground)"
          strokeOpacity={0.05}
          strokeWidth={18}
        />

        {/* Active Killzone subtle radial sweep wedge */}
        {activeKzArc ? (
          <path d={activeKzArc} fill="var(--primary)" fillOpacity={0.075} />
        ) : null}

        {/* LDN-NY Peak Overlap Corridor (13:00-16:00 UTC) */}
        {overlapSectorPath ? (
          <g>
            <path
              d={overlapSectorPath}
              fill="var(--primary)"
              fillOpacity={0.13}
            />
            <line
              x1={overlapStartLine.x1}
              y1={overlapStartLine.y1}
              x2={overlapStartLine.x2}
              y2={overlapStartLine.y2}
              stroke="var(--primary)"
              strokeOpacity={0.38}
              strokeWidth={0.75}
              strokeDasharray="2 3"
            />
            <line
              x1={overlapEndLine.x1}
              y1={overlapEndLine.y1}
              x2={overlapEndLine.x2}
              y2={overlapEndLine.y2}
              stroke="var(--primary)"
              strokeOpacity={0.38}
              strokeWidth={0.75}
              strokeDasharray="2 3"
            />
          </g>
        ) : null}

        {/* Recessed inner dial disc */}
        <circle
          cx={CX}
          cy={CY}
          r={56}
          fill="var(--background)"
          fillOpacity={0.72}
        />
        <circle
          cx={CX}
          cy={CY}
          r={56}
          fill="none"
          stroke="var(--foreground)"
          strokeOpacity={0.08}
          strokeWidth={1}
        />

        {/* Precision 24-hour bezel ticks (no full outer circle border) */}
        {ALL_HOURS.map((h) => {
          const isMajor = h % 3 === 0;
          const isCardinal = h % 6 === 0;
          const p1 = polar(CX, CY, isCardinal ? 115 : isMajor ? 118 : 120, h * 60);
          const p2 = polar(CX, CY, 124, h * 60);
          return (
            <line
              key={`tick-${h}`}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke="var(--foreground)"
              strokeOpacity={isCardinal ? 0.55 : isMajor ? 0.34 : 0.14}
              strokeWidth={isCardinal ? 1.35 : isMajor ? 0.95 : 0.65}
              strokeLinecap="round"
            />
          );
        })}

        {/* Local UTC+7 hour indices */}
        {MAJOR_HOURS.map((h) => {
          const localH = Math.floor(shiftMin(h * 60, 7) / 60);
          const localPos = polar(CX, CY, 134, h * 60);
          const isAnchor = localH === 7 || localH === 19 || localH === 13 || localH === 1;
          return (
            <text
              key={`lbl-${h}`}
              x={localPos.x}
              y={localPos.y}
              textAnchor="middle"
              dominantBaseline="central"
              fill={
                localH === 7 || localH === 19
                  ? "var(--primary)"
                  : "var(--foreground)"
              }
              fillOpacity={localH === 7 || localH === 19 ? 0.95 : isAnchor ? 0.8 : 0.62}
              fontSize={isAnchor ? 10 : 8.5}
              fontWeight={isAnchor ? 600 : 500}
              fontFamily="var(--font-mono)"
            >
              {pad2(localH)}
            </text>
          );
        })}

        {/* Subtle session compass beacons tucked along outer bezel */}
        {SESSION_BEACON_LABELS.map((b) => {
          const pos = polar(CX, CY, 108.5, b.utcMin);
          return (
            <text
              key={b.label}
              x={pos.x}
              y={pos.y}
              textAnchor="middle"
              dominantBaseline="central"
              fill="var(--muted-foreground)"
              fillOpacity={0.72}
              fontSize={7.5}
              fontWeight={600}
              letterSpacing="0.08em"
              fontFamily="var(--font-mono)"
            >
              {b.label}
            </text>
          );
        })}

        {/* Ring 1: Sculpted Forex Session tracks */}
        {sessionArcs.map((arc) =>
          arc.d ? (
            <path
              key={arc.id}
              d={arc.d}
              fill="none"
              stroke={arc.isActive ? "var(--primary)" : "var(--foreground)"}
              strokeOpacity={
                isClosed ? 0.14 : arc.isActive ? 0.95 : 0.14
              }
              strokeWidth={arc.isActive ? 4.8 : 3.2}
              strokeLinecap="round"
            >
              <title>{arc.title}</title>
            </path>
          ) : null,
        )}

        {/* Ring 2: ICT Killzones */}
        {killzoneArcs.map((arc) =>
          arc.d ? (
            <path
              key={arc.id}
              d={arc.d}
              fill="none"
              stroke={arc.isActive ? "var(--primary)" : "var(--foreground)"}
              strokeOpacity={
                isClosed ? 0.14 : arc.isActive ? 1 : 0.22
              }
              strokeWidth={arc.isActive ? 3.4 : 2.2}
              strokeLinecap="round"
            >
              <title>{arc.title}</title>
            </path>
          ) : null,
        )}

        {/* Ring 3: ICT Precision Macros */}
        {macroMarkers.map((m) => (
          <line
            key={m.id}
            x1={m.x1}
            y1={m.y1}
            x2={m.x2}
            y2={m.y2}
            stroke="var(--info)"
            strokeOpacity={isClosed ? 0.22 : m.isActive ? 1 : 0.62}
            strokeWidth={m.isActive ? 2.8 : 1.9}
            strokeLinecap="round"
          >
            <title>{m.label}</title>
          </line>
        ))}

        {/* News Catalyst Markers */}
        {newsPins.map((pin) => {
          const pos = polar(CX, CY, 104.5, pin.utcMin);
          const isHigh = pin.highestImpact === "high";
          const tip = pin.events
            .map((ev) => `${ev.currency} ${ev.title}`)
            .join(", ");
          return (
            <circle
              key={pin.id}
              cx={pos.x}
              cy={pos.y}
              r={isHigh ? 3.6 : 2.8}
              fill={isHigh ? "var(--bear)" : "var(--warn)"}
            >
              <title>{tip}</title>
            </circle>
          );
        })}

        {/* Inspected Crosshair Hand */}
        {inspectHand ? (
          <g>
            <line
              x1={inspectHand.inner.x}
              y1={inspectHand.inner.y}
              x2={inspectHand.outer.x}
              y2={inspectHand.outer.y}
              stroke="var(--info)"
              strokeWidth={1.5}
              strokeDasharray="3 2"
            />
            <circle
              cx={inspectHand.outer.x}
              cy={inspectHand.outer.y}
              r={3.2}
              fill="var(--info)"
            />
          </g>
        ) : null}

        {/* Live Radial Sweep Hand */}
        {hasLiveClock ? (
          <g>
            <line
              x1={liveHand.inner.x}
              y1={liveHand.inner.y}
              x2={liveHand.outer.x}
              y2={liveHand.outer.y}
              stroke="var(--primary)"
              strokeWidth={1.9}
              strokeLinecap="round"
            />
            <circle
              cx={liveHand.outer.x}
              cy={liveHand.outer.y}
              r={3.4}
              fill="var(--primary)"
            />
          </g>
        ) : null}
      </svg>

      {/* Center Readout */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-10">
        <span className="text-micro font-medium text-muted-foreground/85">
          {isVi ? "Thanh khoản" : "Liquidity"}
        </span>
        <span
          className={cn(
            "font-mono text-[34px] font-semibold tracking-[-0.04em] tabular-nums leading-[1.08]",
            isClosed ? "text-muted-foreground" : "text-foreground",
          )}
        >
          {liquidityPct}
          <span className="text-base font-medium text-muted-foreground ml-0.5">%</span>
        </span>
        <span className="mt-0.5 max-w-[116px] truncate text-caption font-semibold text-primary leading-tight">
          {isClosed
            ? isVi
              ? "Đóng cửa"
              : "Closed"
            : activeLabel}
        </span>
        {inspectedMinute != null ? (
          <span className="mt-1 font-mono text-micro font-semibold text-info tabular-nums">
            {inspectUtc7}
          </span>
        ) : remainingMins != null && !isClosed ? (
          <DurationFlow
            totalMinutes={remainingMins}
            locale={isVi ? "vi" : "en"}
            className="mt-1 font-mono text-micro font-medium text-muted-foreground"
          />
        ) : null}
      </div>
    </div>
  );
}

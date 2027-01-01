"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  FlaskConicalIcon,
  GlobeIcon,
  ShieldCheckIcon,
  XIcon,
} from "lucide-react";
import type { TradingMode } from "@/lib/shell/trading-mode";
import { cn } from "@/lib/utils";

type ModeMeta = {
  id: TradingMode;
  label: string;
  labelVi: string;
  shortLabel: string;
  desc: string;
  descVi: string;
  icon: typeof ShieldCheckIcon;
  triggerClass: string;
  dotClass: string;
  textClass: string;
  accentVar: string;
  startDeg: number;
  endDeg: number;
};

const MODES: readonly ModeMeta[] = [
  {
    id: "prop",
    label: "Prop Firm",
    labelVi: "Prop Firm",
    shortLabel: "Prop",
    desc: "Prop firm account",
    descVi: "Tài khoản Prop Firm",
    icon: ShieldCheckIcon,
    triggerClass: "border-primary/40 bg-primary/10 text-primary hover:bg-primary/15",
    dotClass: "bg-primary",
    textClass: "text-primary",
    accentVar: "var(--primary)",
    startDeg: 0,
    endDeg: 32,
  },
  {
    id: "demo",
    label: "Demo",
    labelVi: "Demo",
    shortLabel: "Demo",
    desc: "Simulated account",
    descVi: "Tài khoản mô phỏng",
    icon: FlaskConicalIcon,
    triggerClass: "border-warn/45 bg-warn/10 text-warn hover:bg-warn/16",
    dotClass: "bg-warn",
    textClass: "text-warn",
    accentVar: "var(--warn)",
    startDeg: 32,
    endDeg: 64,
  },
  {
    id: "exness",
    label: "Broker API",
    labelVi: "Broker API",
    shortLabel: "API",
    desc: "Direct broker API",
    descVi: "Kết nối API sàn",
    icon: GlobeIcon,
    triggerClass: "border-sky-500/45 bg-sky-500/10 text-sky-600 dark:text-sky-400 hover:bg-sky-500/16",
    dotClass: "bg-sky-500 dark:bg-sky-400",
    textClass: "text-sky-600 dark:text-sky-400",
    accentVar: "oklch(0.72 0.13 235)",
    startDeg: 64,
    endDeg: 96,
  },
] as const;

export const TRADING_MODE_LABELS = Object.fromEntries(
  MODES.map((m) => [m.id, { label: m.label, labelVi: m.labelVi, shortLabel: m.shortLabel, desc: m.desc, descVi: m.descVi }]),
) as Record<TradingMode, Pick<ModeMeta, "label" | "labelVi" | "shortLabel" | "desc" | "descVi">>;

const HOLD_OPEN_MS = 200;
const DRAG_MOVE_PX = 14;
const DEADZONE_PX = 24;
const CANCEL_MIN_EXTRA_PX = 220;
const CANCEL_VIEWPORT_FRACTION = 0.42;
const DEFAULT_MAX_DRAG_RADIUS = 720;

export function resolveFanReleaseAction(opts: {
  openedByHold: boolean;
  movedToDrag: boolean;
  outOfRange: boolean;
  target: TradingMode | null;
}): "commit" | "close" | "keep-open" {
  // Only close/commit when the pointer actually dragged past the deadzone or cancel rim.
  if (opts.movedToDrag) {
    if (opts.outOfRange) return "close";
    if (opts.target) return "commit";
    return "close";
  }
  // A slow touchpad tap or stationary hold leaves the fan open for normal clicking.
  if (opts.openedByHold) return "keep-open";
  return "keep-open";
}
const SLICE_GAP_PX = 7;
const CORNER_R_OUTER = 14;
const CORNER_R_INNER = 7;

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function polar(cx: number, cy: number, r: number, deg: number): { x: number; y: number } {
  const rad = degToRad(deg);
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

/**
 * Generates an annular pie slice with constant parallel gap between neighboring slices
 * and smooth rounded inner & outer corners (quadratic Bezier fillets).
 */
function describeRoundedPieSlice(
  cx: number,
  cy: number,
  rIn: number,
  rOut: number,
  startDeg: number,
  endDeg: number,
  gapPx: number,
  cIn: number,
  cOut: number,
): string {
  const halfGap = gapPx / 2;
  const inPad = (Math.asin(Math.min(0.95, halfGap / rIn)) * 180) / Math.PI;
  const outPad = (Math.asin(Math.min(0.95, halfGap / rOut)) * 180) / Math.PI;

  const sOutDeg = startDeg + outPad;
  const eOutDeg = endDeg - outPad;
  const sInDeg = startDeg + inPad;
  const eInDeg = endDeg - inPad;

  const outCornerAng = (Math.min(cOut, (rOut - rIn) * 0.25) / rOut) * (180 / Math.PI);
  const inCornerAng = (Math.min(cIn, (rOut - rIn) * 0.25) / rIn) * (180 / Math.PI);
  const rcOut = Math.min(cOut, (rOut - rIn) * 0.25);
  const rcIn = Math.min(cIn, (rOut - rIn) * 0.25);

  const pOutStartArc = polar(cx, cy, rOut, sOutDeg + outCornerAng);
  const pOutEndArc = polar(cx, cy, rOut, eOutDeg - outCornerAng);
  const cOutEnd = polar(cx, cy, rOut, eOutDeg);
  const pOutEndRad = polar(cx, cy, rOut - rcOut, eOutDeg);

  const pInEndRad = polar(cx, cy, rIn + rcIn, eInDeg);
  const cInEnd = polar(cx, cy, rIn, eInDeg);
  const pInEndArc = polar(cx, cy, rIn, eInDeg - inCornerAng);

  const pInStartArc = polar(cx, cy, rIn, sInDeg + inCornerAng);
  const cInStart = polar(cx, cy, rIn, sInDeg);
  const pInStartRad = polar(cx, cy, rIn + rcIn, sInDeg);

  const pOutStartRad = polar(cx, cy, rOut - rcOut, sOutDeg);
  const cOutStart = polar(cx, cy, rOut, sOutDeg);

  const largeOuter = Math.abs(eOutDeg - sOutDeg - outCornerAng * 2) > 180 ? 1 : 0;
  const largeInner = Math.abs(eInDeg - sInDeg - inCornerAng * 2) > 180 ? 1 : 0;

  return [
    `M ${pOutStartArc.x.toFixed(2)} ${pOutStartArc.y.toFixed(2)}`,
    `A ${rOut} ${rOut} 0 ${largeOuter} 1 ${pOutEndArc.x.toFixed(2)} ${pOutEndArc.y.toFixed(2)}`,
    `Q ${cOutEnd.x.toFixed(2)} ${cOutEnd.y.toFixed(2)} ${pOutEndRad.x.toFixed(2)} ${pOutEndRad.y.toFixed(2)}`,
    `L ${pInEndRad.x.toFixed(2)} ${pInEndRad.y.toFixed(2)}`,
    `Q ${cInEnd.x.toFixed(2)} ${cInEnd.y.toFixed(2)} ${pInEndArc.x.toFixed(2)} ${pInEndArc.y.toFixed(2)}`,
    `A ${rIn} ${rIn} 0 ${largeInner} 0 ${pInStartArc.x.toFixed(2)} ${pInStartArc.y.toFixed(2)}`,
    `Q ${cInStart.x.toFixed(2)} ${cInStart.y.toFixed(2)} ${pInStartRad.x.toFixed(2)} ${pInStartRad.y.toFixed(2)}`,
    `L ${pOutStartRad.x.toFixed(2)} ${pOutStartRad.y.toFixed(2)}`,
    `Q ${cOutStart.x.toFixed(2)} ${cOutStart.y.toFixed(2)} ${pOutStartArc.x.toFixed(2)} ${pOutStartArc.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

export function resolveFanModeFromVector(
  dx: number,
  dy: number,
  maxRadius: number = DEFAULT_MAX_DRAG_RADIUS,
): TradingMode | null {
  const dist = Math.hypot(dx, dy);
  if (dist < DEADZONE_PX || dist > maxRadius) return null;
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (deg < -45 || deg > 135) return null;
  if (deg < 32) return "prop";
  if (deg < 64) return "demo";
  return "exness";
}

export type ModeSwitcherProps = {
  mode: TradingMode;
  isVi: boolean;
  onSelect: (next: TradingMode) => void;
  className?: string;
};

/**
 * Rounded non-overlapping Pie-Fan workspace switcher.
 * - Anchors right on the starting button (hinge = button's left center, zero gap).
 * - 3 equal 32° rounded annular pie slices separated by a uniform 7px parallel gap.
 * - Zero overlap, zero sharp corners, radial icon + text strictly inside each slice.
 */
export function ModeSwitcher({ mode, isVi, onSelect, className }: ModeSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [hoveredMode, setHoveredMode] = useState<TradingMode | null>(null);
  const [pointerAngle, setPointerAngle] = useState<number | null>(null);
  const [isDragCancelled, setIsDragCancelled] = useState(false);
  const [geom, setGeom] = useState({
    hingeX: 170,
    hingeY: 22,
    innerR: 48,
    outerR: 204,
  });

  const prefersReducedMotion = useReducedMotion();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const hingeRef = useRef({ x: 170, y: 22, maxDragR: DEFAULT_MAX_DRAG_RADIUS });

  const dragRef = useRef<{
    active: boolean;
    openedByHold: boolean;
    movedToDrag: boolean;
    enteredSlice: boolean;
    outOfRange: boolean;
    startX: number;
    startY: number;
    timer: number | null;
    hover: TradingMode | null;
  }>({
    active: false,
    openedByHold: false,
    movedToDrag: false,
    enteredSlice: false,
    outOfRange: false,
    startX: 0,
    startY: 0,
    timer: null,
    hover: null,
  });
  const suppressClickRef = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const current = MODES.find((m) => m.id === mode) ?? MODES[0];
  const CurrentIcon = current.icon;

  const measureAnchor = useCallback(() => {
    const el = triggerRef.current;
    if (!el || typeof window === "undefined") return;
    const rect = el.getBoundingClientRect();
    const isNarrow = window.innerWidth < 480;
    const outerR = isNarrow ? 182 : 208;
    const innerR = isNarrow ? 32 : 34;
    const closeHalf = isNarrow ? 23 : 25;
    // Keep hinge on the starting button while leaving room so the larger X cap never clips top/left.
    const hingeX = Math.min(Math.max(closeHalf + 4, rect.left + 16), Math.max(closeHalf + 4, window.innerWidth - outerR - 24));
    const hingeY = Math.min(Math.max(rect.top + rect.height / 2, closeHalf + 4), Math.max(closeHalf + 4, window.innerHeight - outerR - 24));
    const diag = Math.hypot(window.innerWidth, window.innerHeight);
    const maxDragR = Math.max(outerR + CANCEL_MIN_EXTRA_PX, Math.round(diag * CANCEL_VIEWPORT_FRACTION));
    hingeRef.current = { x: hingeX, y: hingeY, maxDragR };
    setGeom({ hingeX, hingeY, innerR, outerR });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    measureAnchor();
    const onResize = () => measureAnchor();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
    };
  }, [open, measureAnchor]);

  const closeFan = useCallback(() => {
    setOpen(false);
    setHoveredMode(null);
    setPointerAngle(null);
    setIsDragCancelled(false);
  }, []);

  const commitMode = useCallback(
    (next: TradingMode) => {
      closeFan();
      if (next !== mode) {
        onSelect(next);
      }
      triggerRef.current?.focus();
    },
    [closeFan, mode, onSelect],
  );

  const clearTimer = () => {
    if (dragRef.current.timer != null) {
      window.clearTimeout(dragRef.current.timer);
      dragRef.current.timer = null;
    }
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const ds = dragRef.current;
      if (!ds.active) return;
      const travel = Math.hypot(e.clientX - ds.startX, e.clientY - ds.startY);
      const dragThreshold = e.pointerType === "touch" ? DRAG_MOVE_PX + 4 : DRAG_MOVE_PX;
      if (!ds.movedToDrag && travel >= dragThreshold) {
        clearTimer();
        measureAnchor();
        ds.movedToDrag = true;
        setOpen(true);
      }
      if (ds.movedToDrag || ds.openedByHold) {
        const dx = e.clientX - hingeRef.current.x;
        const dy = e.clientY - hingeRef.current.y;
        const dist = Math.hypot(dx, dy);
        const outOfRange = dist > hingeRef.current.maxDragR;
        const hit = resolveFanModeFromVector(dx, dy, hingeRef.current.maxDragR);
        if (hit) ds.enteredSlice = true;
        ds.outOfRange = outOfRange;
        ds.hover = hit;
        setHoveredMode(hit);
        setIsDragCancelled(outOfRange);
        if (!outOfRange && dist >= DEADZONE_PX) {
          const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
          setPointerAngle(Math.max(0, Math.min(96, deg)));
        } else {
          setPointerAngle(null);
        }
      }
    };

    const onUp = () => {
      const ds = dragRef.current;
      if (!ds.active) return;
      clearTimer();
      const { openedByHold, movedToDrag, enteredSlice, outOfRange, hover } = ds;
      ds.active = false;
      ds.openedByHold = false;
      ds.movedToDrag = false;
      ds.enteredSlice = false;
      ds.outOfRange = false;
      ds.hover = null;
      setPointerAngle(null);
      setIsDragCancelled(false);

      if (openedByHold || movedToDrag) {
        // Suppress the trailing click event emitted right after pointerup on mouse/touchpad.
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 250);

        const action = resolveFanReleaseAction({
          openedByHold,
          movedToDrag: (movedToDrag || openedByHold) && (enteredSlice || outOfRange),
          outOfRange,
          target: hover,
        });
        if (action === "commit" && hover) {
          commitMode(hover);
        } else if (action === "close") {
          closeFan();
        }
        // "keep-open" leaves the fan open so touchpad taps & stationary holds work smoothly.
      }
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      clearTimer();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [closeFan, commitMode, measureAnchor]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeFan();
        triggerRef.current?.focus();
      } else if (e.key === "1") {
        e.preventDefault();
        commitMode("prop");
      } else if (e.key === "2") {
        e.preventDefault();
        commitMode("demo");
      } else if (e.key === "3") {
        e.preventDefault();
        commitMode("exness");
      } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault();
        const curIdx = MODES.findIndex((m) => m.id === (hoveredMode ?? mode));
        setHoveredMode(MODES[(curIdx + 1) % MODES.length].id);
      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        const curIdx = MODES.findIndex((m) => m.id === (hoveredMode ?? mode));
        setHoveredMode(MODES[(curIdx - 1 + MODES.length) % MODES.length].id);
      } else if (e.key === "Enter" && hoveredMode) {
        e.preventDefault();
        commitMode(hoveredMode);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, hoveredMode, mode, closeFan, commitMode]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (open || e.button !== 0) return;
    clearTimer();
    measureAnchor();
    dragRef.current = {
      active: true,
      openedByHold: false,
      movedToDrag: false,
      enteredSlice: false,
      outOfRange: false,
      startX: e.clientX,
      startY: e.clientY,
      hover: null,
      timer: window.setTimeout(() => {
        if (!dragRef.current.active) return;
        dragRef.current.openedByHold = true;
        setHoveredMode(mode);
        setOpen(true);
      }, HOLD_OPEN_MS),
    };
  };

  const handleClick = () => {
    if (suppressClickRef.current) return;
    if (open) {
      closeFan();
    } else {
      measureAnchor();
      setHoveredMode(mode);
      setOpen(true);
    }
  };

  const { hingeX, hingeY, innerR, outerR } = geom;
  const activeModeMeta = MODES.find((m) => m.id === (hoveredMode ?? mode)) ?? current;
  const textR = innerR + (outerR - innerR) * 0.56;
  const iconR = innerR + 18;
  const closeSize = Math.max(40, (innerR - 9) * 2);
  const closeHalf = closeSize / 2;
  const beadR = outerR + 14;
  const beadPt = pointerAngle != null ? polar(0, 0, beadR, pointerAngle) : null;
  const arcStart = polar(0, 0, beadR, 2);
  const arcEnd = polar(0, 0, beadR, 94);

  const fanOverlay =
    mounted && typeof document !== "undefined"
      ? createPortal(
          <AnimatePresence>
            {open ? (
              <div
                id={panelId}
                role="menu"
                aria-label={isVi ? "Chuyển chế độ giao dịch" : "Trading mode switcher"}
                className="fixed inset-0 z-[120]"
              >
                <motion.button
                  type="button"
                  tabIndex={-1}
                  aria-label={isVi ? "Đóng bộ chuyển chế độ" : "Close mode switcher"}
                  onClick={closeFan}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.14 }}
                  className="fixed inset-0 bg-black/38 dark:bg-black/60 cursor-default"
                />

                {/* Pie fan anchored straight at the starting button's rivet */}
                <div
                  className="fixed pointer-events-none select-none"
                  style={{ left: hingeX, top: hingeY }}
                >
                  <svg
                    width={1}
                    height={1}
                    className="overflow-visible pointer-events-none"
                  >
                    {/* Subtle rounded orbital guide arc */}
                    <motion.path
                      d={`M ${arcStart.x.toFixed(1)} ${arcStart.y.toFixed(1)} A ${beadR} ${beadR} 0 0 1 ${arcEnd.x.toFixed(1)} ${arcEnd.y.toFixed(1)}`}
                      fill="none"
                      stroke="var(--foreground)"
                      strokeOpacity={0.18}
                      strokeWidth={1.4}
                      strokeLinecap="round"
                      strokeDasharray="3 6"
                      initial={prefersReducedMotion ? { pathLength: 1 } : { pathLength: 0, opacity: 0 }}
                      animate={{ pathLength: 1, opacity: 1 }}
                      exit={{ pathLength: 0, opacity: 0 }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: "easeOut" }}
                    />

                    {/* 3 non-overlapping rounded annular pie slices */}
                    {MODES.map((item, idx) => {
                      const isSelected = item.id === mode;
                      const isHighlighted = item.id === hoveredMode;
                      const rOut = isHighlighted ? outerR + 8 : outerR;
                      const d = describeRoundedPieSlice(
                        0,
                        0,
                        innerR,
                        rOut,
                        item.startDeg,
                        item.endDeg,
                        SLICE_GAP_PX,
                        CORNER_R_INNER,
                        CORNER_R_OUTER,
                      );
                      const mid = (item.startDeg + item.endDeg) / 2;
                      const txtPt = polar(0, 0, textR + (isHighlighted ? 5 : 0), mid);
                      const dotPt = polar(0, 0, iconR, mid);

                      return (
                        <motion.g
                          key={item.id}
                          initial={
                            prefersReducedMotion
                              ? { opacity: 1 }
                              : { scale: 0.45, opacity: 0 }
                          }
                          animate={{ scale: 1, opacity: 1 }}
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { scale: 0.55, opacity: 0 }
                          }
                          transition={
                            prefersReducedMotion
                              ? { duration: 0.08 }
                              : {
                                  type: "spring",
                                  stiffness: 460,
                                  damping: 30,
                                  delay: idx * 0.03,
                                }
                          }
                          style={{ transformOrigin: "0px 0px", cursor: "pointer" }}
                          className="pointer-events-auto"
                          role="menuitem"
                          aria-label={`${item.label} — ${isVi ? item.descVi : item.desc}`}
                          data-mode-option={item.id}
                          data-drag-highlighted={isHighlighted ? "" : undefined}
                          onPointerEnter={() => setHoveredMode(item.id)}
                          onPointerLeave={() => setHoveredMode(null)}
                          onClick={() => commitMode(item.id)}
                        >
                          <path
                            d={d}
                            fill={
                              isHighlighted
                                ? `color-mix(in oklab, ${item.accentVar} 24%, var(--popover))`
                                : isSelected
                                  ? `color-mix(in oklab, ${item.accentVar} 14%, var(--popover))`
                                  : "var(--popover)"
                            }
                            fillOpacity={0.96}
                            stroke={
                              isHighlighted || isSelected
                                ? item.accentVar
                                : "var(--border-strong)"
                            }
                            strokeOpacity={isHighlighted ? 1 : isSelected ? 0.65 : 0.75}
                            strokeWidth={isHighlighted ? 1.8 : 1.1}
                            style={{
                              transition:
                                "fill 140ms ease, stroke 140ms ease, stroke-opacity 140ms ease",
                            }}
                          />

                          {/* Inner rounded jewel dot */}
                          <circle
                            cx={dotPt.x}
                            cy={dotPt.y}
                            r={isSelected ? 4 : 2.5}
                            fill={isSelected || isHighlighted ? item.accentVar : "var(--muted-foreground)"}
                            fillOpacity={isSelected || isHighlighted ? 1 : 0.4}
                          />

                          {/* Single crisp radial label strictly inside slice */}
                          <g transform={`translate(${txtPt.x.toFixed(2)}, ${txtPt.y.toFixed(2)}) rotate(${mid.toFixed(2)})`}>
                            <text
                              x={0}
                              y={0}
                              textAnchor="middle"
                              dominantBaseline="middle"
                              textRendering="geometricPrecision"
                              fill={isSelected || isHighlighted ? item.accentVar : "var(--foreground)"}
                              fontSize="14"
                              fontWeight={isSelected || isHighlighted ? "700" : "600"}
                              style={{ letterSpacing: "-0.015em" }}
                            >
                              {isVi ? item.labelVi : item.label}
                            </text>
                          </g>
                        </motion.g>
                      );
                    })}

                    {/* Drag indicator bead on the outer guide arc */}
                    {beadPt ? (
                      <circle
                        cx={beadPt.x}
                        cy={beadPt.y}
                        r={5}
                        fill={activeModeMeta.accentVar}
                        stroke="var(--popover)"
                        strokeWidth={2}
                      />
                    ) : null}
                  </svg>

                  {/* Pivot close button sitting RIGHT ON the original button's starting point */}
                  <motion.button
                    type="button"
                    onClick={closeFan}
                    aria-label={isVi ? "Thu gọn bộ chuyển chế độ" : "Collapse mode switcher"}
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.6, opacity: 0 }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.14 }}
                    style={{
                      left: -closeHalf,
                      top: -closeHalf,
                      width: closeSize,
                      height: closeSize,
                      borderColor: isDragCancelled ? "var(--destructive)" : activeModeMeta.accentVar,
                    }}
                    className={cn(
                      "pointer-events-auto absolute z-40 flex items-center justify-center rounded-full border-[1.5px] bg-popover text-foreground shadow-md hover:bg-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                      isDragCancelled && "bg-destructive/15 text-destructive",
                    )}
                  >
                    <XIcon className="size-[18px]" />
                  </motion.button>
                </div>
              </div>
            ) : null}
          </AnimatePresence>,
          document.body,
        )
      : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-slot="terminal-mode-switch"
        data-trading-mode={mode}
        data-gate-demo={mode === "demo" ? "" : undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={
          isVi
            ? `Chế độ giao dịch: ${current.labelVi}. Nhấn hoặc giữ kéo để chuyển chế độ`
            : `Trading mode: ${current.label}. Click or hold and drag to switch mode`
        }
        title={
          isVi
            ? "Nhấn để mở hoặc giữ kéo để chuyển nhanh chế độ giao dịch"
            : "Click to open or hold and drag to switch trading modes"
        }
        onPointerDown={handlePointerDown}
        onClick={handleClick}
        className={cn(
          "group inline-flex h-7 md:h-6 pointer-fine:h-[1.375rem] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2 text-micro font-semibold leading-none select-none touch-manipulation transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
          current.triggerClass,
          open && "opacity-0",
          className,
        )}
      >
        {/* Mini rounded pie-fan icon glyph */}
        <svg
          viewBox="0 0 14 14"
          className="size-3 shrink-0 opacity-90 transition-transform duration-200 group-hover:rotate-12"
          aria-hidden="true"
        >
          <path d="M 3 11 L 3 4.5 A 6.5 6.5 0 0 1 6 5.2 L 4.5 11 Z" fill="currentColor" fillOpacity="0.4" />
          <path d="M 5.4 11 L 7.2 5.7 A 6.5 6.5 0 0 1 9.6 7.4 L 5.8 11 Z" fill="currentColor" fillOpacity="0.7" />
          <path d="M 6.4 11 L 10.3 8.4 A 6.5 6.5 0 0 1 11 11 Z" fill="currentColor" fillOpacity="0.95" />
        </svg>
        <CurrentIcon className="size-3 shrink-0" />
        <span className="max-sm:hidden">{isVi ? current.labelVi : current.label}</span>
        <span className="sm:hidden">{current.shortLabel}</span>
      </button>
      {fanOverlay}
    </>
  );
}

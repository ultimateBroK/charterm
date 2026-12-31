"use client";

import type { CSSProperties, ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

/** Shared deceleration curve matching PanelUI Tabs (zero bounce). */
export const TOOL_EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Shared concentric border-radius hierarchy for chat tool UIs:
 * - outer timeline (`aui_chain-of-thought`): rounded-2xl
 * - panel cards / tables / hero blocks: rounded-xl
 * - nested rows / metric cells / sub-cards: rounded-lg
 * - compact tags / badges / side pills: rounded-md
 * - progress bars / sliding tab pills: rounded-full
 */
export const TOOL_RADIUS = {
  shell: "rounded-2xl",
  card: "rounded-xl",
  subcard: "rounded-lg",
  chip: "rounded-md",
  pill: "rounded-full",
} as const;

const BAR_KEYFRAMES =
  "@keyframes charterm-bar-grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}" +
  ".charterm-bar-grow{animation:charterm-bar-grow 520ms cubic-bezier(0.22,1,0.36,1) both}" +
  "@media (prefers-reduced-motion:reduce){.charterm-bar-grow{animation:none}}";

export function ToolBarStyles() {
  return (
    <style href="charterm-tool-bars" precedence="low">
      {BAR_KEYFRAMES}
    </style>
  );
}

export function ToolReveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();
  if (reduced) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay, ease: TOOL_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function ToolStaggerRow({
  children,
  index,
  className,
}: {
  children: ReactNode;
  index: number;
  className?: string;
}) {
  const reduced = useReducedMotion();
  if (reduced) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.24,
        delay: Math.min(index * 0.03, 0.22),
        ease: TOOL_EASE,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function ToolAnimatedBar({
  pct,
  delay = 0.06,
  className,
  trackClassName,
}: {
  pct: number;
  delay?: number;
  className?: string;
  trackClassName?: string;
}) {
  const clamped = Math.min(100, Math.max(0, Number.isFinite(pct) ? pct : 0));
  return (
    <div
      className={cn(
        "h-1.5 w-full overflow-hidden rounded-full bg-muted/70 dark:bg-white/[0.08]",
        trackClassName,
      )}
    >
      <ToolBarStyles />
      <div
        className={cn("charterm-bar-grow h-full origin-left rounded-full", className)}
        style={{ width: `${clamped}%`, animationDelay: `${Math.round(delay * 1000)}ms` } as CSSProperties}
      />
    </div>
  );
}

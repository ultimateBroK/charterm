"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export interface DockViewTransitionProps {
  viewKey: string;
  children: ReactNode;
  className?: string;
}

/**
 * Single-pass GPU-composited settle when switching between Deck and Table
 * views inside TerminalBottomDock tabs (mounts new view immediately on frame 0
 * so height measurement & resize glide happen in one smooth pass).
 */
export function DockViewTransition({
  viewKey,
  children,
  className,
}: DockViewTransitionProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      key={viewKey}
      data-view-mode={viewKey}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : { duration: 0.14, ease: [0.22, 1, 0.36, 1] }
      }
      className={cn(
        "flex-1 min-h-0 flex flex-col overflow-hidden [contain:layout_style_paint]",
        className,
      )}
    >
      {children}
    </motion.div>
  );
}

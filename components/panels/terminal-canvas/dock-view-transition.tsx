"use client";

import type { ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export interface DockViewTransitionProps {
  viewKey: string;
  children: ReactNode;
  className?: string;
}

/**
 * GPU-composited crossfade & subtle vertical settle when switching between
 * Deck and Table views inside TerminalBottomDock tabs.
 */
export function DockViewTransition({
  viewKey,
  children,
  className,
}: DockViewTransitionProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence initial={false} mode="wait">
      <motion.div
        key={viewKey}
        data-view-mode={viewKey}
        initial={prefersReducedMotion ? false : { opacity: 0, y: 6, scale: 0.992 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.995 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
        }
        className={cn(
          "flex-1 min-h-0 flex flex-col overflow-hidden [contain:layout_style_paint]",
          className,
        )}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

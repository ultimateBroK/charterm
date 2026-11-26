"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * GPU-composited icon morph: crossfades between two icon states using only
 * transform + opacity (zero blur filter, zero JS RAF loop).
 */
function IconMorph({
  active,
  iconOn,
  iconOff,
  className,
}: {
  active: boolean
  iconOn: React.ReactNode
  iconOff: React.ReactNode
  className?: string
}) {
  return (
    <span
      className={cn(
        "inline-grid place-items-center [&>span]:col-start-1 [&>span]:row-start-1",
        className
      )}
    >
      <span
        aria-hidden={!active}
        className={cn(
          "inline-flex transition-[transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-[transform,opacity]",
          active
            ? "opacity-100 scale-100 rotate-0"
            : "opacity-0 scale-75 -rotate-12 pointer-events-none"
        )}
      >
        {iconOn}
      </span>
      <span
        aria-hidden={active}
        className={cn(
          "inline-flex transition-[transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-[transform,opacity]",
          !active
            ? "opacity-100 scale-100 rotate-0"
            : "opacity-0 scale-75 rotate-12 pointer-events-none"
        )}
      >
        {iconOff}
      </span>
    </span>
  )
}

export { IconMorph }

"use client"

import * as React from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"

import { ARC_BLUR, ARC_DURATION, ARC_EASE, ARC_SPRING } from "@/lib/motion"
import { cn } from "@/lib/utils"

/**
 * Arc-style icon morph: crossfades between two icon states with a small
 * scale + blur pop (snappy spring). Stack both icons in one grid cell so
 * size never jumps mid-transition.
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
  const reduced = useReducedMotion()

  return (
    <span
      className={cn(
        "inline-grid place-items-center [&>span]:col-start-1 [&>span]:row-start-1",
        className
      )}
    >
      <AnimatePresence initial={false}>
        <motion.span
          key={active ? "on" : "off"}
          className="inline-flex"
          initial={
            reduced
              ? { opacity: 0 }
              : { opacity: 0, scale: 0.6, filter: `blur(${ARC_BLUR.soft}px)` }
          }
          animate={
            reduced
              ? { opacity: 1 }
              : { opacity: 1, scale: 1, filter: "blur(0px)" }
          }
          exit={
            reduced
              ? {
                  opacity: 0,
                  transition: { duration: ARC_DURATION.instant },
                }
              : {
                  opacity: 0,
                  scale: 0.6,
                  filter: `blur(${ARC_BLUR.subtle}px)`,
                  transition: {
                    duration: ARC_DURATION.instant,
                    ease: ARC_EASE.exit,
                  },
                }
          }
          transition={reduced ? { duration: 0.1 } : ARC_SPRING.snappy}
        >
          {active ? iconOn : iconOff}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

export { IconMorph }

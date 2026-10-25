"use client"

import * as React from "react"
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react"

import { ARC_SPRING } from "@/lib/motion"
import { cn } from "@/lib/utils"

const FINANCIAL_SNAPPY = { type: "spring", visualDuration: 0.15, bounce: 0 } as const

function formatValue(
  latest: number,
  decimals: number,
  minDecimals?: number,
  maxDecimals?: number,
  prefix = "",
  suffix = "",
  signDisplay?: Intl.NumberFormatOptions["signDisplay"]
): string {
  let val = latest
  if (Math.abs(val) < Math.pow(10, -(maxDecimals ?? decimals)) / 2) {
    val = 0
  }
  return `${prefix}${val.toLocaleString(undefined, {
    minimumFractionDigits: minDecimals ?? decimals,
    maximumFractionDigits: maxDecimals ?? decimals,
    signDisplay,
  })}${suffix}`
}

/**
 * Arc-style animated counter: springs to the new value and renders the
 * in-flight number without re-rendering (MotionValue as child text).
 */
function AnimatedCounter({
  value,
  decimals = 2,
  minDecimals,
  maxDecimals,
  prefix = "",
  suffix = "",
  signDisplay,
  springPreset = "snappy",
  className,
}: {
  value: number
  decimals?: number
  minDecimals?: number
  maxDecimals?: number
  prefix?: string
  suffix?: string
  signDisplay?: Intl.NumberFormatOptions["signDisplay"]
  springPreset?: "snappy" | "smooth" | "none"
  className?: string
}) {
  const reduced = useReducedMotion()
  const motionValue = useMotionValue(value)
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  const text = useTransform(motionValue, (latest) =>
    formatValue(latest, decimals, minDecimals, maxDecimals, prefix, suffix, signDisplay)
  )

  React.useEffect(() => {
    if (reduced || springPreset === "none") {
      motionValue.jump(value)
      return
    }
    const current = motionValue.get()
    const epsilon = Math.pow(10, -(maxDecimals ?? decimals))
    if (Math.abs(current - value) <= epsilon) {
      motionValue.jump(value)
      return
    }
    const spring = springPreset === "smooth" ? ARC_SPRING.smooth : FINANCIAL_SNAPPY
    const controls = animate(motionValue, value, spring)
    return () => controls.stop()
  }, [value, reduced, motionValue, springPreset, decimals, maxDecimals])

  return (
    <motion.span className={cn("tabular-nums", className)}>
      {mounted ? text : formatValue(value, decimals, minDecimals, maxDecimals, prefix, suffix, signDisplay)}
    </motion.span>
  )
}

export { AnimatedCounter }

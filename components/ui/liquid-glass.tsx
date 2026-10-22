"use client";

import * as React from "react";
import { Vaso, type VasoProps } from "vaso";
import { cn } from "@/lib/utils";

export type LiquidGlassVariant = "card" | "hud" | "chip" | "elevated" | "subtle";

export interface LiquidGlassPresetConfig {
  depth: number;
  blur: number;
  specular: number | false;
  dispersion: number | false;
  defaultClassName: string;
}

export const LIQUID_GLASS_PRESETS: Record<LiquidGlassVariant, LiquidGlassPresetConfig> = {
  card: {
    depth: 0.12,
    blur: 0.4,
    specular: false,
    dispersion: 0.1,
    defaultClassName: "bg-card/50 dark:bg-card/30 text-card-foreground rounded-2xl border border-black/7 dark:border-white/[0.08] shadow-[var(--glass-shadow)] transition-all duration-300 [&>*:not([data-vaso]):not(svg)]:relative [&>*:not([data-vaso]):not(svg)]:z-[1]",
  },
  hud: {
    depth: 0.1,
    blur: 0.35,
    specular: false,
    dispersion: 0.08,
    defaultClassName: "bg-card/65 dark:bg-card/40 text-foreground rounded-2xl border border-black/7 dark:border-white/[0.08] shadow-[var(--glass-shadow)] transition-all duration-300 [&>*:not([data-vaso]):not(svg)]:relative [&>*:not([data-vaso]):not(svg)]:z-[1]",
  },
  chip: {
    depth: 0.15,
    blur: 0.25,
    specular: false,
    dispersion: 0.1,
    defaultClassName: "bg-card/40 dark:bg-card/25 text-foreground rounded-full border border-black/7 dark:border-white/[0.08] [&>*:not([data-vaso]):not(svg)]:relative [&>*:not([data-vaso]):not(svg)]:z-[1]",
  },
  elevated: {
    depth: 0.15,
    blur: 0.8,
    specular: false,
    dispersion: 0.1,
    defaultClassName: "bg-popover/85 dark:bg-popover/75 text-popover-foreground rounded-3xl border border-black/8 dark:border-white/[0.1] shadow-[var(--glass-shadow-elevated)] transition-all duration-300 [&>*:not([data-vaso]):not(svg)]:relative [&>*:not([data-vaso]):not(svg)]:z-[1]",
  },
  subtle: {
    depth: 0.08,
    blur: 0.25,
    specular: false,
    dispersion: false,
    defaultClassName: "bg-card/30 dark:bg-card/15 text-foreground rounded-xl border border-black/5 dark:border-white/[0.06] [&>*:not([data-vaso]):not(svg)]:relative [&>*:not([data-vaso]):not(svg)]:z-[1]",
  },
};

export interface LiquidGlassProps extends Omit<VasoProps, "radius"> {
  variant?: LiquidGlassVariant;
  radius?: number | string;
}

export function LiquidGlass({
  variant = "card",
  depth,
  blur,
  specular,
  dispersion,
  radius,
  className,
  children,
  ...props
}: LiquidGlassProps) {
  const preset = LIQUID_GLASS_PRESETS[variant] ?? LIQUID_GLASS_PRESETS.card;

  const parsedRadius =
    typeof radius === "number"
      ? radius
      : typeof radius === "string"
      ? parseFloat(radius) || undefined
      : undefined;

  return (
    <Vaso
      depth={depth ?? preset.depth}
      blur={blur ?? preset.blur}
      specular={specular !== undefined ? specular : preset.specular}
      dispersion={dispersion !== undefined ? dispersion : preset.dispersion}
      radius={parsedRadius}
      className={cn(preset.defaultClassName, className)}
      {...props}
    >
      {children}
    </Vaso>
  );
}

export const LiquidGlassCard = LiquidGlass;
export const LiquidGlassPanel = LiquidGlass;

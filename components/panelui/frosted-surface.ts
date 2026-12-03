import type { VariantProps } from "tailwind-variants";
import { tv } from "@/lib/utils";

/** Translucent frosted fill + blur without border/shadow (for ring-framed popups like NavigationMenu). */
export const FROSTED_GLASS_FILL =
  "bg-card/86 dark:bg-popover/86 backdrop-blur-2xl backdrop-saturate-150";

/** Primary floating windows: Dialog (plain), Sheet, Command.Dialog, Inspector, fullscreen overlays. */
export const FROSTED_WINDOW_SURFACE =
  "border border-border-strong/80 bg-card/86 dark:bg-popover/86 text-popover-foreground backdrop-blur-2xl backdrop-saturate-150 shadow-[var(--window-frosted-shadow)]";

/** Two-layer concentric Dialog (inset) & AlertDialog outer shell (carries the single backdrop-blur layer). */
export const FROSTED_INSET_SHELL_SURFACE =
  "bg-[color-mix(in_oklab,var(--card)_84%,black_5%)] dark:bg-[color-mix(in_oklab,var(--popover)_84%,black_14%)] text-popover-foreground backdrop-blur-2xl backdrop-saturate-150 ring-1 ring-border-strong/75 dark:ring-white/[0.12] shadow-[var(--window-frosted-shadow)]";

/** Inner panel sitting inside FROSTED_INSET_SHELL_SURFACE (slightly denser, no nested backdrop-blur glitch). */
export const FROSTED_INSET_PANEL_SURFACE =
  "bg-card/90 dark:bg-card/88 ring-1 ring-border/70 dark:ring-white/[0.08] shadow-xs";

/** Floating popups: Popover, HoverCard, Menu, Select, Combobox, Toast, Usage, Avatar, context menus. */
export const FROSTED_POPOVER_SURFACE =
  "border border-border-strong/75 bg-card/84 dark:bg-popover/84 text-popover-foreground backdrop-blur-xl backdrop-saturate-150 shadow-[var(--popover-frosted-shadow)]";

/** Lightweight floating readouts & chart tooltips: Tooltip (outline/shortcut/rich), chart/gauge tooltips. */
export const FROSTED_TOOLTIP_SURFACE =
  "border border-border-strong/70 bg-card/86 dark:bg-popover/84 text-popover-foreground backdrop-blur-md backdrop-saturate-150 shadow-[var(--btn-frosted-shadow)]";

/** Header/tab/footer chrome band inside frosted windows. */
export const FROSTED_PANEL_CHROME = "bg-card/55 dark:bg-card/55";

/** Uniform static inner card inside frosted windows (clears nested blur/shadows). */
export const FROSTED_PANEL_CARD =
  "border border-border/85 bg-card/92 dark:bg-card/90 text-foreground backdrop-blur-none shadow-none";

/** Uniform interactive inner card inside frosted windows (clears Button outline dark:bg-input/30 and blur). */
export const FROSTED_PANEL_CARD_INTERACTIVE =
  "border border-border/85 bg-card/92 dark:bg-card/90 text-foreground backdrop-blur-none shadow-none hover:not-disabled:border-border-strong hover:not-disabled:bg-accent/85 dark:hover:not-disabled:bg-accent/85";

/** Uniform active primary inner card inside frosted windows. */
export const FROSTED_PANEL_CARD_ACTIVE =
  "border border-primary/50 bg-[color-mix(in_oklab,var(--primary)_11%,var(--card))] dark:bg-[color-mix(in_oklab,var(--primary)_14%,var(--card))] text-foreground backdrop-blur-none shadow-none ring-1 ring-primary/25 hover:not-disabled:bg-[color-mix(in_oklab,var(--primary)_15%,var(--card))] dark:hover:not-disabled:bg-[color-mix(in_oklab,var(--primary)_18%,var(--card))]";

/** Uniform active bull-tinted inner card inside frosted windows. */
export const FROSTED_PANEL_CARD_BULL_ACTIVE =
  "border border-bull/45 bg-[color-mix(in_oklab,var(--bull)_11%,var(--card))] dark:bg-[color-mix(in_oklab,var(--bull)_14%,var(--card))] text-foreground backdrop-blur-none shadow-none ring-1 ring-bull/25 hover:not-disabled:bg-[color-mix(in_oklab,var(--bull)_15%,var(--card))] dark:hover:not-disabled:bg-[color-mix(in_oklab,var(--bull)_18%,var(--card))]";

/** Uniform subtly-tinted inner banner/card inside frosted windows. */
export const FROSTED_PANEL_CARD_TINTED =
  "border border-primary/30 bg-[color-mix(in_oklab,var(--primary)_7%,var(--card))] dark:bg-[color-mix(in_oklab,var(--primary)_9%,var(--card))] text-foreground backdrop-blur-none shadow-none";

/** Uniform option chip/button inside frosted windows. */
export const FROSTED_PANEL_CHIP =
  "border border-border bg-muted/80 dark:bg-muted/85 text-muted-foreground backdrop-blur-none shadow-none hover:not-disabled:bg-accent/80 dark:hover:not-disabled:bg-accent/80 hover:not-disabled:text-foreground";

/** Uniform active option chip/button inside frosted windows. */
export const FROSTED_PANEL_CHIP_ACTIVE =
  "border border-primary/50 bg-[color-mix(in_oklab,var(--primary)_14%,var(--card))] dark:bg-[color-mix(in_oklab,var(--primary)_16%,var(--card))] text-primary font-bold backdrop-blur-none shadow-none hover:not-disabled:bg-[color-mix(in_oklab,var(--primary)_18%,var(--card))] dark:hover:not-disabled:bg-[color-mix(in_oklab,var(--primary)_20%,var(--card))]";

/** CSS variable tokens for PanelUI ts-chart library tooltips (AreaChart, BarChart, MirrorAreaChart). */
export const FROSTED_TS_CHART_TOOLTIP_VARS =
  "[--ts-chart-tooltip-background:color-mix(in_oklab,var(--card)_80%,transparent)] dark:[--ts-chart-tooltip-background:color-mix(in_oklab,var(--popover)_76%,transparent)] [--ts-chart-tooltip-border-radius:var(--radius-xl)] [--ts-chart-tooltip-border:1px_solid_color-mix(in_oklab,var(--border-strong)_70%,transparent)] [--ts-chart-tooltip-color:var(--popover-foreground)] [--ts-chart-tooltip-shadow:var(--btn-frosted-shadow)] [&_.ts-chart-tooltip]:backdrop-blur-md [&_.ts-chart-tooltip]:backdrop-saturate-150";

export const frostedSurfaceVariants = tv({
  variants: {
    tier: {
      window: FROSTED_WINDOW_SURFACE,
      popover: FROSTED_POPOVER_SURFACE,
      tooltip: FROSTED_TOOLTIP_SURFACE,
      fill: FROSTED_GLASS_FILL,
      insetShell: FROSTED_INSET_SHELL_SURFACE,
      insetPanel: FROSTED_INSET_PANEL_SURFACE,
      panelChrome: FROSTED_PANEL_CHROME,
      panelCard: FROSTED_PANEL_CARD,
      panelCardInteractive: FROSTED_PANEL_CARD_INTERACTIVE,
      panelCardActive: FROSTED_PANEL_CARD_ACTIVE,
      panelCardTinted: FROSTED_PANEL_CARD_TINTED,
      panelChip: FROSTED_PANEL_CHIP,
      panelChipActive: FROSTED_PANEL_CHIP_ACTIVE,
    },
  },
  defaultVariants: {
    tier: "popover",
  },
});

export type FrostedSurfaceTier = NonNullable<VariantProps<typeof frostedSurfaceVariants>["tier"]>;

import type { VariantProps } from "tailwind-variants";
import { tv } from "@/lib/utils";

/** Translucent frosted fill + blur without border/shadow (for ring-framed popups like NavigationMenu). */
export const FROSTED_GLASS_FILL =
  "bg-card/72 dark:bg-popover/68 backdrop-blur-md backdrop-saturate-150";

/** Floating dock & pill bar surface (RailNav, MobileBottomNav, NavigationMenu dock/island). */
export const FROSTED_DOCK_SURFACE =
  "bg-card/72 dark:bg-popover/68 text-popover-foreground backdrop-blur-md backdrop-saturate-150 ring-1 ring-border-strong/75 ring-inset shadow-[var(--btn-frosted-shadow)]";

/** Frosted cockpit control island for chart workstation header strips, dock shells & compact overlays (pure AMOLED even 1px border). */
export const FROSTED_COCKPIT_ISLAND =
  "border border-foreground/[0.16] dark:border-white/[0.16] bg-card/95 dark:bg-black backdrop-blur-md shadow-none";

/** Frosted chart HUD card & floating inspector surface over live candlesticks (monochrome frosted glass). */
export const FROSTED_CHART_HUD_CARD =
  "frosted-host border border-foreground/[0.14] dark:border-white/[0.16] bg-white/[0.66] dark:bg-[rgb(10_10_10/0.64)] text-popover-foreground backdrop-blur-md backdrop-saturate-150 shadow-[0_4px_16px_-6px_rgb(15_23_42/0.10)] dark:shadow-[0_8px_24px_-10px_rgb(0_0_0/0.80)]";

/** Standalone cards: Card, TiltCard, Frame panels, inline Command/Combobox, feature cards. */
export const FROSTED_CARD_SURFACE =
  "frosted-card border border-border-strong/75 bg-card/72 dark:bg-popover/68 text-card-foreground backdrop-blur-md backdrop-saturate-150 shadow-[var(--btn-frosted-shadow)]";

/** Primary floating windows: Dialog (plain), Sheet, Command.Dialog, Inspector, fullscreen overlays. */
export const FROSTED_WINDOW_SURFACE =
  "frosted-host border border-foreground/[0.16] bg-card/90 dark:bg-black/88 text-popover-foreground backdrop-blur-2xl backdrop-saturate-150 shadow-[var(--window-frosted-shadow)] dark:shadow-none";

/** Two-layer concentric Dialog (inset) & AlertDialog outer shell (carries the single backdrop-blur layer). */
export const FROSTED_INSET_SHELL_SURFACE =
  "frosted-host bg-[color-mix(in_oklab,var(--card)_88%,black_4%)] dark:bg-black/88 text-popover-foreground backdrop-blur-2xl backdrop-saturate-150 ring-1 ring-foreground/[0.16] ring-inset shadow-[var(--window-frosted-shadow)] dark:shadow-none";

/** Inner panel sitting inside FROSTED_INSET_SHELL_SURFACE (no nested backdrop-blur glitch). */
export const FROSTED_INSET_PANEL_SURFACE =
  "bg-card/88 dark:bg-white/[0.035] ring-1 ring-border/75 dark:ring-foreground/[0.10] shadow-xs dark:shadow-none";

/** Floating popups: Popover, HoverCard, Menu, Select, Combobox, Toast, Usage, Avatar, context menus. */
export const FROSTED_POPOVER_SURFACE =
  "frosted-host border border-border-strong/75 bg-card/72 dark:bg-popover/68 text-popover-foreground backdrop-blur-md backdrop-saturate-150 shadow-[var(--popover-frosted-shadow)]";

/** Collapsed NavRail floating flyout panel (applies popover frosted glass only when collapsed). */
export const FROSTED_NAVRAIL_FLYOUT_SURFACE =
  "group-data-[collapsed]/nav-rail:frosted-host group-data-[collapsed]/nav-rail:border group-data-[collapsed]/nav-rail:border-border-strong/75 group-data-[collapsed]/nav-rail:bg-card/72 dark:group-data-[collapsed]/nav-rail:bg-popover/68 group-data-[collapsed]/nav-rail:text-popover-foreground group-data-[collapsed]/nav-rail:backdrop-blur-md group-data-[collapsed]/nav-rail:backdrop-saturate-150 group-data-[collapsed]/nav-rail:shadow-[var(--popover-frosted-shadow)]";

/** Lightweight floating readouts & chart tooltips: Tooltip (outline/shortcut/rich), chart/gauge tooltips. */
export const FROSTED_TOOLTIP_SURFACE =
  "border border-border-strong/75 bg-card/72 dark:bg-popover/68 text-popover-foreground backdrop-blur-md backdrop-saturate-150 shadow-[var(--btn-frosted-shadow)]";

/** Header/tab/footer/rail chrome band inside frosted windows & cockpit shells. */
export const FROSTED_PANEL_CHROME = "bg-muted/85 dark:bg-muted/85";

/** Uniform static inner card inside frosted windows & glass shells (clears nested blur, crisp light hairline). */
export const FROSTED_PANEL_CARD =
  "border border-foreground/[0.12] bg-card/88 dark:bg-white/[0.028] text-foreground backdrop-blur-none shadow-none";

/** Uniform nested recessed sub-card / input well / row inside FROSTED_PANEL_CARD. */
export const FROSTED_PANEL_SUBCARD =
  "border border-foreground/[0.09] bg-muted/72 dark:bg-white/[0.022] text-foreground backdrop-blur-none shadow-none";

/** Uniform interactive inner card inside frosted windows & glass shells (clears blur, crisp hairline hover). */
export const FROSTED_PANEL_CARD_INTERACTIVE =
  "border border-border-strong/70 dark:border-white/[0.10] bg-card/90 dark:bg-card text-foreground backdrop-blur-none shadow-none hover:not-disabled:border-border-strong dark:hover:not-disabled:border-white/[0.18] hover:not-disabled:bg-accent/85 dark:hover:not-disabled:bg-accent";

/** Uniform active primary inner card inside frosted windows. */
export const FROSTED_PANEL_CARD_ACTIVE =
  "border border-primary/45 bg-primary/[0.09] dark:bg-primary/[0.12] text-foreground backdrop-blur-none shadow-none ring-1 ring-primary/20 hover:not-disabled:bg-primary/[0.13] dark:hover:not-disabled:bg-primary/[0.16]";

/** Uniform active bull-tinted inner card inside frosted windows. */
export const FROSTED_PANEL_CARD_BULL_ACTIVE =
  "border border-bull/45 bg-bull/[0.09] dark:bg-bull/[0.12] text-foreground backdrop-blur-none shadow-none ring-1 ring-bull/20 hover:not-disabled:bg-bull/[0.13] dark:hover:not-disabled:bg-bull/[0.16]";

/** Uniform subtly-tinted inner banner/card inside frosted windows. */
export const FROSTED_PANEL_CARD_TINTED =
  "border border-primary/30 bg-primary/[0.06] dark:bg-primary/[0.08] text-foreground backdrop-blur-none shadow-none";

/** Uniform option chip/button inside frosted windows & glass shells. */
export const FROSTED_PANEL_CHIP =
  "border border-border-strong/75 dark:border-white/[0.09] bg-muted/78 dark:bg-white/[0.04] text-muted-foreground backdrop-blur-none shadow-none hover:not-disabled:bg-accent/85 dark:hover:not-disabled:bg-white/[0.09] hover:not-disabled:text-foreground";

/** Uniform active option chip/button inside frosted windows. */
export const FROSTED_PANEL_CHIP_ACTIVE =
  "border border-primary/45 bg-primary/[0.12] dark:bg-primary/[0.15] text-primary font-bold backdrop-blur-none shadow-none hover:not-disabled:bg-primary/[0.16] dark:hover:not-disabled:bg-primary/[0.20]";

/** Resting frosted pill control button (toolbar actions, pickers, filters). */
export const FROSTED_CONTROL_PILL =
  "bg-foreground/[0.06] dark:bg-white/[0.07] text-foreground backdrop-blur-md shadow-[inset_0_0_0_1px_rgb(15_23_42/0.10)] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12)] hover:not-disabled:bg-foreground/[0.11] dark:hover:not-disabled:bg-white/[0.13] hover:not-disabled:text-foreground";

/** Active/selected frosted pill state (segment selections, active tabs, highlighted day cells). */
export const FROSTED_CONTROL_PILL_ACTIVE =
  "bg-foreground/[0.09] dark:bg-white/[0.13] text-foreground backdrop-blur-md shadow-[inset_0_0_0_1px_rgb(15_23_42/0.12)] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.16)] hover:not-disabled:bg-foreground/[0.12] dark:hover:not-disabled:bg-white/[0.17] hover:not-disabled:text-foreground";

/** Base UI data-active variant of FROSTED_CONTROL_PILL_ACTIVE for navigation links and tabs. */
export const FROSTED_CONTROL_PILL_DATA_ACTIVE =
  "data-active:bg-foreground/[0.09] dark:data-active:bg-white/[0.13] data-active:text-foreground data-active:backdrop-blur-md data-active:shadow-[inset_0_0_0_1px_rgb(15_23_42/0.12)] dark:data-active:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.16)] data-active:font-semibold data-active:hover:bg-foreground/[0.12] dark:data-active:hover:bg-white/[0.17]";

/** CSS variable tokens for PanelUI ts-chart library tooltips (AreaChart, BarChart, MirrorAreaChart). */
export const FROSTED_TS_CHART_TOOLTIP_VARS =
  "[--ts-chart-tooltip-background:color-mix(in_oklab,var(--card)_72%,transparent)] dark:[--ts-chart-tooltip-background:color-mix(in_oklab,var(--popover)_68%,transparent)] [--ts-chart-tooltip-border-radius:var(--radius-xl)] [--ts-chart-tooltip-border:1px_solid_color-mix(in_oklab,var(--border-strong)_75%,transparent)] [--ts-chart-tooltip-color:var(--popover-foreground)] [--ts-chart-tooltip-shadow:var(--btn-frosted-shadow)] [&_.ts-chart-tooltip]:backdrop-blur-md [&_.ts-chart-tooltip]:backdrop-saturate-150";

export const frostedSurfaceVariants = tv({
  variants: {
    tier: {
      dock: FROSTED_DOCK_SURFACE,
      card: FROSTED_CARD_SURFACE,
      window: FROSTED_WINDOW_SURFACE,
      popover: FROSTED_POPOVER_SURFACE,
      tooltip: FROSTED_TOOLTIP_SURFACE,
      fill: FROSTED_GLASS_FILL,
      insetShell: FROSTED_INSET_SHELL_SURFACE,
      insetPanel: FROSTED_INSET_PANEL_SURFACE,
      panelChrome: FROSTED_PANEL_CHROME,
      panelCard: FROSTED_PANEL_CARD,
      panelSubcard: FROSTED_PANEL_SUBCARD,
      panelCardInteractive: FROSTED_PANEL_CARD_INTERACTIVE,
      panelCardActive: FROSTED_PANEL_CARD_ACTIVE,
      panelCardTinted: FROSTED_PANEL_CARD_TINTED,
      panelChip: FROSTED_PANEL_CHIP,
      panelChipActive: FROSTED_PANEL_CHIP_ACTIVE,
      controlPill: FROSTED_CONTROL_PILL,
      controlPillActive: FROSTED_CONTROL_PILL_ACTIVE,
    },
  },
  defaultVariants: {
    tier: "popover",
  },
});

export type FrostedSurfaceTier = NonNullable<VariantProps<typeof frostedSurfaceVariants>["tier"]>;

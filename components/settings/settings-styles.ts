// Layered frosted-glass surface system for Settings Command Deck.
// Keeps strictly semantic tokens (zero raw border-white/*) across Dark AMOLED & Light Bone Paper.

/** Translucent glass chrome band for Header, Desktop Rail, Tablet Bar & Mobile Dock. */
export const SETTINGS_CHROME =
  "bg-foreground/[0.03] dark:bg-foreground/[0.025]";

/** Active navigation pill sitting inside SETTINGS_CHROME with even hairline rim. */
export const SETTINGS_NAV_ACTIVE =
  "border-border bg-card/85 text-foreground shadow-none dark:bg-foreground/[0.09]";

/** Grouped glass card inside the scrollable settings stage (no nested backdrop-blur). */
export const SETTINGS_SECTION =
  "min-w-0 scroll-my-4 rounded-2xl border border-border-subtle bg-card/60 p-4 sm:p-5 transition-colors motion-reduce:transition-none dark:bg-foreground/[0.025]";

/** Recessed instrument well inside SETTINGS_SECTION (diagnostics, search input, chip tray). */
export const SETTINGS_WELL =
  "rounded-xl border border-border-subtle bg-muted/65 dark:bg-background/35";

/** Interactive option/radio tile with unified monochrome frosted active state. */
export const SETTINGS_OPTION =
  "rounded-xl border border-border-subtle bg-foreground/[0.015] text-foreground shadow-none transition-[background-color,border-color,color,box-shadow] duration-150 hover:not-disabled:border-border hover:not-disabled:bg-foreground/[0.045] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-checked:border-(--tab-active-ring) aria-checked:bg-(--tab-active-bg) aria-checked:text-(--tab-active-fg) aria-checked:shadow-(--tab-active-shadow) aria-pressed:border-(--tab-active-ring) aria-pressed:bg-(--tab-active-bg) aria-pressed:text-(--tab-active-fg) aria-pressed:shadow-(--tab-active-shadow) data-checked:border-(--tab-active-ring) data-checked:bg-(--tab-active-bg) data-checked:text-(--tab-active-fg) data-checked:shadow-(--tab-active-shadow) data-active:border-(--tab-active-ring) data-active:bg-(--tab-active-bg) data-active:text-(--tab-active-fg) data-active:shadow-(--tab-active-shadow)";

/** Interactive pill / segment button with unified monochrome frosted active state. */
export const SETTINGS_SEGMENT =
  "min-w-0 rounded-full border border-transparent bg-transparent text-muted-foreground shadow-none transition-[background-color,border-color,color,box-shadow] duration-150 hover:not-disabled:bg-foreground/[0.055] hover:not-disabled:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-(--tab-active-ring) aria-pressed:bg-(--tab-active-bg) aria-pressed:text-(--tab-active-fg) aria-pressed:font-semibold aria-pressed:shadow-(--tab-active-shadow) aria-checked:border-(--tab-active-ring) aria-checked:bg-(--tab-active-bg) aria-checked:text-(--tab-active-fg) aria-checked:font-semibold aria-checked:shadow-(--tab-active-shadow) data-active:border-(--tab-active-ring) data-active:bg-(--tab-active-bg) data-active:text-(--tab-active-fg) data-active:font-semibold data-active:shadow-(--tab-active-shadow)";

/** Shared monochrome circular check indicator used in option cards. */
export const SETTINGS_CHECK_CIRCLE =
  "mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full border border-border-strong/70 transition-colors";

export const SETTINGS_CHECK_CIRCLE_ACTIVE =
  "border-foreground bg-foreground text-background";

export const SETTINGS_DRAWER =
  "w-[min(calc(100vw-1rem),620px)] sm:w-[min(calc(100vw-1.5rem),840px)] lg:w-[min(calc(100vw-2rem),1100px)] max-w-none h-full rounded-2xl p-0 overflow-hidden shadow-none";

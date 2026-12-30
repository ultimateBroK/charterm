// Layered frosted-glass surface system for Settings Command Deck.
// Keeps strictly semantic tokens (zero raw border-white/*) across Dark AMOLED & Light Bone Paper.

/** Translucent glass chrome band for Header, Desktop Rail, Tablet Bar & Mobile Dock. */
export const SETTINGS_CHROME =
  "bg-foreground/[0.03] dark:bg-foreground/[0.025]";

/** Active navigation pill sitting inside SETTINGS_CHROME with crisp specular top edge. */
export const SETTINGS_NAV_ACTIVE =
  "border-border bg-card/85 text-foreground shadow-[inset_0_1px_0_color-mix(in_oklab,var(--foreground)_10%,transparent)] dark:bg-foreground/[0.09]";

/** Grouped glass card inside the scrollable settings stage (no nested backdrop-blur). */
export const SETTINGS_SECTION =
  "min-w-0 scroll-my-4 rounded-2xl border border-border-subtle bg-card/60 p-4 sm:p-5 transition-colors motion-reduce:transition-none dark:bg-foreground/[0.025]";

/** Recessed instrument well inside SETTINGS_SECTION (diagnostics, search input, chip tray). */
export const SETTINGS_WELL =
  "rounded-xl border border-border-subtle bg-muted/65 dark:bg-background/35";

/** Interactive option/radio tile with unmistakable active emerald glass highlight. */
export const SETTINGS_OPTION =
  "rounded-xl border border-border-subtle bg-card/45 text-foreground shadow-none transition-[background-color,border-color,box-shadow] duration-150 hover:not-disabled:border-border hover:not-disabled:bg-card/85 focus-visible:ring-2 focus-visible:ring-ring dark:bg-foreground/[0.018] dark:hover:not-disabled:bg-foreground/[0.055] aria-checked:border-primary/55 aria-checked:bg-primary/[0.085] aria-checked:shadow-[inset_0_1px_0_color-mix(in_oklab,var(--primary)_26%,transparent)] aria-pressed:border-primary/55 aria-pressed:bg-primary/[0.085] aria-pressed:shadow-[inset_0_1px_0_color-mix(in_oklab,var(--primary)_26%,transparent)]";

export const SETTINGS_SEGMENT =
  "min-w-0 rounded-lg border border-border-subtle bg-transparent text-muted-foreground shadow-none transition-colors hover:not-disabled:bg-foreground/[0.05] hover:not-disabled:text-foreground aria-pressed:border-primary/50 aria-pressed:bg-primary/[0.10] aria-pressed:text-primary aria-pressed:font-semibold";

export const SETTINGS_DRAWER =
  "w-[min(calc(100vw-1rem),620px)] sm:w-[min(calc(100vw-1.5rem),840px)] lg:w-[min(calc(100vw-2rem),1100px)] max-w-none h-full rounded-2xl p-0 overflow-hidden shadow-[inset_0_1px_0_color-mix(in_oklab,var(--foreground)_9%,transparent)]";

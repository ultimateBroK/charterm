// Keep selections distinct from live market states in both settings drawers.
export const SETTINGS_OPTION =
  "rounded-lg border border-border bg-transparent text-foreground shadow-none transition-colors hover:not-disabled:border-border-strong hover:not-disabled:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring aria-checked:border-primary/50 aria-checked:bg-muted/60 aria-pressed:border-primary/50 aria-pressed:bg-muted/60";

export const SETTINGS_SEGMENT =
  "min-w-0 rounded-md border border-border bg-transparent text-muted-foreground shadow-none transition-colors hover:not-disabled:bg-muted hover:not-disabled:text-foreground aria-pressed:border-primary/45 aria-pressed:bg-primary/10 aria-pressed:text-primary aria-pressed:font-semibold";

export const SETTINGS_SECTION =
  "min-w-0 scroll-my-4 border-b border-border pb-5 last:border-b-0 transition-colors motion-reduce:transition-none";

export const SETTINGS_DRAWER =
  "w-[min(calc(100vw-1rem),600px)] sm:w-[min(calc(100vw-1.5rem),820px)] lg:w-[min(calc(100vw-2rem),1120px)] max-w-none h-full rounded-xl sm:rounded-2xl p-0 overflow-hidden";

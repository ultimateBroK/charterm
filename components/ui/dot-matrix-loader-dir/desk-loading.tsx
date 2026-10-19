import { cn } from "@/lib/utils";

import { DotMatrixCore } from "./core";
import type { DotMatrixPatternId } from "./patterns";

export function DeskLoadingState({
  label = "Loading workspace…",
  pattern = "loading",
  className,
  size = 40,
}: {
  label?: string;
  pattern?: DotMatrixPatternId;
  className?: string;
  size?: number;
}) {
  return (
    <div
      className={cn(
        "border border-border/70 bg-card/80 backdrop-blur-md flex min-h-48 flex-col items-center justify-center gap-3.5 rounded-2xl p-8 shadow-xs transition-all",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <div className="p-3 rounded-2xl bg-primary/10 border border-primary/15 shadow-inner">
        <DotMatrixCore pattern={pattern} size={size} className="text-primary" label={label} />
      </div>
      <p className="text-xs font-medium text-muted-foreground tracking-wide">{label}</p>
    </div>
  );
}

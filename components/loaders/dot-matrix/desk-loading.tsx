import { cn } from "@/lib/utils";

import { DotMatrixCore } from "./core";
import type { DotMatrixPatternId } from "./patterns";

export function DeskLoadingState({
  label = "Loading…",
  pattern = "loading",
  className,
  size = 36,
}: {
  label?: string;
  pattern?: DotMatrixPatternId;
  className?: string;
  size?: number;
}) {
  return (
    <div
      className={cn(
        "glass-surface flex min-h-40 flex-col items-center justify-center gap-3 rounded-xl px-4 py-10",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <DotMatrixCore pattern={pattern} size={size} label={label} />
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

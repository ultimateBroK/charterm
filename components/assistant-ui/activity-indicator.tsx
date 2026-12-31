"use client";

import { Spinner } from "@/components/panelui/spinner";
import { cn } from "@/lib/utils";

export interface ChatLoadingIndicatorProps {
  /** Screen-reader label when the indicator stands alone without visible text. */
  label?: string;
  className?: string;
}

/**
 * Single loading glyph for all AI chat surfaces (reasoning, tool group,
 * tool cards, fallback triggers, thread list, and working indicator).
 * Always renders the same crisp 14px ring in the primary accent color.
 */
export function ChatLoadingIndicator({
  label,
  className,
}: ChatLoadingIndicatorProps) {
  const decorative = !label;
  return (
    <Spinner
      variant="ring"
      size="sm"
      role={decorative ? undefined : "status"}
      aria-hidden={decorative ? "true" : undefined}
      label={label ?? "Loading"}
      className={cn("size-3.5 shrink-0 text-primary", className)}
    />
  );
}

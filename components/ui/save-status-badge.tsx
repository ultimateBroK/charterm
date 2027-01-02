"use client";

import { AlertCircleIcon, CheckIcon, RotateCcwIcon } from "lucide-react";
import { Spinner } from "@/components/panelui/spinner";
import { cn } from "@/lib/utils";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

export interface SaveStatusBadgeProps {
  status: SaveStatus;
  error?: string | null;
  isVi?: boolean;
  /** Optional target label appended concisely, e.g. "DB", "server", "local". */
  scopeLabel?: string;
  /** Compact mode omits scope suffix and tightens padding. */
  compact?: boolean;
  onRetry?: () => void;
  className?: string;
}

export function SaveStatusBadge({
  status,
  error,
  isVi = true,
  scopeLabel,
  compact = false,
  onRetry,
  className,
}: SaveStatusBadgeProps) {
  if (status === "idle") return null;

  const suffix = !compact && scopeLabel ? ` ${scopeLabel}` : "";

  if (status === "saving") {
    return (
      <span
        role="status"
        aria-live="polite"
        data-save-status="saving"
        className={cn(
          "inline-flex items-center gap-1.5 rounded-md border border-border/70 bg-muted/40 text-muted-foreground font-mono tabular-nums whitespace-nowrap shrink-0",
          compact ? "px-1.5 py-0.5 text-micro" : "px-2 py-0.5 text-micro",
          className,
        )}
      >
        <Spinner size="sm" aria-hidden="true" className="size-3 shrink-0" />
        <span>
          {isVi ? `Đang lưu${suffix}...` : `Saving${suffix}...`}
        </span>
      </span>
    );
  }

  if (status === "saved") {
    return (
      <span
        role="status"
        aria-live="polite"
        data-save-status="saved"
        className={cn(
          "inline-flex items-center gap-1 rounded-md border border-bull/35 bg-bull/10 text-bull font-mono tabular-nums whitespace-nowrap shrink-0",
          compact ? "px-1.5 py-0.5 text-micro" : "px-2 py-0.5 text-micro",
          className,
        )}
      >
        <CheckIcon className="size-3 shrink-0" aria-hidden="true" />
        <span>{isVi ? `Đã lưu${suffix}` : `Saved${suffix}`}</span>
      </span>
    );
  }

  const label = isVi ? `Lỗi lưu${suffix}` : `Save failed${suffix}`;
  const detail = error?.trim();

  return (
    <span
      role="alert"
      data-save-status="error"
      title={detail ? `${label}: ${detail}` : label}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border border-destructive/40 bg-destructive/10 text-destructive font-mono tabular-nums max-w-full",
        compact ? "px-1.5 py-0.5 text-micro" : "px-2 py-0.5 text-micro",
        className,
      )}
    >
      <AlertCircleIcon className="size-3 shrink-0" aria-hidden="true" />
      <span className="truncate">{label}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-0.5 rounded px-1 py-px text-micro font-sans font-semibold underline underline-offset-2 hover:bg-destructive/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/50 shrink-0 cursor-pointer"
        >
          <RotateCcwIcon className="size-2.5 shrink-0" aria-hidden="true" />
          <span>{isVi ? "Thử lại" : "Retry"}</span>
        </button>
      )}
    </span>
  );
}

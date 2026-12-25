"use client";

import React, { memo, useId, useState } from "react";
import { CheckCircle2, AlertCircle, Info } from "lucide-react";
import { Button } from "@/components/panelui/button";
import { Spinner } from "@/components/panelui/spinner";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export interface CollapsibleToolWrapperProps {
  title: string;
  badge?: string;
  icon?: React.ReactNode;
  status?: "running" | "complete" | "error" | "unavailable";
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}

export const CollapsibleToolWrapper = memo(function CollapsibleToolWrapper({
  title,
  badge,
  icon,
  status = "complete",
  defaultOpen = false,
  children,
  className,
}: CollapsibleToolWrapperProps) {
  const { locale } = useI18n();
  const panelId = useId();
  const [userToggled, setUserToggled] = useState<boolean | null>(null);
  const isOpen = userToggled ?? (status !== "complete" || defaultOpen);

  const toggleOpen = () => {
    setUserToggled(!isOpen);
  };

  return (
    <div
      data-slot="tool-result"
      data-status={status}
      className={cn(
        "@container/tool min-w-0 overflow-hidden rounded-lg border border-border/50 bg-transparent",
        className,
      )}
    >
      <Button
        variant="ghost"
        fullWidth
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={toggleOpen}
        className="h-auto min-h-10 justify-start gap-2.5 rounded-none px-3 py-2 text-left font-normal whitespace-normal hover:not-disabled:bg-muted/40 focus-visible:ring-inset"
      >
        {status === "running" ? (
          <Spinner variant="dither" size="md" label={locale === "vi" ? "Đang xử lý" : "Running"} className="shrink-0 text-info" />
        ) : status === "error" ? (
          <AlertCircle className="size-4 shrink-0 text-destructive" />
        ) : status === "unavailable" ? (
          <Info className="size-4 shrink-0 text-warn" />
        ) : (
          icon ?? <CheckCircle2 className="size-4 shrink-0 text-bull" />
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-x-3 gap-y-0.5 [overflow-wrap:anywhere] @[480px]/tool:flex-row @[480px]/tool:items-baseline @[480px]/tool:justify-between">
          <span className="text-xs font-medium text-foreground @[440px]/tool:text-[13px]">{title}</span>
          {badge && (
            <span className="font-mono text-[11px] text-muted-foreground tabular-nums @[480px]/tool:text-right">
              {badge}
            </span>
          )}
        </span>
        <ToggleChevron open={isOpen} direction="right" className="text-muted-foreground" />
      </Button>
      <div id={panelId} aria-busy={status === "running"}>
        <CollapsibleContent
          open={isOpen}
          className={isOpen ? "border-t border-border/45" : undefined}
          innerClassName="min-w-0 bg-transparent px-2.5 py-2 @[440px]/tool:px-3 @[440px]/tool:py-2.5"
        >
          {children}
        </CollapsibleContent>
      </div>
    </div>
  );
});

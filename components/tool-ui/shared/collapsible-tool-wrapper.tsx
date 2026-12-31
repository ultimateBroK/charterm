"use client";

import React, { memo, useId, useState } from "react";
import { CheckCircle2, AlertCircle, Info } from "lucide-react";
import { ChatLoadingIndicator } from "@/components/assistant-ui/activity-indicator";
import { Button } from "@/components/panelui/button";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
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
        className="h-auto min-h-10 justify-start gap-2 rounded-none px-3 py-2 text-left font-normal whitespace-normal hover:not-disabled:bg-muted/40 focus-visible:ring-inset sm:min-h-9"
      >
        <span
          aria-hidden="true"
          className={cn(
            "flex size-5 shrink-0 items-center justify-center rounded-md",
            status === "running" && "text-primary",
            status === "error" && "text-destructive",
            status === "unavailable" && "text-warn",
            status === "complete" && "text-muted-foreground",
          )}
        >
          {status === "running" ? (
            <ChatLoadingIndicator />
          ) : status === "error" ? (
            <AlertCircle className="size-3.5 shrink-0" />
          ) : status === "unavailable" ? (
            <Info className="size-3.5 shrink-0" />
          ) : (
            icon ?? <CheckCircle2 className="size-3.5 shrink-0" />
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-x-3 gap-y-0.5 [overflow-wrap:anywhere] @[480px]/tool:flex-row @[480px]/tool:items-baseline @[480px]/tool:justify-between">
          <span className="text-xs font-medium text-foreground">{title}</span>
          {badge && (
            <span className="font-mono text-micro text-muted-foreground tabular-nums @[480px]/tool:text-right">
              {badge}
            </span>
          )}
        </span>
        <ToggleChevron open={isOpen} direction="right" className="text-muted-foreground" />
      </Button>
      <div id={panelId} aria-busy={status === "running"}>
        <CollapsibleContent
          open={isOpen}
          className={isOpen && status !== "running" ? "border-t border-border/40" : undefined}
          innerClassName={cn(
            "min-w-0 bg-transparent",
            status === "running"
              ? "px-3 pb-2.5 pt-0"
              : "px-3 py-2.5",
          )}
        >
          {children}
        </CollapsibleContent>
      </div>
    </div>
  );
});

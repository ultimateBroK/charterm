"use client";

import React, { memo, useState } from "react";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/panelui/button";
import { Spinner } from "@/components/panelui/spinner";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import { FROSTED_CARD_SURFACE } from "@/components/panelui/frosted-surface";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export interface CollapsibleToolWrapperProps {
  title: string;
  badge?: string;
  icon?: React.ReactNode;
  status?: "running" | "complete" | "error";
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
  const [userToggled, setUserToggled] = useState<boolean | null>(null);
  const isOpen = userToggled ?? (status === "running" ? true : defaultOpen);

  const toggleOpen = () => {
    setUserToggled(!isOpen);
  };

  return (
    <div
      className={cn(
        "my-2.5 overflow-hidden rounded-xl transition-colors duration-200",
        FROSTED_CARD_SURFACE,
        status === "running" && "border-primary/40",
        className,
      )}
    >
      {/* Accordion Trigger Header */}
      <Button
        variant="ghost"
        fullWidth
        onClick={toggleOpen}
        className="h-auto justify-between gap-3 rounded-none px-4 py-2.5 text-left font-normal whitespace-normal hover:not-disabled:bg-accent/40"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {status === "running" ? (
            <Spinner variant="dither" size="md" className="shrink-0 text-primary" />
          ) : status === "error" ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
          ) : (
            icon ?? <CheckCircle2 className="h-4 w-4 shrink-0 text-bull" />
          )}
          <span className="truncate text-xs font-semibold text-foreground sm:text-sm">
            {title}
          </span>
          {badge ? (
            <span className="hidden sm:inline-flex shrink-0 whitespace-nowrap items-center rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary border border-primary/20">
              {badge}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-muted-foreground transition-colors">
            {isOpen
              ? locale === "vi"
                ? "Thu gọn"
                : "Collapse"
              : locale === "vi"
                ? "Xem chi tiết"
                : "View details"}
          </span>
          <div className="rounded-md p-1 text-muted-foreground hover:text-foreground transition-colors">
            <ToggleChevron open={isOpen} direction="down" className="h-4 w-4" />
          </div>
        </div>
      </Button>

      {/* Accordion Content Body */}
      <CollapsibleContent
        open={isOpen}
        className={cn(isOpen ? "border-t border-border/40" : "border-t-0")}
        innerClassName="bg-background/50 p-3"
      >
        {children}
      </CollapsibleContent>
    </div>
  );
});

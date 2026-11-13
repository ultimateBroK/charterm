"use client";

import * as React from "react";
import { Button } from "@/components/panelui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { DirectionBadge, VolumeDisplay, PnlDisplay } from "@/components/trading/trading-atoms";

export interface MobileTabItem {
  id: string;
  label: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  hasIndicator?: boolean;
}

export interface InspectionDialogShellProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticket: number;
  symbol: string;
  type: string;
  volume: number;
  isClosed?: boolean;
  profit?: number;
  headerRight?: React.ReactNode;
  isFullscreenChart?: boolean;
  onToggleFullscreen?: () => void;
  mobileTabs?: MobileTabItem[];
  activeMobileTab?: string;
  onMobileTabChange?: (tabId: string) => void;
  children: React.ReactNode;
  className?: string;
}

export function InspectionDialogShell({
  open,
  onOpenChange,
  ticket,
  symbol,
  type,
  volume,
  isClosed = true,
  profit,
  headerRight,
  isFullscreenChart: externalFullscreen,
  onToggleFullscreen,
  mobileTabs,
  activeMobileTab,
  onMobileTabChange,
  children,
  className,
}: InspectionDialogShellProps) {
  const [internalFullscreen, setInternalFullscreen] = React.useState(false);
  const isFullscreen = externalFullscreen !== undefined ? externalFullscreen : internalFullscreen;

  const toggleFullscreen = React.useCallback(() => {
    if (onToggleFullscreen) {
      onToggleFullscreen();
    } else {
      setInternalFullscreen((prev) => !prev);
    }
  }, [onToggleFullscreen]);

  // Handle Escape key when in fullscreen chart mode to minimize rather than close dialog
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullscreen) {
        e.stopPropagation();
        toggleFullscreen();
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [isFullscreen, toggleFullscreen]);

  // Reset internal state when dialog closes
  React.useEffect(() => {
    if (!open) {
      setInternalFullscreen(false);
    }
  }, [open, ticket]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "w-[96vw] max-w-[96vw] sm:max-w-[96vw] md:max-w-[96vw] lg:max-w-[96vw] xl:max-w-[96vw] 2xl:max-w-[1720px] bg-background/98 dark:bg-black/98 border border-border/80 text-foreground p-0 shadow-2xl backdrop-blur-2xl transition-all duration-300 flex flex-col overflow-hidden",
          isFullscreen
            ? "max-w-[98vw] sm:max-w-[98vw] md:max-w-[98vw] lg:max-w-[98vw] xl:max-w-[98vw] h-[95vh] max-h-[96vh]"
            : "h-[92vh] max-h-[94vh]",
          className,
        )}
      >
        <DialogHeader className="p-3.5 sm:p-4 pb-2 sm:pb-2.5 border-b border-border/60 shrink-0 flex flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <DirectionBadge type={type} size="sm" />
            <VolumeDisplay volume={volume} unit="Lot" size="sm" className="font-semibold text-muted-foreground" />
            <DialogTitle className="text-lg sm:text-xl font-bold tracking-tight text-foreground flex items-center gap-2 truncate">
              <span>{symbol}</span>
              <span className="text-xs font-mono font-normal text-muted-foreground">
                #{ticket}
              </span>
            </DialogTitle>
            <span
              className={cn(
                "text-xs px-2 py-0.5 rounded-full font-medium border shrink-0",
                isClosed
                  ? "bg-muted text-muted-foreground border-border/60"
                  : "bg-info/15 text-info border-info/30 animate-pulse",
              )}
            >
              {isClosed ? "Closed" : "Open"}
            </span>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 text-right pr-10 sm:pr-12 shrink-0">
            {profit !== undefined && (
              <div>
                <div className="text-[10px] uppercase font-mono text-muted-foreground">
                  PnL
                </div>
                <PnlDisplay value={profit} size="md" />
              </div>
            )}
            {headerRight}
          </div>
        </DialogHeader>

        {/* Mobile Tab Switcher */}
        {!isFullscreen && mobileTabs && mobileTabs.length > 0 && (
          <div className="lg:hidden flex items-center border-b border-border/40 bg-muted/20 px-3 py-1.5 gap-2 shrink-0">
            {mobileTabs.map((tab) => {
              const isActive = activeMobileTab === tab.id;
              const TabIcon = tab.icon;

              return (
                <Button
                  key={tab.id}
                  variant="outline"
                  size="sm"
                  onClick={() => onMobileTabChange?.(tab.id)}
                  className={cn(
                    "h-auto flex-1 gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold",
                    isActive
                      ? "bg-primary/15 text-primary border-primary/40 shadow-xs hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                      : "border-transparent bg-transparent text-muted-foreground hover:not-disabled:text-foreground hover:not-disabled:bg-muted/40 shadow-none",
                  )}
                >
                  {TabIcon && <TabIcon className="size-3.5" />}
                  <span>{tab.label}</span>
                  {tab.hasIndicator && (
                    <span className="size-1.5 rounded-full bg-primary" />
                  )}
                </Button>
              );
            })}
          </div>
        )}

        {/* Main Cockpit Body */}
        <div className="flex-1 min-h-0 p-3 sm:p-4 overflow-hidden flex flex-col">
          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}

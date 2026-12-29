"use client";

import { AnimatePresence, motion } from "motion/react";
import { CheckIcon, XIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { FROSTED_CHART_HUD_CARD } from "@/components/panelui/frosted-surface";
import type { DrawingToolbarModel } from "./drawing-toolbar";

export function DrawingFlyout({ model }: { model: DrawingToolbarModel }) {
  const {
    isOpen, activeFlyoutGroup, flyoutRef, isVi, prefersReducedMotion, isDesktop, flyoutTransition,
    flyoutTop, setOpenFlyoutGroup, activeTool, setGroupToolSelection, onSelectTool,
  } = model;

  return (
    <>
      {/* Grouped Drawing Tools Flyout Menu (TradingView-style animated sectioned drawer) */}
      <AnimatePresence initial={false}>
        {isOpen && activeFlyoutGroup && (
          <motion.div
            key={`drawing-flyout-${activeFlyoutGroup.id}`}
            ref={flyoutRef}
            data-testid={`drawing-flyout-${activeFlyoutGroup.id}`}
            role="menu"
            aria-label={isVi ? activeFlyoutGroup.groupLabelVi : activeFlyoutGroup.groupLabelEn}
            onPointerDown={(e) => e.stopPropagation()}
            initial={
              prefersReducedMotion
                ? false
                : isDesktop
                  ? { opacity: 0, x: -10, scale: 0.96 }
                  : { opacity: 0, y: 10, scale: 0.96 }
            }
            animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : isDesktop
                  ? { opacity: 0, x: -8, scale: 0.96 }
                  : { opacity: 0, y: 8, scale: 0.96 }
            }
            transition={flyoutTransition}
            style={
              isDesktop
                ? { top: `max(calc(var(--desk-chart-top-inset, 0px) + 6px), ${flyoutTop}px)` }
                : undefined
            }
            className={cn(
              "pointer-events-auto absolute z-[26] flex w-56 max-h-[min(24rem,calc(100%-var(--desk-chart-top-inset,0px)-1rem))] origin-left flex-col gap-0.5 overflow-y-auto scrollbar-none rounded-2xl p-1.5 text-xs",
              isDesktop
                ? "left-[50px]"
                : "bottom-[76px] left-1/2 -translate-x-1/2 origin-bottom",
              FROSTED_CHART_HUD_CARD,
            )}
          >
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
              style={{ backgroundImage: "var(--hud-glass-sheen)" }}
            />
            <div className="relative z-10 flex items-center justify-between gap-2 border-b border-border/60 px-2 pb-1 pt-0.5">
              <span className="truncate text-micro font-semibold text-foreground/90">
                {isVi ? activeFlyoutGroup.groupLabelVi : activeFlyoutGroup.groupLabelEn}
              </span>
              <motion.button
                type="button"
                data-testid={`drawing-flyout-close-${activeFlyoutGroup.id}`}
                aria-label={isVi ? "Đóng nhóm công cụ" : "Close tool group"}
                title={isVi ? "Đóng (Esc)" : "Close (Esc)"}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.88 }}
                onClick={() => setOpenFlyoutGroup(null)}
                className="inline-flex size-5 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-muted/70 hover:text-foreground cursor-pointer focus-visible:outline-none"
              >
                <XIcon className="size-3" aria-hidden="true" />
              </motion.button>
            </div>
            {activeFlyoutGroup.sections.map((section, sIdx) => (
              <div key={section.titleEn} className="relative z-10 flex flex-col gap-0.5">
                {sIdx > 0 && <div className="my-1 h-px bg-border/60" />}
                <div className="px-2.5 pt-1 pb-0.5 text-micro font-semibold text-muted-foreground">
                  {isVi ? section.titleVi : section.titleEn}
                </div>
                {section.tools.map((tool) => {
                  const Icon = tool.Icon;
                  const label = isVi ? tool.labelVi : tool.labelEn;
                  const isSelected = activeTool === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={isSelected}
                      data-testid={`drawing-flyout-tool-${tool.id}`}
                      onClick={() => {
                        setGroupToolSelection((prev) => ({
                          ...prev,
                          [activeFlyoutGroup.id]: tool.id,
                        }));
                        onSelectTool(tool.id);
                        setOpenFlyoutGroup(null);
                      }}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left transition-[background-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer",
                        isSelected
                          ? "bg-primary/14 text-primary font-medium"
                          : "text-foreground/90 hover:bg-muted/60 hover:text-foreground",
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          className={cn("size-4 shrink-0", !isSelected && tool.iconClass)}
                          aria-hidden="true"
                        />
                        <span className="truncate">{label}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        {tool.shortcut && (
                          <kbd className="font-mono text-micro text-muted-foreground">
                            {tool.shortcut}
                          </kbd>
                        )}
                        {isSelected && (
                          <CheckIcon className="size-3.5 text-primary" aria-hidden="true" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

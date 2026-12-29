"use client";

import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";
import { FROSTED_COCKPIT_ISLAND } from "@/components/panelui/frosted-surface";
import { resolveDrawingDisplayColor } from "@auroragl/core";
import { DrawingObjectManagerPopover } from "./drawing-inspector-popovers";
import type { DrawingToolbarModel } from "./drawing-toolbar";

export function DrawingPalette({ model }: { model: DrawingToolbarModel }) {
  const {
    isOpen, defaultPaletteOpen, onDefaultColorChange, isDesktop, prefersReducedMotion,
    flyoutTransition, setDefaultPaletteOpen, defaultColor, isVi, colorPresets, activeTool, isDark,
    objectManagerOpen, allDrawings, onSelectDrawingFromManager, onUpdateDrawingById,
    onDeleteDrawingById, selectedDrawingId, resolvedSelectedIds, decimals, setObjectManagerOpen,
    onReorderDrawing, onExportDrawings, onImportDrawings,
  } = model;

  return (
    <>
      {/* Selected Drawing Floating Quick-Action Bar */}
      <AnimatePresence initial={false}>
        {isOpen && defaultPaletteOpen && onDefaultColorChange && (
          <div
            key="drawing-default-color-anchor"
            className={cn(
              "pointer-events-none absolute z-[26]",
              isDesktop
                ? "left-[52px] top-[max(calc(var(--desk-chart-top-inset,0px)+0.5rem),50%)] -translate-y-1/2"
                : "bottom-[76px] left-1/2 -translate-x-1/2",
            )}
          >
            <motion.div
              data-testid="drawing-default-color-popover"
              onPointerDown={(e) => e.stopPropagation()}
              initial={
                prefersReducedMotion
                  ? false
                  : isDesktop
                    ? { opacity: 0, x: -8, scale: 0.96 }
                    : { opacity: 0, y: 8, scale: 0.96 }
              }
              animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : isDesktop
                    ? { opacity: 0, x: -6, scale: 0.96 }
                    : { opacity: 0, y: 6, scale: 0.96 }
              }
              transition={flyoutTransition}
              className={cn(
                "pointer-events-auto relative flex items-center gap-1.5 rounded-2xl px-2.5 py-1.5 text-micro font-mono",
                isDesktop ? "origin-left" : "origin-bottom",
                FROSTED_COCKPIT_ISLAND,
              )}
            >
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
                style={{ backgroundImage: "var(--hud-glass-sheen)" }}
              />
              <button
                type="button"
                data-testid="drawing-default-color-auto"
                onClick={() => {
                  onDefaultColorChange(null);
                  setDefaultPaletteOpen(false);
                }}
                aria-pressed={defaultColor == null}
                className={cn(
                  "relative z-10 rounded-md px-1.5 py-0.5 text-micro transition-colors cursor-pointer",
                  defaultColor == null
                    ? "bg-foreground text-background font-semibold"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/40",
                )}
              >
                {isVi ? "Tự động" : "Auto"}
              </button>
              <div className="relative z-10 h-3.5 w-px bg-border/70" />
              <div
                className="relative z-10 flex items-center gap-1"
                role="group"
                aria-label={isVi ? "Màu mặc định theo nền biểu đồ" : "Theme-aware default colors"}
              >
                {colorPresets.map((preset) => {
                  const active =
                    defaultColor != null &&
                    resolveDrawingDisplayColor(defaultColor, activeTool, isDark).toLowerCase() ===
                      preset.toLowerCase();
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        onDefaultColorChange(preset);
                        setDefaultPaletteOpen(false);
                      }}
                      aria-label={preset}
                      aria-pressed={active}
                      className={cn(
                        "size-3.5 rounded-full border transition-transform hover:scale-110 cursor-pointer",
                        active
                          ? "border-foreground ring-1 ring-foreground/60 scale-110"
                          : "border-foreground/25",
                      )}
                      style={{ backgroundColor: preset }}
                    />
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {isOpen && objectManagerOpen && allDrawings && onSelectDrawingFromManager && onUpdateDrawingById && onDeleteDrawingById && (
          <DrawingObjectManagerPopover
            key="drawing-object-manager"
            drawings={allDrawings}
            selectedDrawingId={selectedDrawingId}
            selectedDrawingIds={resolvedSelectedIds}
            decimals={decimals}
            isDark={isDark}
            isVi={isVi}
            isDesktop={isDesktop}
            onClose={() => setObjectManagerOpen(false)}
            onSelectDrawing={(id, toggle) => {
              onSelectDrawingFromManager(id, toggle);
              if (!toggle) setObjectManagerOpen(false);
            }}
            onUpdateDrawing={onUpdateDrawingById}
            onReorderDrawing={onReorderDrawing}
            onDeleteDrawing={onDeleteDrawingById}
            onExportDrawings={onExportDrawings}
            onImportDrawings={onImportDrawings}
          />
        )}
      </AnimatePresence>
    </>
  );
}

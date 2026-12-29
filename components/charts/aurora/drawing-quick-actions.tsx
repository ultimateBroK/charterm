"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeftToLineIcon,
  ArrowRightToLineIcon,
  CheckIcon,
  CopyIcon,
  EyeOffIcon,
  LockIcon,
  SlidersHorizontalIcon,
  TagIcon,
  Trash2Icon,
  UnlockIcon,
} from "lucide-react";
import { Button } from "@/components/panelui/button";
import { Input } from "@/components/panelui/input";
import { cn } from "@/lib/utils";
import { FROSTED_COCKPIT_ISLAND } from "@/components/panelui/frosted-surface";
import type { DrawingToolbarModel } from "./drawing-toolbar";

export function DrawingQuickActions({ model }: { model: DrawingToolbarModel }) {
  const {
    hasSelection, isOpen, prefersReducedMotion, flyoutTransition, primarySelectedDrawing,
    isMultiSelect, isVi, resolvedSelectedDrawings, onUpdateSelectedDrawing, supportsStyle,
    setQuickColorOpen, quickColorOpen, currentColor, colorPresets, hasUniformColor,
    cycleStrokeWidth, hasUniformWidth, currentWidth, cycleLineStyle, currentLineStyle,
    supportsExtendLeft, allExtendLeft, supportsExtendRight, allExtendRight, supportsMidline,
    allMidline, supportsArrowEnd, allArrowEnd, supportsPropertiesPopover, propertiesOpen,
    setPropertiesOpen, editingLabel, commitLabel, labelDraft, setLabelDraft, setEditingLabel,
    onCloneSelected, allLocked, onDeleteSelected,
  } = model;

  return (
    <>
      <AnimatePresence initial={false}>
        {hasSelection && (
          <div
            key="drawing-quickbar-anchor"
            onPointerDown={(e) => e.stopPropagation()}
            className={cn(
              "pointer-events-none absolute left-[calc((100%-var(--aurora-price-scale-width,64px))/2)] top-[calc(var(--desk-chart-top-inset,0px)+4.5rem)] z-[26] -translate-x-1/2 flex max-w-[calc(100%-var(--aurora-price-scale-width,64px)-16px)] flex-col items-center gap-1.5 transition-[left,top] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:left-1/2 sm:top-[calc(var(--desk-chart-top-inset,0px)+0.5rem)] sm:max-w-[calc(100%-1rem)]",
              isOpen && "sm:left-[calc(50%+26px)] sm:max-w-[calc(100%-4.5rem)]",
            )}
          >
            <motion.div
              data-slot="aurora-drawing-quickbar"
              initial={prefersReducedMotion ? false : { opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.96 }}
              transition={flyoutTransition}
              className={cn(
                "pointer-events-auto relative flex max-w-full origin-top flex-nowrap items-center gap-0.5 overflow-x-auto scrollbar-none rounded-xl p-1 text-micro font-mono",
                FROSTED_COCKPIT_ISLAND,
              )}
            >
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
            style={{ backgroundImage: "var(--hud-glass-sheen)" }}
          />
          <span className={primarySelectedDrawing ? "sr-only" : "px-1.5 text-muted-foreground whitespace-nowrap"}>
            {isMultiSelect
              ? (isVi ? `Đã chọn ${resolvedSelectedDrawings.length} hình vẽ` : `${resolvedSelectedDrawings.length} drawings selected`)
              : (isVi ? "Đã chọn hình vẽ" : "Drawing selected")}
          </span>

          {isMultiSelect && (
            <>
              <span
                data-testid="drawing-multi-count"
                className="px-1.5 text-micro font-semibold text-primary whitespace-nowrap tabular-nums"
              >
                {isVi ? `${resolvedSelectedDrawings.length} đã chọn` : `${resolvedSelectedDrawings.length} selected`}
              </span>
              <div className="mx-0.5 h-3.5 w-px shrink-0 bg-border/80" />
            </>
          )}

          {primarySelectedDrawing && onUpdateSelectedDrawing && (
            <>
              {supportsStyle && (
                <>
                  <button
                    type="button"
                    onClick={() => setQuickColorOpen((v) => !v)}
                    aria-expanded={quickColorOpen}
                    aria-label={isVi ? "Đổi màu hình vẽ" : "Change drawing color"}
                    title={isVi ? "Màu hình vẽ" : "Drawing color"}
                    className="md:hidden inline-flex size-6 shrink-0 items-center justify-center rounded-lg hover:bg-muted/50 cursor-pointer"
                  >
                    <span
                      className="size-3.5 rounded-full border border-foreground/30"
                      style={{ backgroundColor: currentColor }}
                    />
                  </button>

                  <div className="hidden md:flex shrink-0 items-center gap-1 px-1" role="group" aria-label={isVi ? "Màu hình vẽ" : "Drawing color"}>
                    {colorPresets.map((preset) => {
                      const active = hasUniformColor && currentColor.toLowerCase() === preset.toLowerCase();
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => onUpdateSelectedDrawing({ color: preset })}
                          aria-label={preset}
                          aria-pressed={active}
                          className={cn(
                            "size-3.5 shrink-0 rounded-full border transition-transform hover:scale-110 cursor-pointer",
                            active ? "border-foreground ring-1 ring-foreground/60 scale-110" : "border-foreground/20",
                          )}
                          style={{ backgroundColor: preset }}
                        />
                      );
                    })}
                  </div>

                  <div className="mx-0.5 h-3.5 w-px shrink-0 bg-border/80" />

                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={cycleStrokeWidth}
                    title={isVi ? "Độ dày nét" : "Stroke width"}
                    aria-label={isVi ? "Đổi độ dày nét" : "Cycle stroke width"}
                    className="h-6 shrink-0 rounded-lg px-1.5 sm:px-2 text-micro tabular-nums text-foreground"
                  >
                    {hasUniformWidth ? `${Math.round(currentWidth)}px` : "~px"}
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={cycleLineStyle}
                    title={isVi ? `Kiểu nét: ${currentLineStyle}` : `Line style: ${currentLineStyle}`}
                    aria-label={isVi ? "Đổi kiểu nét" : "Cycle line style"}
                    className="h-6 shrink-0 rounded-lg px-1.5 sm:px-2 text-micro text-foreground"
                  >
                    {currentLineStyle === "solid" ? "—" : currentLineStyle === "dashed" ? "- -" : "···"}
                  </Button>
                </>
              )}

              {supportsExtendLeft && (
                <Button
                  type="button"
                  variant={allExtendLeft ? "secondary" : "ghost"}
                  size="xs"
                  onClick={() =>
                    onUpdateSelectedDrawing({ extendLeft: !allExtendLeft })
                  }
                  aria-pressed={allExtendLeft}
                  title={isVi ? "Kéo dài sang trái" : "Extend left"}
                  aria-label={isVi ? "Kéo dài sang trái" : "Extend left"}
                  className="h-6 w-6 shrink-0 rounded-lg p-0"
                >
                  <ArrowLeftToLineIcon className="size-3.5" aria-hidden="true" />
                </Button>
              )}

              {supportsExtendRight && (
                <Button
                  type="button"
                  variant={allExtendRight ? "secondary" : "ghost"}
                  size="xs"
                  onClick={() =>
                    onUpdateSelectedDrawing({ extendRight: !allExtendRight })
                  }
                  aria-pressed={allExtendRight}
                  title={isVi ? "Kéo dài sang phải" : "Extend right"}
                  aria-label={isVi ? "Kéo dài sang phải" : "Extend right"}
                  className="h-6 w-6 shrink-0 rounded-lg p-0"
                >
                  <ArrowRightToLineIcon className="size-3.5" aria-hidden="true" />
                </Button>
              )}

              {supportsMidline && (
                <Button
                  type="button"
                  variant={allMidline ? "secondary" : "ghost"}
                  size="xs"
                  onClick={() =>
                    onUpdateSelectedDrawing({
                      showMidline: !allMidline,
                    })
                  }
                  aria-pressed={allMidline}
                  title={isVi ? "Bật/tắt đường trung bình 50%" : "Toggle 50% midline"}
                  className="h-6 shrink-0 rounded-lg px-1.5 sm:px-2 text-micro whitespace-nowrap"
                >
                  {resolvedSelectedDrawings.every((d) => d.type === "fvg_box") ? "CE 50%" : "50%"}
                </Button>
              )}

              {supportsArrowEnd && (
                <Button
                  type="button"
                  variant={allArrowEnd ? "secondary" : "ghost"}
                  size="xs"
                  onClick={() =>
                    onUpdateSelectedDrawing({
                      arrowEnd: !allArrowEnd,
                    })
                  }
                  aria-pressed={allArrowEnd}
                  aria-label={isVi ? "Đầu mũi tên" : "Toggle arrowhead"}
                  title={isVi ? "Đầu mũi tên" : "Arrowhead"}
                  className="h-6 w-6 shrink-0 rounded-lg p-0 text-micro"
                >
                  →
                </Button>
              )}

              {supportsPropertiesPopover && (
                <Button
                  type="button"
                  variant={propertiesOpen ? "secondary" : "ghost"}
                  size="xs"
                  onClick={() => setPropertiesOpen((v) => !v)}
                  aria-expanded={propertiesOpen}
                  title={isMultiSelect ? (isVi ? "Thuộc tính chung" : "Common Properties") : (isVi ? "Thông số & Tọa độ" : "Coordinates & Style")}
                  aria-label={isMultiSelect ? (isVi ? "Thuộc tính chung" : "Common Properties") : (isVi ? "Thông số & Tọa độ" : "Coordinates & Style")}
                  className="h-6 w-6 shrink-0 rounded-lg p-0"
                >
                  <SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />
                </Button>
              )}

              {!isMultiSelect && (
                editingLabel ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      commitLabel();
                    }}
                    className="flex shrink-0 items-center gap-1"
                  >
                    <Input
                      value={labelDraft}
                      onChange={(e) => setLabelDraft(e.target.value)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === "Escape") {
                          setEditingLabel(false);
                          setLabelDraft(primarySelectedDrawing.label ?? "");
                        }
                      }}
                      placeholder={isVi ? "Nhãn..." : "Label..."}
                      autoFocus
                      className="h-6 w-24 rounded-lg px-1.5 py-0 text-micro font-mono"
                    />
                    <Button
                      type="submit"
                      variant="secondary"
                      size="xs"
                      aria-label={isVi ? "Lưu nhãn" : "Save label"}
                      className="h-6 w-6 shrink-0 rounded-lg p-0"
                    >
                      <CheckIcon className="size-3.5" aria-hidden="true" />
                    </Button>
                  </form>
                ) : (
                  <Button
                    type="button"
                    variant={primarySelectedDrawing.label ? "secondary" : "ghost"}
                    size="xs"
                    onClick={() => {
                      setLabelDraft(primarySelectedDrawing.label ?? "");
                      setEditingLabel(true);
                    }}
                    title={isVi ? "Sửa nhãn chữ" : "Edit label"}
                    aria-label={isVi ? "Sửa nhãn chữ" : "Edit label"}
                    className="h-6 w-6 shrink-0 rounded-lg p-0"
                  >
                    <TagIcon className="size-3.5" aria-hidden="true" />
                  </Button>
                )
              )}

              <div className="mx-0.5 h-3.5 w-px shrink-0 bg-border/80" />

              {onCloneSelected && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={onCloneSelected}
                  title={isVi ? "Nhân bản (Ctrl+D)" : "Clone (Ctrl+D)"}
                  aria-label={isVi ? "Nhân bản hình vẽ (Ctrl+D)" : "Clone drawing (Ctrl+D)"}
                  className="h-6 w-6 shrink-0 rounded-lg p-0"
                >
                  <CopyIcon className="size-3.5" aria-hidden="true" />
                </Button>
              )}

              {isMultiSelect && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => onUpdateSelectedDrawing({ visible: false })}
                  title={isVi ? "Ẩn các hình đã chọn" : "Hide selected drawings"}
                  aria-label={isVi ? "Ẩn các hình đã chọn" : "Hide selected drawings"}
                  className="h-6 w-6 shrink-0 rounded-lg p-0"
                >
                  <EyeOffIcon className="size-3.5" aria-hidden="true" />
                </Button>
              )}

              <Button
                type="button"
                variant={allLocked ? "secondary" : "ghost"}
                size="xs"
                onClick={() =>
                  onUpdateSelectedDrawing({ locked: !allLocked })
                }
                aria-pressed={allLocked}
                title={allLocked ? (isVi ? "Mở khóa" : "Unlock") : (isVi ? "Khóa vị trí" : "Lock position")}
                aria-label={allLocked ? (isVi ? "Mở khóa hình vẽ" : "Unlock drawing") : (isVi ? "Khóa hình vẽ" : "Lock drawing")}
                className={cn("h-6 w-6 shrink-0 rounded-lg p-0", allLocked && "text-warn")}
              >
                {allLocked ? (
                  <LockIcon className="size-3.5" aria-hidden="true" />
                ) : (
                  <UnlockIcon className="size-3.5" aria-hidden="true" />
                )}
              </Button>
            </>
          )}

          <Button
            type="button"
            variant="destructive"
            size="xs"
            onClick={onDeleteSelected}
            aria-label={isVi ? "Xóa hình vẽ đã chọn (Delete)" : "Delete selected drawing (Delete)"}
            title={isVi ? "Xóa hình vẽ đã chọn (Delete / Backspace)" : "Delete selected drawing (Delete / Backspace)"}
            className="h-6 shrink-0 gap-1 rounded-lg px-1.5 sm:px-2 text-micro"
          >
            <Trash2Icon className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{isVi ? "Xóa" : "Delete"}</span>
          </Button>
        </motion.div>

        <AnimatePresence initial={false}>
          {quickColorOpen && primarySelectedDrawing && supportsStyle && onUpdateSelectedDrawing && (
            <motion.div
              key="drawing-quick-color-popover"
              initial={prefersReducedMotion ? false : { opacity: 0, y: -6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.96 }}
              transition={flyoutTransition}
              className={cn(
                "pointer-events-auto relative origin-top overflow-hidden md:hidden flex items-center gap-1.5 rounded-xl px-2.5 py-1.5",
                FROSTED_COCKPIT_ISLAND,
              )}
              role="group"
              aria-label={isVi ? "Chọn màu hình vẽ" : "Pick drawing color"}
            >
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
                style={{ backgroundImage: "var(--hud-glass-sheen)" }}
              />
              {colorPresets.map((preset) => {
                const active = hasUniformColor && currentColor.toLowerCase() === preset.toLowerCase();
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      onUpdateSelectedDrawing({ color: preset });
                      setQuickColorOpen(false);
                    }}
                    aria-label={preset}
                    aria-pressed={active}
                    className={cn(
                      "size-4.5 rounded-full border transition-transform hover:scale-110 cursor-pointer",
                      active ? "border-foreground ring-1 ring-foreground/60 scale-110" : "border-foreground/20",
                    )}
                    style={{ backgroundColor: preset }}
                  />
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
        </div>
        )}
      </AnimatePresence>
    </>
  );
}

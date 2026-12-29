"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowDownToLineIcon,
  ArrowUpToLineIcon,
  CheckIcon,
  DownloadIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  Trash2Icon,
  UnlockIcon,
  UploadIcon,
  XIcon,
} from "lucide-react";
import { Button } from "@/components/panelui/button";
import { Input } from "@/components/panelui/input";
import { FROSTED_CHART_HUD_CARD } from "@/components/panelui/frosted-surface";
import { formatUiDateTime } from "@/lib/time/display";
import { cn } from "@/lib/utils";
import {
  resolveDrawingDisplayColor,
  type ChartDrawing,
  type DrawingFontSize,
} from "@auroragl/core";

function formatDrawingSummary(d: ChartDrawing, isVi: boolean, decimals: number): string {
  const typeLabels: Record<ChartDrawing["type"], [string, string]> = {
    trendline: ["Xu hướng", "Trendline"],
    ray: ["Tia", "Ray"],
    extended_line: ["Kéo dài", "Extended Line"],
    arrow: ["Mũi tên", "Arrow"],
    horizontal: ["Ngang", "Horizontal"],
    horizontal_ray: ["Tia ngang", "H-Ray"],
    vertical: ["Dọc", "Vertical"],
    crossline: ["Chữ thập", "Crossline"],
    channel: ["Kênh giá", "Channel"],
    fvg_box: ["Vùng FVG", "FVG Box"],
    rect: ["Chữ nhật", "Rectangle"],
    fib_retracement: ["Fibonacci", "Fib"],
    path: ["Đa điểm", "Path"],
    brush: ["Vẽ tay", "Brush"],
    text: ["Ghi chú", "Note"],
    position_long: ["Long R:R", "Long"],
    position_short: ["Short R:R", "Short"],
  };
  const name = typeLabels[d.type]?.[isVi ? 0 : 1] ?? d.type;
  if (d.label?.trim()) {
    return `${name}: ${d.label.trim()}`;
  }
  if (d.type === "vertical") {
    return `${name}: ${formatUiDateTime(d.t1 * 1000)}`;
  }
  if (d.p2 != null && d.type !== "horizontal" && d.type !== "horizontal_ray" && d.type !== "crossline") {
    return `${name}: ${d.p1.toFixed(decimals)} → ${d.p2.toFixed(decimals)}`;
  }
  return `${name}: ${d.p1.toFixed(decimals)}`;
}

export interface DrawingObjectManagerPopoverProps {
  drawings: ChartDrawing[];
  selectedDrawingId: string | null;
  selectedDrawingIds?: string[];
  decimals: number;
  isDark: boolean;
  isVi: boolean;
  isDesktop: boolean;
  onClose: () => void;
  onSelectDrawing: (id: string, toggle?: boolean) => void;
  onUpdateDrawing: (id: string, patch: Partial<ChartDrawing>) => void;
  onReorderDrawing?: (id: string, dir: "front" | "back") => void;
  onDeleteDrawing: (id: string) => void;
  onExportDrawings?: () => Promise<boolean>;
  onImportDrawings?: (rawJson: string) => { ok: boolean; count: number };
}

export function DrawingObjectManagerPopover({
  drawings,
  selectedDrawingId,
  selectedDrawingIds,
  decimals,
  isDark,
  isVi,
  isDesktop,
  onClose,
  onSelectDrawing,
  onUpdateDrawing,
  onReorderDrawing,
  onDeleteDrawing,
  onExportDrawings,
  onImportDrawings,
}: DrawingObjectManagerPopoverProps) {
  const [importOpen, setImportOpen] = useState(false);
  const [importDraft, setImportDraft] = useState("");
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const popoverTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.18, ease: [0.22, 1, 0.36, 1] as const };

  const reversed = [...drawings].reverse();
  const selectedSet = new Set(
    selectedDrawingIds && selectedDrawingIds.length > 0
      ? selectedDrawingIds
      : selectedDrawingId
        ? [selectedDrawingId]
        : [],
  );

  return (
    <div
      className={cn(
        "pointer-events-none absolute z-[26] flex w-72 max-h-[min(22rem,calc(100%-var(--desk-chart-top-inset,0px)-3rem))]",
        isDesktop
          ? "left-[52px] top-[calc(var(--desk-chart-top-inset,0px)+0.5rem)]"
          : "bottom-[76px] left-1/2 -translate-x-1/2",
      )}
    >
      <motion.div
        data-testid="drawing-object-manager"
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            onClose();
            return;
          }
          e.stopPropagation();
        }}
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
        transition={popoverTransition}
        className={cn(
          "pointer-events-auto flex w-full max-h-full flex-col gap-1.5 rounded-2xl p-2.5 text-micro font-mono",
          isDesktop ? "origin-top-left" : "origin-bottom",
          FROSTED_CHART_HUD_CARD,
        )}
      >
      <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-1.5">
        <span className="font-semibold text-foreground">
          {isVi ? `Danh sách hình vẽ (${drawings.length})` : `Object Tree (${drawings.length})`}
        </span>
        <div className="flex items-center gap-1">
          {onExportDrawings && drawings.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => {
                void onExportDrawings();
              }}
              title={isVi ? "Xuất JSON (Sao chép)" : "Export JSON (Copy)"}
              aria-label={isVi ? "Xuất JSON hình vẽ" : "Export drawings JSON"}
              className="h-5 w-5 p-0"
            >
              <DownloadIcon className="size-3" aria-hidden="true" />
            </Button>
          )}
          {onImportDrawings && (
            <Button
              type="button"
              variant={importOpen ? "secondary" : "ghost"}
              size="xs"
              onClick={() => {
                setImportOpen((v) => !v);
                setImportFeedback(null);
              }}
              title={isVi ? "Nhập JSON hình vẽ" : "Import drawings JSON"}
              aria-label={isVi ? "Nhập JSON hình vẽ" : "Import drawings JSON"}
              className="h-5 w-5 p-0"
            >
              <UploadIcon className="size-3" aria-hidden="true" />
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={onClose}
            aria-label={isVi ? "Đóng danh sách" : "Close object tree"}
            className="h-5 w-5 p-0"
          >
            <XIcon className="size-3" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {importOpen && onImportDrawings && (
          <motion.div
            key="drawing-import-panel"
            initial={prefersReducedMotion ? false : { opacity: 0, height: 0, y: -4 }}
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0, y: -4 }}
            transition={popoverTransition}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-1 rounded-lg border border-border/60 bg-background/60 p-1.5">
              <textarea
                value={importDraft}
                onChange={(e) => setImportDraft(e.target.value)}
                placeholder={isVi ? "Dán mảng JSON hình vẽ..." : "Paste drawings JSON array..."}
                rows={3}
                className="w-full resize-none rounded border border-border/70 bg-background px-1.5 py-1 text-micro font-mono text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring focus:border-primary"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-micro text-muted-foreground truncate">
                  {importFeedback ?? ""}
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  onClick={() => {
                    const res = onImportDrawings(importDraft);
                    if (res.ok) {
                      setImportDraft("");
                      setImportOpen(false);
                      setImportFeedback(null);
                    } else {
                      setImportFeedback(isVi ? "JSON không hợp lệ" : "Invalid JSON");
                    }
                  }}
                  className="h-5 px-2 text-micro"
                >
                  <CheckIcon className="size-3 mr-1" aria-hidden="true" />
                  {isVi ? "Nhập" : "Import"}
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {reversed.length === 0 ? (
        <div className="py-4 text-center text-micro text-muted-foreground">
          {isVi ? "Chưa có hình vẽ nào trên biểu đồ" : "No drawings on current chart"}
        </div>
      ) : (
        <div className="flex flex-col gap-0.5 overflow-y-auto pr-0.5">
          {reversed.map((d) => {
            const swatch = resolveDrawingDisplayColor(d.color, d.type, isDark);
            const isSelected = selectedSet.has(d.id);
            const isHidden = d.visible === false;
            return (
              <div
                key={d.id}
                className={cn(
                  "flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors",
                  isSelected
                    ? "bg-primary/15 text-foreground ring-1 ring-primary/35"
                    : "hover:bg-muted/45 text-foreground/90",
                  isHidden && "opacity-60",
                )}
              >
                <button
                  type="button"
                  onClick={(e) => onSelectDrawing(d.id, e.ctrlKey || e.metaKey)}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer"
                >
                  <span
                    aria-hidden="true"
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: swatch }}
                  />
                  <span className="truncate text-micro">
                    {formatDrawingSummary(d, isVi, decimals)}
                  </span>
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => onUpdateDrawing(d.id, { visible: d.visible === false ? true : false })}
                  aria-label={isHidden ? (isVi ? "Hiện hình vẽ" : "Show drawing") : (isVi ? "Ẩn hình vẽ" : "Hide drawing")}
                  title={isHidden ? (isVi ? "Hiện" : "Show") : (isVi ? "Ẩn" : "Hide")}
                  className="h-5 w-5 p-0 shrink-0"
                >
                  {isHidden ? (
                    <EyeOffIcon className="size-3 text-warn" aria-hidden="true" />
                  ) : (
                    <EyeIcon className="size-3 text-muted-foreground" aria-hidden="true" />
                  )}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => onUpdateDrawing(d.id, { locked: !d.locked })}
                  aria-label={d.locked ? (isVi ? "Mở khóa" : "Unlock") : (isVi ? "Khóa" : "Lock")}
                  title={d.locked ? (isVi ? "Mở khóa" : "Unlock") : (isVi ? "Khóa" : "Lock")}
                  className="h-5 w-5 p-0 shrink-0"
                >
                  {d.locked ? (
                    <LockIcon className="size-3 text-warn" aria-hidden="true" />
                  ) : (
                    <UnlockIcon className="size-3 text-muted-foreground" aria-hidden="true" />
                  )}
                </Button>
                {onReorderDrawing && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => onReorderDrawing(d.id, "front")}
                    aria-label={isVi ? "Đưa lên trên" : "Bring to front"}
                    title={isVi ? "Đưa lên trên" : "Bring to front"}
                    className="h-5 w-5 p-0 shrink-0"
                  >
                    <ArrowUpToLineIcon className="size-3 text-muted-foreground" aria-hidden="true" />
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => onDeleteDrawing(d.id)}
                  aria-label={isVi ? "Xóa hình vẽ" : "Delete drawing"}
                  title={isVi ? "Xóa" : "Delete"}
                  className="h-5 w-5 p-0 shrink-0 text-destructive/80 hover:text-destructive"
                >
                  <Trash2Icon className="size-3" aria-hidden="true" />
                </Button>
              </div>
            );
          })}
        </div>
      )}
      </motion.div>
    </div>
  );
}

export interface DrawingPropertiesPopoverProps {
  drawing: ChartDrawing;
  selectedDrawings?: ChartDrawing[];
  decimals: number;
  isVi: boolean;
  isOpenToolbar: boolean;
  onUpdate: (patch: Partial<ChartDrawing>) => void;
  onReorder?: (dir: "front" | "back") => void;
  onClose: () => void;
}

const OPACITY_PRESETS = [0.06, 0.14, 0.24, 0.4] as const;
const FONT_SIZE_OPTIONS: Array<{ id: DrawingFontSize; label: string }> = [
  { id: "sm", label: "S" },
  { id: "md", label: "M" },
  { id: "lg", label: "L" },
];

export function DrawingPropertiesPopover({
  drawing,
  selectedDrawings,
  decimals,
  isVi,
  isOpenToolbar,
  onUpdate,
  onReorder,
  onClose,
}: DrawingPropertiesPopoverProps) {
  const activeList = selectedDrawings && selectedDrawings.length > 0 ? selectedDrawings : [drawing];
  const isMulti = activeList.length > 1;
  const [p1Str, setP1Str] = useState(() => drawing.p1.toFixed(decimals));
  const [p2Str, setP2Str] = useState(() => (drawing.p2 != null ? drawing.p2.toFixed(decimals) : ""));
  const [p3Str, setP3Str] = useState(() => (drawing.p3 != null ? drawing.p3.toFixed(decimals) : ""));
  const [slStr, setSlStr] = useState(() =>
    drawing.stopPrice != null ? drawing.stopPrice.toFixed(decimals) : "",
  );
  const [tpStr, setTpStr] = useState(() =>
    drawing.targetPrice != null ? drawing.targetPrice.toFixed(decimals) : "",
  );
  const prefersReducedMotion = useReducedMotion();
  const popoverTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.18, ease: [0.22, 1, 0.36, 1] as const };

  useEffect(() => {
    setP1Str(drawing.p1.toFixed(decimals));
    setP2Str(drawing.p2 != null ? drawing.p2.toFixed(decimals) : "");
    setP3Str(drawing.p3 != null ? drawing.p3.toFixed(decimals) : "");
    setSlStr(drawing.stopPrice != null ? drawing.stopPrice.toFixed(decimals) : "");
    setTpStr(drawing.targetPrice != null ? drawing.targetPrice.toFixed(decimals) : "");
  }, [drawing.id, drawing.p1, drawing.p2, drawing.p3, drawing.stopPrice, drawing.targetPrice, decimals]);

  const isPosition = !isMulti && (drawing.type === "position_long" || drawing.type === "position_short");
  const supportsFill = activeList.every(
    (d) =>
      d.type === "fvg_box" ||
      d.type === "rect" ||
      d.type === "fib_retracement" ||
      d.type === "channel",
  );
  const isAllText = activeList.every((d) => d.type === "text");
  const hasP2Price =
    drawing.p2 != null &&
    drawing.type !== "horizontal" &&
    drawing.type !== "horizontal_ray" &&
    drawing.type !== "vertical" &&
    drawing.type !== "crossline" &&
    drawing.type !== "text" &&
    !isPosition;

  const commitCoords = (e: React.FormEvent) => {
    e.preventDefault();
    const patch: Partial<ChartDrawing> = {};
    const v1 = Number(p1Str);
    if (Number.isFinite(v1)) patch.p1 = v1;
    if (hasP2Price) {
      const v2 = Number(p2Str);
      if (Number.isFinite(v2)) patch.p2 = v2;
    }
    if (drawing.type === "channel") {
      const v3 = Number(p3Str);
      if (Number.isFinite(v3)) patch.p3 = v3;
    }
    if (isPosition) {
      const sl = Number(slStr);
      const tp = Number(tpStr);
      if (Number.isFinite(sl)) patch.stopPrice = sl;
      if (Number.isFinite(tp)) patch.targetPrice = tp;
    }
    onUpdate(patch);
  };

  const applyRrPreset = (ratio: number) => {
    const entry = Number(p1Str);
    const stop = Number(slStr);
    if (!Number.isFinite(entry) || !Number.isFinite(stop)) return;
    const risk = Math.abs(entry - stop);
    if (risk <= 0) return;
    const isLong = drawing.type === "position_long";
    const nextTp = isLong ? entry + risk * ratio : entry - risk * ratio;
    setTpStr(nextTp.toFixed(decimals));
    onUpdate({ p1: entry, stopPrice: stop, targetPrice: nextTp });
  };

  return (
    <div
      className={cn(
        "pointer-events-none absolute left-[calc((100%-var(--aurora-price-scale-width,64px))/2)] top-[calc(var(--desk-chart-top-inset,0px)+7rem)] z-[27] -translate-x-1/2 w-64 max-w-[calc(100%-var(--aurora-price-scale-width,64px)-16px)] sm:left-1/2 sm:top-[calc(var(--desk-chart-top-inset,0px)+3.25rem)]",
        isOpenToolbar && "sm:left-[calc(50%+23px)]",
      )}
    >
      <motion.div
        data-testid="drawing-properties-popover"
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            onClose();
            return;
          }
          e.stopPropagation();
        }}
        initial={prefersReducedMotion ? false : { opacity: 0, y: -8, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.96 }}
        transition={popoverTransition}
        className={cn(
          "pointer-events-auto flex w-full origin-top flex-col gap-2 rounded-2xl p-2.5 text-micro font-mono",
          FROSTED_CHART_HUD_CARD,
        )}
      >
      <div className="flex items-center justify-between border-b border-border/60 pb-1">
        <span className="font-semibold text-foreground">
          {isMulti
            ? isVi
              ? `Thuộc tính chung (${activeList.length})`
              : `Common Properties (${activeList.length})`
            : isVi
              ? "Thông số & Tọa độ"
              : "Coordinates & Style"}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={onClose}
          aria-label={isVi ? "Đóng thông số" : "Close properties"}
          className="h-5 w-5 p-0"
        >
          <XIcon className="size-3" aria-hidden="true" />
        </Button>
      </div>

      {!isMulti && drawing.type !== "vertical" && drawing.type !== "path" && drawing.type !== "brush" && (
        <form onSubmit={commitCoords} className="flex flex-col gap-1.5">
          <div className="grid grid-cols-2 gap-1.5">
            <label className="flex flex-col gap-0.5 text-muted-foreground">
              <span>{isPosition ? "Entry" : "P1"}</span>
              <Input
                value={p1Str}
                onChange={(e) => setP1Str(e.target.value)}
                inputMode="decimal"
                className="h-6 px-1.5 text-micro font-mono text-foreground"
              />
            </label>
            {hasP2Price && (
              <label className="flex flex-col gap-0.5 text-muted-foreground">
                <span>P2</span>
                <Input
                  value={p2Str}
                  onChange={(e) => setP2Str(e.target.value)}
                  inputMode="decimal"
                  className="h-6 px-1.5 text-micro font-mono text-foreground"
                />
              </label>
            )}
            {drawing.type === "channel" && (
              <label className="flex flex-col gap-0.5 text-muted-foreground">
                <span>P3</span>
                <Input
                  value={p3Str}
                  onChange={(e) => setP3Str(e.target.value)}
                  inputMode="decimal"
                  className="h-6 px-1.5 text-micro font-mono text-foreground"
                />
              </label>
            )}
            {isPosition && (
              <>
                <label className="flex flex-col gap-0.5 text-bear">
                  <span>SL</span>
                  <Input
                    value={slStr}
                    onChange={(e) => setSlStr(e.target.value)}
                    inputMode="decimal"
                    className="h-6 px-1.5 text-micro font-mono text-foreground"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-bull">
                  <span>TP</span>
                  <Input
                    value={tpStr}
                    onChange={(e) => setTpStr(e.target.value)}
                    inputMode="decimal"
                    className="h-6 px-1.5 text-micro font-mono text-foreground"
                  />
                </label>
              </>
            )}
          </div>
          <div className="flex items-center justify-between gap-1">
            {isPosition ? (
              <div className="flex items-center gap-1">
                {[1, 2, 3].map((r) => (
                  <Button
                    key={r}
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => applyRrPreset(r)}
                    className="h-5 px-1.5 text-micro"
                  >
                    {`1:${r}`}
                  </Button>
                ))}
              </div>
            ) : (
              <span />
            )}
            <Button type="submit" variant="secondary" size="xs" className="h-5 px-2 text-micro">
              <CheckIcon className="size-3 mr-1" aria-hidden="true" />
              {isVi ? "Áp dụng" : "Apply"}
            </Button>
          </div>
        </form>
      )}

      {supportsFill && (
        <div className="flex items-center justify-between gap-1 border-t border-border/50 pt-1.5">
          <span className="text-muted-foreground">{isVi ? "Độ mờ nền" : "Fill"}</span>
          <div className="flex items-center gap-1">
            {OPACITY_PRESETS.map((op) => {
              const active = Math.abs((drawing.fillOpacity ?? 0.14) - op) < 0.03;
              return (
                <Button
                  key={op}
                  type="button"
                  variant={active ? "secondary" : "ghost"}
                  size="xs"
                  onClick={() => onUpdate({ fillOpacity: op })}
                  className="h-5 px-1.5 text-micro tabular-nums"
                >
                  {Math.round(op * 100)}%
                </Button>
              );
            })}
          </div>
        </div>
      )}

      {isAllText && (
        <div className="flex items-center justify-between gap-1 border-t border-border/50 pt-1.5">
          <div className="flex items-center gap-1">
            <span className="text-muted-foreground">{isVi ? "Cỡ chữ" : "Size"}</span>
            {FONT_SIZE_OPTIONS.map((opt) => (
              <Button
                key={opt.id}
                type="button"
                variant={(drawing.fontSize ?? "md") === opt.id ? "secondary" : "ghost"}
                size="xs"
                onClick={() => onUpdate({ fontSize: opt.id })}
                className="h-5 w-5 p-0 text-micro"
              >
                {opt.label}
              </Button>
            ))}
          </div>
          <Button
            type="button"
            variant={activeList.every((d) => d.showBg !== false) ? "secondary" : "ghost"}
            size="xs"
            onClick={() => onUpdate({ showBg: !activeList.every((d) => d.showBg !== false) })}
            className="h-5 px-1.5 text-micro"
          >
            {isVi ? "Nền hộp" : "Box BG"}
          </Button>
        </div>
      )}

      {onReorder && (
        <div className="flex items-center justify-between gap-1 border-t border-border/50 pt-1.5">
          <span className="text-muted-foreground">{isVi ? "Thứ tự lớp" : "Z-Order"}</span>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => onReorder("front")}
              className="h-5 gap-1 px-1.5 text-micro"
            >
              <ArrowUpToLineIcon className="size-3" aria-hidden="true" />
              {isVi ? "Lên trên" : "Front"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => onReorder("back")}
              className="h-5 gap-1 px-1.5 text-micro"
            >
              <ArrowDownToLineIcon className="size-3" aria-hidden="true" />
              {isVi ? "Xuống dưới" : "Back"}
            </Button>
          </div>
        </div>
      )}
      </motion.div>
    </div>
  );
}

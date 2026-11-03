"use client";

import React, { memo } from "react";
import {
  MousePointer2Icon,
  TrendingUpIcon,
  MinusIcon,
  SquareIcon,
  ArrowUpRightIcon,
  ArrowDownRightIcon,
  RulerIcon,
  MagnetIcon,
  RotateCcwIcon,
  Trash2Icon,
  SearchIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { DrawingToolType, MagnetMode } from "./drawing-tools";

export interface DrawingToolbarProps {
  activeTool: DrawingToolType;
  onSelectTool: (tool: DrawingToolType) => void;
  magnetMode: MagnetMode;
  onCycleMagnet: () => void;
  isMagnifierActive: boolean;
  onToggleMagnifier: () => void;
  magnifierTf: string;
  onChangeMagnifierTf: (tf: "m1" | "m5" | "m15") => void;
  onUndo: () => void;
  onClear: () => void;
  canUndo: boolean;
  hasDrawings: boolean;
  className?: string;
}

export const DrawingToolbar = memo(function DrawingToolbar({
  activeTool,
  onSelectTool,
  magnetMode,
  onCycleMagnet,
  isMagnifierActive,
  onToggleMagnifier,
  magnifierTf,
  onChangeMagnifierTf,
  onUndo,
  onClear,
  canUndo,
  hasDrawings,
  className,
}: DrawingToolbarProps) {
  const tools: Array<{ id: DrawingToolType; label: string; icon: React.ReactNode }> = [
    { id: "cursor", label: "Con trỏ (Pan/Zoom)", icon: <MousePointer2Icon className="size-3.5" /> },
    { id: "trendline", label: "Đường xu hướng (Shift lock 45°)", icon: <TrendingUpIcon className="size-3.5" /> },
    { id: "horizontal", label: "Đường ngang (Level)", icon: <MinusIcon className="size-3.5" /> },
    { id: "fvg_box", label: "Vùng FVG/OB (CE 50%)", icon: <SquareIcon className="size-3.5" /> },
    { id: "position_long", label: "Vị thế Mua (Long Calculator)", icon: <ArrowUpRightIcon className="size-3.5 text-emerald-400" /> },
    { id: "position_short", label: "Vị thế Bán (Short Calculator)", icon: <ArrowDownRightIcon className="size-3.5 text-rose-400" /> },
    { id: "measure", label: "Thước đo khoảng giá & Pips", icon: <RulerIcon className="size-3.5" /> },
  ];

  return (
    <div
      className={cn(
        "flex items-center gap-1 rounded-lg border border-border/60 bg-background/90 p-1 shadow-md backdrop-blur-md text-xs",
        className,
      )}
    >
      {/* Drawing tools buttons */}
      <div className="flex items-center gap-0.5">
        {tools.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onSelectTool(t.id)}
            title={t.label}
            className={cn(
              "flex size-7 items-center justify-center rounded transition",
              activeTool === t.id
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            {t.icon}
          </button>
        ))}
      </div>

      <div className="h-4 w-px bg-border/50 mx-0.5" />

      {/* Magnet Snap Toggle */}
      <button
        type="button"
        onClick={onCycleMagnet}
        title={`Chế độ hút nến OHLC: ${magnetMode.toUpperCase()} (Giữ Ctrl/Cmd để hút tạm thời)`}
        className={cn(
          "flex h-7 items-center gap-1 rounded px-2 font-mono text-[10px] transition",
          magnetMode === "strong"
            ? "bg-purple-500/20 text-purple-400 border border-purple-500/40"
            : magnetMode === "weak"
              ? "bg-sky-500/20 text-sky-400 border border-sky-500/40"
              : "text-muted-foreground hover:bg-accent hover:text-foreground",
        )}
      >
        <MagnetIcon className="size-3.5" />
        <span className="hidden sm:inline capitalize">{magnetMode}</span>
      </button>

      <div className="h-4 w-px bg-border/50 mx-0.5" />

      {/* Vela-style Magnifier Tool */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onToggleMagnifier}
          title="Kính lúp đa khung thời gian (Vela Magnifier Lens): Soi cấu trúc nến M1/M5 trong vùng nến lớn"
          className={cn(
            "flex h-7 items-center gap-1.5 rounded px-2 font-mono text-[10px] transition",
            isMagnifierActive
              ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 font-semibold"
              : "text-muted-foreground hover:bg-accent hover:text-foreground",
          )}
        >
          <SearchIcon className="size-3.5" />
          <span>MAGNIFIER</span>
        </button>

        {isMagnifierActive && (
          <div className="flex items-center rounded border border-border/60 bg-muted/20 p-0.5">
            {(["m1", "m5", "m15"] as const).map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => onChangeMagnifierTf(tf)}
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase transition",
                  magnifierTf === tf
                    ? "bg-cyan-500 text-black font-bold"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tf}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="h-4 w-px bg-border/50 mx-0.5" />

      {/* Undo & Clear */}
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Hoàn tác nét vẽ (Undo Ctrl+Z)"
          className="flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30 disabled:pointer-events-none transition"
        >
          <RotateCcwIcon className="size-3.5" />
        </button>

        <button
          type="button"
          onClick={onClear}
          disabled={!hasDrawings}
          title="Xóa tất cả nét vẽ"
          className="flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-destructive/20 hover:text-destructive disabled:opacity-30 disabled:pointer-events-none transition"
        >
          <Trash2Icon className="size-3.5" />
        </button>
      </div>
    </div>
  );
});

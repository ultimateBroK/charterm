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
import { Button } from "@/components/panelui/button";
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
          <Button
            key={t.id}
            variant={activeTool === t.id ? "default" : "ghost"}
            size="icon-sm"
            onClick={() => onSelectTool(t.id)}
            title={t.label}
            aria-label={t.label}
            className={cn(
              "size-7 rounded",
              activeTool !== t.id && "text-muted-foreground",
            )}
          >
            {t.icon}
          </Button>
        ))}
      </div>

      <div className="h-4 w-px bg-border/50 mx-0.5" />

      {/* Magnet Snap Toggle */}
      <Button
        variant={magnetMode === "off" ? "ghost" : "outline"}
        size="sm"
        onClick={onCycleMagnet}
        title={`Chế độ hút nến OHLC: ${magnetMode.toUpperCase()} (Giữ Ctrl/Cmd để hút tạm thời)`}
        className={cn(
          "h-7 gap-1 rounded px-2 font-mono text-[10px]",
          magnetMode === "strong"
            ? "bg-purple-500/20 text-purple-400 border-purple-500/40 hover:not-disabled:bg-purple-500/25 hover:not-disabled:text-purple-400"
            : magnetMode === "weak"
              ? "bg-sky-500/20 text-sky-400 border-sky-500/40 hover:not-disabled:bg-sky-500/25 hover:not-disabled:text-sky-400"
              : "text-muted-foreground",
        )}
      >
        <MagnetIcon className="size-3.5" />
        <span className="hidden sm:inline capitalize">{magnetMode}</span>
      </Button>

      <div className="h-4 w-px bg-border/50 mx-0.5" />

      {/* Vela-style Magnifier Tool */}
      <div className="flex items-center gap-1">
        <Button
          variant={isMagnifierActive ? "outline" : "ghost"}
          size="sm"
          onClick={onToggleMagnifier}
          title="Kính lúp đa khung thời gian (Vela Magnifier Lens): Soi cấu trúc nến M1/M5 trong vùng nến lớn"
          className={cn(
            "h-7 gap-1.5 rounded px-2 font-mono text-[10px]",
            isMagnifierActive
              ? "bg-cyan-500/20 text-cyan-400 border-cyan-500/40 font-semibold hover:not-disabled:bg-cyan-500/25 hover:not-disabled:text-cyan-400"
              : "text-muted-foreground",
          )}
        >
          <SearchIcon className="size-3.5" />
          <span>MAGNIFIER</span>
        </Button>

        {isMagnifierActive && (
          <div className="flex items-center rounded border border-border/60 bg-muted/20 p-0.5">
            {(["m1", "m5", "m15"] as const).map((tf) => (
              <Button
                key={tf}
                variant={magnifierTf === tf ? "default" : "ghost"}
                size="sm"
                onClick={() => onChangeMagnifierTf(tf)}
                className={cn(
                  "h-auto rounded px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase",
                  magnifierTf === tf
                    ? "bg-cyan-500 text-black font-bold hover:not-disabled:bg-cyan-400"
                    : "text-muted-foreground",
                )}
              >
                {tf}
              </Button>
            ))}
          </div>
        )}
      </div>

      <div className="h-4 w-px bg-border/50 mx-0.5" />

      {/* Undo & Clear */}
      <div className="flex items-center gap-0.5">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onUndo}
          disabled={!canUndo}
          title="Hoàn tác nét vẽ (Undo Ctrl+Z)"
          aria-label="Hoàn tác nét vẽ"
          className="size-7 rounded text-muted-foreground"
        >
          <RotateCcwIcon className="size-3.5" />
        </Button>

        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onClear}
          disabled={!hasDrawings}
          title="Xóa tất cả nét vẽ"
          aria-label="Xóa tất cả nét vẽ"
          className="size-7 rounded text-muted-foreground hover:not-disabled:bg-destructive/20 hover:not-disabled:text-destructive"
        >
          <Trash2Icon className="size-3.5" />
        </Button>
      </div>
    </div>
  );
});

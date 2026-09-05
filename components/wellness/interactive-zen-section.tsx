"use client";

import { useState, useRef } from "react";
import dynamic from "next/dynamic";
import {
  SparklesIcon,
  RefreshCwIcon,
  FishIcon,
  PlusIcon,
  WavesIcon,
  LayoutGridIcon,
  CheckIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import type { KoiPondHandle, PondTheme } from "./koi-pond-canvas";
import { WoodenFishModal } from "./wooden-fish-modal";
import { cn } from "@/lib/utils";

// Canvas engine is heavy — load only when the interactive section actually renders
const KoiPondCanvas = dynamic(
  () => import("./koi-pond-canvas").then((m) => m.KoiPondCanvas),
);

export type MokugyoPosition =
  | "center"
  | "bottom-right"
  | "bottom-left"
  | "top-right"
  | "top-left"
  | "hidden";

const POSITION_OPTIONS: Array<{
  id: MokugyoPosition;
  label: string;
  desc: string;
  icon: string;
}> = [
  { id: "center", label: "Chính Giữa Hồ", desc: "Mõ gỗ nổi bật ở trung tâm để thiền định", icon: "🎯" },
  { id: "bottom-right", label: "Góc Dưới Phải", desc: "Thu gọn góc phải, ngắm toàn cảnh hồ", icon: "↘️" },
  { id: "bottom-left", label: "Góc Dưới Trái", desc: "Thu gọn góc trái phía dưới", icon: "↙️" },
  { id: "top-right", label: "Góc Trên Phải", desc: "Thu gọn góc phải phía trên", icon: "↗️" },
  { id: "top-left", label: "Góc Trên Trái", desc: "Thu gọn góc trái phía trên", icon: "↖️" },
  { id: "hidden", label: "Ẩn Mõ Gỗ", desc: "Ẩn hoàn toàn để ngắm trọn đàn cá Koi", icon: "👁️" },
];

const POND_THEME_OPTIONS: Array<{
  id: PondTheme;
  label: string;
  badgeColor: string;
  dotColor: string;
}> = [
  { id: "emerald", label: "Ngọc Bích", badgeColor: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30", dotColor: "#10b981" },
  { id: "sunset", label: "Hoàng Hôn", badgeColor: "bg-amber-500/20 text-amber-400 border-amber-500/30", dotColor: "#f59e0b" },
  { id: "midnight", label: "Dạ Nguyệt", badgeColor: "bg-indigo-500/20 text-indigo-400 border-indigo-500/30", dotColor: "#6366f1" },
];

export function InteractiveZenSection() {
  const pondRef = useRef<KoiPondHandle | null>(null);

  const [theme, setTheme] = useState<PondTheme>("emerald");
  const [interactiveMode, setInteractiveMode] = useState<"ripple" | "feed">("feed");
  const [foodFedCount, setFoodFedCount] = useState(0);
  const [mokugyoPos, setMokugyoPos] = useState<MokugyoPosition>("center");
  const [posPopoverOpen, setPosPopoverOpen] = useState(false);

  // Called when Mokugyo is struck to create a shockwave in the pond
  const handleMokugyoStrike = () => {
    if (pondRef.current) {
      pondRef.current.createMokugyoShockwave();
    }
  };

  const handleFoodConsumed = (amount: number) => {
    setFoodFedCount((prev) => prev + amount);
  };

  const handleCycleTheme = () => {
    const themes: PondTheme[] = ["emerald", "sunset", "midnight"];
    const nextIdx = (themes.indexOf(theme) + 1) % themes.length;
    setTheme(themes[nextIdx]);
  };

  // Get position style classes for the Wooden Fish wrapper
  const getPositionClasses = () => {
    switch (mokugyoPos) {
      case "bottom-right":
        return "absolute right-3 sm:right-5 bottom-12 z-20 w-60 sm:w-68 max-w-[280px] animate-in fade-in slide-in-from-bottom-3 duration-200";
      case "bottom-left":
        return "absolute left-3 sm:left-5 bottom-12 z-20 w-60 sm:w-68 max-w-[280px] animate-in fade-in slide-in-from-bottom-3 duration-200";
      case "top-right":
        return "absolute right-3 sm:right-5 top-3 z-20 w-60 sm:w-68 max-w-[280px] animate-in fade-in slide-in-from-top-3 duration-200";
      case "top-left":
        return "absolute left-3 sm:left-5 top-3 z-20 w-60 sm:w-68 max-w-[280px] animate-in fade-in slide-in-from-top-3 duration-200";
      case "center":
      default:
        return "relative z-10 p-2 max-w-sm w-full mx-auto animate-in fade-in zoom-in-95 duration-200";
    }
  };

  return (
    <div className="flex flex-col h-full gap-2">
      {/* Sleek, Single-Row Top Header Bar */}
      <div className="shrink-0 rounded-full border border-emerald-500/20 glass-surface px-3 sm:px-4 py-1.5 flex items-center justify-between gap-2 backdrop-blur-3xl shadow-xs overflow-x-auto scrollbar-none">
        {/* Left: Branding & Active Theme Badge */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="size-7 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500 shrink-0">
            <FishIcon className="size-3.5 animate-pulse" />
          </div>
          <div className="flex items-center gap-1.5">
            <h3 className="text-xs font-bold text-foreground whitespace-nowrap">Hồ Cá Koi & Mõ Gỗ</h3>
            <span
              className={cn(
                "inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-full border",
                POND_THEME_OPTIONS.find((t) => t.id === theme)?.badgeColor
              )}
            >
              <span
                className="size-1.5 rounded-full animate-pulse"
                style={{ backgroundColor: POND_THEME_OPTIONS.find((t) => t.id === theme)?.dotColor }}
              />
              <span>{POND_THEME_OPTIONS.find((t) => t.id === theme)?.label}</span>
            </span>
          </div>
        </div>

        {/* Right: Quick Action Controls in a unified sleek row */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Feed Mode Toggle */}
          <Button
            type="button"
            onClick={() => setInteractiveMode(interactiveMode === "feed" ? "ripple" : "feed")}
            variant={interactiveMode === "feed" ? "default" : "outline"}
            size="sm"
            className={cn(
              "rounded-full h-7 text-[11px] font-bold gap-1 cursor-pointer transition-all px-3",
              interactiveMode === "feed"
                ? "bg-amber-500 hover:bg-amber-600 text-black border-amber-400 shadow-2xs"
                : "border-border/40 hover:bg-muted/50 text-foreground"
            )}
            title="Chuyển chế độ Thả Mồi / Tạo Gợn Sóng"
          >
            {interactiveMode === "feed" ? (
              <>
                <span>🍞</span>
                <span>Thả Mồi</span>
              </>
            ) : (
              <>
                <WavesIcon className="size-3 text-cyan-500" />
                <span>Gợn Sóng</span>
              </>
            )}
          </Button>

          {/* Add Koi Button */}
          <Button
            type="button"
            onClick={() => pondRef.current?.addKoi()}
            variant="outline"
            size="sm"
            className="rounded-full h-7 text-[11px] font-semibold gap-1 border-border/40 hover:bg-muted/50 cursor-pointer px-2.5"
            title="Thêm một chú cá Koi vào hồ"
          >
            <PlusIcon className="size-3 text-emerald-500" />
            <span className="hidden sm:inline">Thêm Cá</span>
          </Button>

          {/* Change Theme Button */}
          <Button
            type="button"
            onClick={handleCycleTheme}
            variant="outline"
            size="sm"
            className="rounded-full h-7 text-[11px] font-semibold gap-1 border-border/40 hover:bg-muted/50 cursor-pointer px-2.5"
            title="Đổi cảnh sắc nước hồ"
          >
            <RefreshCwIcon className="size-3 text-amber-500" />
            <span className="hidden sm:inline">Cảnh Sắc</span>
          </Button>

          {/* Mokugyo Position Selector Popover */}
          <Popover open={posPopoverOpen} onOpenChange={setPosPopoverOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={cn(
                  "rounded-full h-7 px-2.5 text-[11px] font-semibold gap-1 border-border/40 hover:bg-muted/50 cursor-pointer",
                  mokugyoPos !== "hidden" && "bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-300"
                )}
                title="Chọn vị trí đặt Mõ Gỗ trên hồ cá"
              >
                <LayoutGridIcon className="size-3 text-amber-500" />
                <span className="hidden sm:inline">Vị Trí Mõ</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              sideOffset={8}
              className="w-72 p-3 rounded-2xl bg-background/95 dark:bg-zinc-950/95 border border-amber-500/30 backdrop-blur-2xl shadow-2xl z-50 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between pb-1.5 border-b border-border/40">
                <div className="flex items-center gap-1.5">
                  <SparklesIcon className="size-3.5 text-amber-500" />
                  <h4 className="text-xs font-bold text-foreground">Vị Trí Mõ Gỗ</h4>
                </div>
                <span className="text-[10px] text-muted-foreground">Chọn điểm đặt</span>
              </div>

              <div className="flex flex-col gap-1">
                {POSITION_OPTIONS.map((pos) => {
                  const isSelected = mokugyoPos === pos.id;
                  return (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() => {
                        setMokugyoPos(pos.id);
                        setPosPopoverOpen(false);
                      }}
                      className={cn(
                        "flex items-center justify-between p-2 rounded-xl text-left transition-all cursor-pointer",
                        isSelected
                          ? "bg-amber-500/15 border border-amber-500/40 text-amber-900 dark:text-amber-200"
                          : "hover:bg-muted/50 text-foreground border border-transparent"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-base leading-none">{pos.icon}</span>
                        <div className="flex flex-col">
                          <span className="text-xs font-bold">{pos.label}</span>
                          <span className="text-[10px] text-muted-foreground line-clamp-1">{pos.desc}</span>
                        </div>
                      </div>
                      {isSelected && <CheckIcon className="size-4 text-amber-500 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* Main Kinetic Zen Workspace (Koi Pond Canvas + Mokugyo Wooden Fish) */}
      <div className="flex-1 min-h-0 rounded-3xl sm:rounded-[2.25rem] border border-emerald-500/15 glass-surface relative overflow-hidden flex flex-col items-center justify-center shadow-xs backdrop-blur-3xl">
        {/* Full 60FPS Continuous Koi Pond Canvas */}
        <KoiPondCanvas
          ref={pondRef}
          theme={theme}
          interactiveMode={interactiveMode}
          onFoodConsumed={handleFoodConsumed}
          className="absolute inset-0 w-full h-full"
        />

        {/* Positioned Mokugyo Wooden Fish Component */}
        {mokugyoPos !== "hidden" && (
          <div className={cn("pointer-events-auto", getPositionClasses())}>
            <WoodenFishModal
              onStrike={handleMokugyoStrike}
              compact={mokugyoPos !== "center"}
            />
          </div>
        )}

        {/* Bottom Food Counter Badge Only */}
        <div className="absolute bottom-3 left-3 sm:left-6 z-10 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-1.5 px-3 py-1 rounded-full bg-background/80 dark:bg-black/70 border border-border/30 backdrop-blur-xl text-[11px] font-medium text-muted-foreground shadow-sm">
            <span className="text-amber-500 font-bold">🍞 {foodFedCount}</span>
            <span>viên thức ăn đã cho</span>
          </div>
        </div>
      </div>
    </div>
  );
}

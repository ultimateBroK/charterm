"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Flower2Icon,
  Volume2Icon,
  VolumeXIcon,
  PlayIcon,
  PauseIcon,
  HeartPulseIcon,
  SparklesIcon,
  ExternalLinkIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ambientAudioEngine } from "@/lib/wellness/ambient-audio";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const AMBIENT_SOUNDS = [
  { id: "rain", label: "Mưa Rào", labelEn: "Rain", emoji: "🌧️" },
  { id: "waves", label: "Sóng Biển", labelEn: "Ocean Waves", emoji: "🌊" },
  { id: "forest", label: "Gió Rừng", labelEn: "Forest Wind", emoji: "🌲" },
  { id: "singing-bowl", label: "Thố Xoay 432Hz", labelEn: "Singing Bowl", emoji: "🧘" },
  { id: "campfire", label: "Lửa Trại", labelEn: "Campfire", emoji: "🔥" },
  { id: "birds", label: "Chim Hót", labelEn: "Birdsong", emoji: "🐦" },
];

export function ZenTopbarPopover() {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const [activeTrack, setActiveTrack] = useState<string | null>(null);
  const [volume, setVolume] = useState(0.4);
  const [isOpen, setIsOpen] = useState(false);

  // Breathing state
  const [isBreathing, setIsBreathing] = useState(false);
  const [breathPhase, setBreathPhase] = useState<"inhale" | "hold" | "exhale">("inhale");
  const [breathCount, setBreathCount] = useState(4);

  useEffect(() => {
    if (!isBreathing) return;
    let timer: NodeJS.Timeout;

    if (breathPhase === "inhale") {
      if (breathCount > 1) {
        timer = setTimeout(() => setBreathCount((c) => c - 1), 1000);
      } else {
        setBreathPhase("hold");
        setBreathCount(7);
      }
    } else if (breathPhase === "hold") {
      if (breathCount > 1) {
        timer = setTimeout(() => setBreathCount((c) => c - 1), 1000);
      } else {
        setBreathPhase("exhale");
        setBreathCount(8);
      }
    } else if (breathPhase === "exhale") {
      if (breathCount > 1) {
        timer = setTimeout(() => setBreathCount((c) => c - 1), 1000);
      } else {
        setBreathPhase("inhale");
        setBreathCount(4);
      }
    }

    return () => clearTimeout(timer);
  }, [isBreathing, breathPhase, breathCount]);

  const handleToggleTrack = (trackId: string) => {
    if (activeTrack === trackId) {
      ambientAudioEngine.stopCurrentSound();
      setActiveTrack(null);
    } else {
      ambientAudioEngine.playTrack(trackId);
      ambientAudioEngine.setVolume(volume);
      setActiveTrack(trackId);
    }
  };

  const handleVolumeChange = (v: number) => {
    setVolume(v);
    ambientAudioEngine.setVolume(v);
  };

  const isPlaying = activeTrack !== null;

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            "size-8 rounded-lg transition-all",
            isPlaying
              ? "text-emerald-400 bg-emerald-500/20 shadow-xs shadow-emerald-500/20"
              : "text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10",
          )}
          title={isVi ? "Zen Soundscape & Tâm Lý" : "Zen Soundscape & Focus"}
        >
          <Flower2Icon
            className={cn("size-4", isPlaying ? "animate-spin-slow text-emerald-400" : "")}
          />
        </Button>
      </PopoverTrigger>

      <PopoverContent
        side="bottom"
        align="end"
        className="w-80 p-3.5 glass-surface border-border/30 rounded-2xl shadow-xl space-y-3"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border/20 pb-2">
          <div className="flex items-center gap-2">
            <div className="flex size-6 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <Flower2Icon className="size-3.5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-foreground">Zen Soundscape</h4>
              <p className="text-[10px] text-muted-foreground font-mono">
                {isPlaying ? (isVi ? "Đang phát âm thanh" : "Audio Playing") : (isVi ? "Thư giãn & Tập trung" : "Focus & Relaxation")}
              </p>
            </div>
          </div>

          <Link
            href="/zen"
            onClick={() => setIsOpen(false)}
            className="text-[10px] text-emerald-400 hover:underline flex items-center gap-1 font-mono"
          >
            <span>{isVi ? "Mở Zen Space" : "Full Space"}</span>
            <ExternalLinkIcon className="size-2.5" />
          </Link>
        </div>

        {/* Ambient Sounds Grid */}
        <div className="space-y-1.5">
          <div className="text-[10px] uppercase font-mono tracking-wider text-muted-foreground">
            {isVi ? "Âm thanh thư giãn" : "Ambient Sounds"}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {AMBIENT_SOUNDS.map((s) => {
              const active = activeTrack === s.id;
              return (
                <button
                  key={s.id}
                  onClick={() => handleToggleTrack(s.id)}
                  className={cn(
                    "flex items-center gap-2 p-2 rounded-xl text-left text-xs transition-all border",
                    active
                      ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300 font-bold shadow-xs"
                      : "bg-muted/30 hover:bg-muted/60 text-muted-foreground border-transparent hover:text-foreground",
                  )}
                >
                  <span className="text-sm">{s.emoji}</span>
                  <span className="truncate text-[11px]">{isVi ? s.label : s.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Volume Slider */}
        {isPlaying && (
          <div className="flex items-center gap-2 pt-1 border-t border-border/15">
            <Volume2Icon className="size-3.5 text-muted-foreground shrink-0" />
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
              className="w-full accent-emerald-500 h-1.5 bg-muted rounded-lg cursor-pointer"
            />
            <span className="text-[10px] font-mono text-muted-foreground w-7 text-right">
              {Math.round(volume * 100)}%
            </span>
          </div>
        )}

        {/* 4-7-8 Mini Breathing Box */}
        <div className="p-2.5 glass-inset rounded-xl border border-border/20 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-400">
              <HeartPulseIcon className="size-3.5" />
              <span>{isVi ? "Bài tập thở 4-7-8" : "4-7-8 Breathing"}</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setIsBreathing(!isBreathing);
                setBreathPhase("inhale");
                setBreathCount(4);
              }}
              className="h-6 text-[10px] px-2 rounded-md bg-rose-500/15 text-rose-300 hover:bg-rose-500/25"
            >
              {isBreathing ? (isVi ? "Dừng" : "Stop") : (isVi ? "Bắt đầu" : "Start")}
            </Button>
          </div>

          {isBreathing && (
            <div className="text-center py-1">
              <div className="text-xs font-semibold text-foreground capitalize">
                {breathPhase === "inhale"
                  ? (isVi ? "Hít vào nhẹ nhàng" : "Inhale")
                  : breathPhase === "hold"
                    ? (isVi ? "Giữ hơi thở" : "Hold")
                    : (isVi ? "Thở ra từ từ" : "Exhale")}
              </div>
              <div className="text-2xl font-mono font-black text-rose-400 mt-0.5">
                {breathCount}s
              </div>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

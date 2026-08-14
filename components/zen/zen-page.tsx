"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";

const EmeraldAurora = dynamic(
  () =>
    import("@/components/effects/emerald-aurora").then((m) => m.EmeraldAurora),
  { ssr: false },
);
import {
  Flower2Icon,
  HeartPulseIcon,
  TreesIcon,
  EyeIcon,
  SparklesIcon,
  FishIcon,
  Volume2Icon,
  VolumeXIcon,
  PaletteIcon,
  SmileIcon,
  SlidersHorizontalIcon,
  XIcon,
  CheckIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BreathworkSection } from "@/components/wellness/breathwork-section";
import { TouchGrassSection } from "@/components/wellness/touch-grass-section";
import { PostureEyecareSection } from "@/components/wellness/posture-eyecare-section";
import { InteractiveZenSection } from "@/components/wellness/interactive-zen-section";
import { NetflixTransition } from "./netflix-transition";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { ReturnToChartLabButton } from "@/components/layout/return-to-chart-lab-button";
import { SpaceBrandBadge } from "@/components/layout/space-brand-badge";
import { ambientAudioEngine } from "@/lib/wellness/ambient-audio";
import { useWellnessStore } from "@/lib/wellness/store";
import type { ZenTheme } from "@/lib/wellness/types";
import { cn } from "@/lib/utils";

const ZEN_NAV_ITEMS = [
  {
    id: "breath",
    fullLabel: "Hơi Thở Thả Lỏng",
    shortLabel: "Hơi Thở",
    icon: HeartPulseIcon,
    color: "text-rose-500",
    activePillStyle: "bg-rose-500/15 dark:bg-rose-500/25 border-rose-500/40 text-rose-950 dark:text-rose-100",
  },
  {
    id: "grass",
    fullLabel: "Chạm Cỏ & Đi Dạo",
    shortLabel: "Chạm Cỏ",
    icon: TreesIcon,
    color: "text-emerald-500",
    activePillStyle: "bg-emerald-500/15 dark:bg-emerald-500/25 border-emerald-500/40 text-emerald-950 dark:text-emerald-100",
  },
  {
    id: "posture",
    fullLabel: "Mắt & Cột Sống",
    shortLabel: "Mắt & Cột Sống",
    icon: EyeIcon,
    color: "text-cyan-500",
    activePillStyle: "bg-cyan-500/15 dark:bg-cyan-500/25 border-cyan-500/40 text-cyan-950 dark:text-cyan-100",
  },
  {
    id: "zen-canvas",
    fullLabel: "Hồ Cá Koi & Mõ Gỗ",
    shortLabel: "Ao Cá & Mõ",
    icon: FishIcon,
    color: "text-amber-500",
    activePillStyle: "bg-amber-500/15 dark:bg-amber-500/25 border-amber-500/40 text-amber-950 dark:text-amber-100",
  },
];

const AMBIENT_SOUNDS = [
  { id: "rain", label: "Mưa Rào", emoji: "🌧️", desc: "Tiếng mưa rơi nhẹ êm tai ngoài hiên" },
  { id: "waves", label: "Sóng Biển", emoji: "🌊", desc: "Sóng biển vỗ rì rào bãi cát êm dịu" },
  { id: "bamboo", label: "Suối Rừng", emoji: "🎋", desc: "Tiếng suối róc rách & nước chảy thanh mát" },
  { id: "singing-bowl", label: "Thố Xoay", emoji: "🧘", desc: "Tần số chuông xoay Tây Tạng 432Hz" },
  { id: "forest", label: "Gió Rừng", emoji: "🌲", desc: "Tiếng gió lướt qua tán thông râm ran" },
  { id: "campfire", label: "Lửa Trại", emoji: "🔥", desc: "Tiếng củi reo tanh tách ấm cúng" },
  { id: "birds", label: "Chim Hót", emoji: "🐦", desc: "Tiếng chim hót trong trẻo sớm mai" },
  { id: "wind-chimes", label: "Chuông Gió", emoji: "🎐", desc: "Tiếng chuông gió ngân vang thanh tịnh" },
];

export function ZenPage() {
  const [activeTab, setActiveTab] = useState<string>("breath");
  const [showNetflixTransition, setShowNetflixTransition] = useState(true);
  const [activeAudioTrack, setActiveAudioTrack] = useState<string | null>(null);
  const [audioVolume, setAudioVolume] = useState(0.4);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const { zenTheme, setZenTheme } = useWellnessStore();

  const handleToggleAudio = (trackId: string) => {
    if (activeAudioTrack === trackId) {
      ambientAudioEngine.stopCurrentSound();
      setActiveAudioTrack(null);
    } else {
      ambientAudioEngine.playTrack(trackId);
      setActiveAudioTrack(trackId);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const vol = parseFloat(e.target.value);
    setAudioVolume(vol);
    ambientAudioEngine.setVolume(vol);
  };

  // Dynamic WebGL Aurora colorStops configured per Vibe Theme (React Bits Aurora)
  const getThemeClasses = () => {
    switch (zenTheme) {
      case "sunset":
        return {
          colorStops: ["#d97706", "#f59e0b", "#fbbf24"],
          pill: "bg-amber-500/15 dark:bg-gradient-to-r dark:from-amber-600/25 dark:to-orange-500/20 border-amber-500/30 text-amber-900 dark:text-amber-200",
        };
      case "midnight":
        return {
          colorStops: ["#5227FF", "#7cff67", "#5227FF"],
          pill: "bg-purple-500/15 dark:bg-gradient-to-r dark:from-purple-600/25 dark:to-indigo-500/20 border-purple-500/30 text-purple-900 dark:text-purple-200",
        };
      case "sage":
      default:
        return {
          colorStops: ["#059669", "#10b981", "#6ee7b7"],
          pill: "bg-emerald-500/15 dark:bg-gradient-to-r dark:from-emerald-600/25 dark:to-teal-500/20 border-emerald-500/30 text-emerald-900 dark:text-emerald-200",
        };
    }
  };

  const themeStyle = getThemeClasses();
  const currentPlayingTrack = AMBIENT_SOUNDS.find((s) => s.id === activeAudioTrack);

  return (
    <div className="relative h-dvh w-full overflow-hidden p-2 sm:p-2.5 gap-2 sm:gap-2.5 flex flex-col bg-background dark:bg-black text-foreground antialiased selection:bg-emerald-500/30 font-sans transition-colors duration-300">
      {/* Netflix Cinematic Intro Overlay */}
      {showNetflixTransition && (
        <NetflixTransition onComplete={() => setShowNetflixTransition(false)} />
      )}

      {/* Main Sanctuary UI */}
      <div
        className={cn(
          "flex flex-col w-full h-full flex-1 gap-2 sm:gap-2.5 overflow-hidden transition-opacity duration-500",
          showNetflixTransition ? "opacity-0 pointer-events-none invisible" : "opacity-100 visible"
        )}
      >
        {/* React Bits WebGL Aurora Background — Confined around the top nav bar with soft gradient mask */}
        <div className="absolute top-0 left-0 right-0 h-48 sm:h-56 pointer-events-none z-0 overflow-hidden opacity-80 dark:opacity-75 [mask-image:linear-gradient(to_bottom,white_30%,transparent_100%)]">
          <EmeraldAurora
            colorStops={themeStyle.colorStops}
            amplitude={1.0}
            blend={0.9}
            speed={0.8}
          />
        </div>

        {/* Multi-Screen Adaptive Topbar Header */}
        <header className="glass-surface border border-border/40 rounded-3xl p-1.5 sm:px-3.5 sm:py-2 flex flex-col md:flex-row items-center justify-between gap-1.5 sm:gap-2 backdrop-blur-2xl shrink-0 shadow-2xs transition-colors duration-300 z-20 overflow-hidden">
          
          {/* Row 1: Brand & Right Controls (on Mobile) / Integrated Left (on Desktop) */}
          <div className="flex items-center justify-between w-full md:w-auto gap-2 shrink-0">
            {/* Left: Standardized Return to Chart Lab Button & Standardized Space Brand Badge */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <ReturnToChartLabButton compact />
              <div className="h-4 w-px bg-border/40" />
              <SpaceBrandBadge space="zen" />
            </div>

            {/* Right Controls for Mobile/Tablet (< md viewport) */}
            <div className="flex md:hidden items-center gap-1.5 shrink-0">
              {currentPlayingTrack && (
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(true)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300 text-[11px] font-bold cursor-pointer shrink-0"
                  title="Soundscape đang phát"
                >
                  <span className="flex items-end gap-0.5 h-3 shrink-0" aria-hidden="true">
                    <span className="w-0.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                    <span className="w-0.5 h-3 bg-emerald-500 rounded-full animate-pulse" />
                    <span className="w-0.5 h-2 bg-emerald-500 rounded-full animate-pulse" />
                  </span>
                  <span>{currentPlayingTrack.emoji}</span>
                </button>
              )}

              {/* Minimal Icon-Only Settings Button */}
              <Button
                onClick={() => setIsSettingsOpen(true)}
                variant="outline"
                size="icon"
                className={cn(
                  "size-8 rounded-full border transition-all duration-300 cursor-pointer shadow-xs shrink-0",
                  isSettingsOpen || activeAudioTrack
                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                    : "bg-background/60 border-border/50 text-foreground"
                )}
                title="Cài Đặt & Soundscape"
              >
                <SlidersHorizontalIcon className="size-3.5 text-emerald-500" />
              </Button>

              <div className="shrink-0">
                <ThemeToggle />
              </div>
            </div>
          </div>

          {/* Center: Main Segmented Navigation Tab Pills */}
          <nav className="flex items-center gap-0.5 sm:gap-1 overflow-x-auto scrollbar-none py-0.5 sm:py-1 px-1 bg-background/40 dark:bg-black/30 border border-border/30 rounded-full backdrop-blur-xl touch-pan-x w-full md:w-auto shrink min-w-0" aria-label="Zen Space Navigation">
            {ZEN_NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    "group relative flex items-center justify-center gap-1.5 rounded-full px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-bold transition-all duration-300 cursor-pointer whitespace-nowrap shrink-0 flex-1 md:flex-none touch-manipulation",
                    active
                      ? "text-foreground shadow-xs font-extrabold"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
                  )}
                >
                  {active && (
                    <motion.div
                      layoutId="activeZenTopPill"
                      className={cn("absolute inset-0 rounded-full border backdrop-blur-md shadow-xs", item.activePillStyle)}
                      transition={{ type: "spring", stiffness: 350, damping: 30 }}
                    />
                  )}
                  <Icon className={cn("size-3.5 sm:size-4 shrink-0 relative z-10 transition-transform duration-300 group-hover:scale-110", item.color, active && "scale-110")} />
                  <span className="relative z-10 hidden xl:inline">{item.fullLabel}</span>
                  <span className="relative z-10 xl:hidden">{item.shortLabel}</span>
                </button>
              );
            })}
          </nav>

          {/* Right: Sound Active Indicator & Minimal Icon-Only Settings Button (Desktop ≥ md) */}
          <div className="hidden md:flex items-center gap-1.5 sm:gap-2 shrink-0">
            {currentPlayingTrack && (
              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300 text-xs font-bold transition-all duration-300 hover:scale-105 hover:bg-emerald-500/25 cursor-pointer max-w-[140px] truncate shrink-0 shadow-2xs"
                title="Đang phát soundscape tự nhiên — Chạm để tùy chỉnh"
              >
                {/* Animated Equalizer Visualizer */}
                <span className="flex items-end gap-0.5 h-3 shrink-0" aria-hidden="true">
                  <span className="w-0.5 h-2 bg-emerald-500 rounded-full animate-[pulse_0.8s_ease-in-out_infinite]" />
                  <span className="w-0.5 h-3 bg-emerald-500 rounded-full animate-[pulse_0.5s_ease-in-out_infinite_0.2s]" />
                  <span className="w-0.5 h-2 bg-emerald-500 rounded-full animate-[pulse_0.7s_ease-in-out_infinite_0.4s]" />
                </span>
                <span className="text-xs shrink-0">{currentPlayingTrack.emoji}</span>
                <span className="truncate hidden lg:inline">{currentPlayingTrack.label}</span>
              </button>
            )}

            {/* Minimal Icon-Only Settings Button */}
            <Button
              onClick={() => setIsSettingsOpen(true)}
              variant="outline"
              size="icon"
              className={cn(
                "size-8 rounded-full border transition-all duration-300 cursor-pointer shadow-xs shrink-0",
                isSettingsOpen || activeAudioTrack
                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30"
                  : "bg-background/60 border-border/50 text-foreground hover:bg-muted/60"
              )}
              title="Cài Đặt & Soundscape"
            >
              <SlidersHorizontalIcon className="size-3.5 text-emerald-500" />
            </Button>

            <div className="shrink-0">
              <ThemeToggle />
            </div>
          </div>

        </header>

        {/* Main Content Workspace */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 relative z-10">
          <div className="glass-surface border border-border/40 bg-card/40 rounded-3xl sm:rounded-[2.25rem] flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 transition-colors duration-300 shadow-xs backdrop-blur-xl scrollbar-none">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: "easeInOut" }}
                className="w-full h-full"
              >
                {activeTab === "breath" && <BreathworkSection />}
                {activeTab === "grass" && <TouchGrassSection />}
                {activeTab === "posture" && <PostureEyecareSection />}
                {activeTab === "zen-canvas" && <InteractiveZenSection />}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

      </div>

      {/* Floating Settings Sidebar (Sheet / Drawer Overlay) */}
      <AnimatePresence>
        {isSettingsOpen && (
          <>
            {/* Backdrop Blur Overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => setIsSettingsOpen(false)}
              className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 cursor-pointer"
            />

            {/* Floating Glass Sidebar Panel */}
            <motion.aside
              initial={{ x: "100%", opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: "100%", opacity: 0 }}
              transition={{ type: "spring", stiffness: 350, damping: 30 }}
              className="fixed top-2 bottom-2 right-2 w-[340px] sm:w-[380px] max-w-[calc(100vw-16px)] glass-surface border border-emerald-500/20 rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-4 backdrop-blur-3xl z-50 shadow-2xl overflow-y-auto"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-border/30 pb-3.5 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="size-9 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500 shadow-inner">
                    <SlidersHorizontalIcon className="size-4" />
                  </div>
                  <div className="flex flex-col">
                    <h3 className="text-sm font-bold text-foreground">Cài Đặt Zen & Soundscape</h3>
                    <span className="text-[11px] text-muted-foreground">Tùy chỉnh không gian an yên của bạn</span>
                  </div>
                </div>

                <Button
                  onClick={() => setIsSettingsOpen(false)}
                  variant="ghost"
                  size="icon"
                  className="size-8 rounded-xl text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <XIcon className="size-4" />
                </Button>
              </div>

              {/* Main Settings Sections */}
              <div className="flex flex-col gap-5 flex-1 overflow-y-auto pr-1">
                {/* 1. Ambient Soundscape Section */}
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <Volume2Icon className="size-3.5 text-emerald-500" />
                      <span>Âm Thanh Tự Nhiên (Ambient)</span>
                    </span>
                    {activeAudioTrack && (
                      <button
                        type="button"
                        onClick={() => handleToggleAudio(activeAudioTrack)}
                        className="text-[10px] text-rose-500 hover:underline font-semibold cursor-pointer"
                      >
                        Tắt âm thanh
                      </button>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    {AMBIENT_SOUNDS.map((snd) => {
                      const isPlaying = activeAudioTrack === snd.id;
                      return (
                        <button
                          key={snd.id}
                          type="button"
                          onClick={() => handleToggleAudio(snd.id)}
                          className={cn(
                            "flex items-center justify-between p-2.5 rounded-2xl border text-left transition-all duration-200 cursor-pointer touch-manipulation",
                            isPlaying
                              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-200 shadow-xs"
                              : "bg-background/40 border-border/40 hover:bg-background/80 hover:border-emerald-500/25"
                          )}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-lg">{snd.emoji}</span>
                            <div className="flex flex-col min-w-0">
                              <span className="text-xs font-bold leading-tight">{snd.label}</span>
                              <span className="text-[10px] text-muted-foreground leading-tight">{snd.desc}</span>
                            </div>
                          </div>

                          {isPlaying ? (
                            <span className="size-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
                              <CheckIcon className="size-3.5" />
                            </span>
                          ) : (
                            <span className="text-[10px] text-muted-foreground font-semibold px-2 py-0.5 rounded-lg border border-border/40">
                              Phát
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Volume Slider */}
                  <div className="p-3 rounded-2xl bg-muted/40 border border-border/30 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
                      <span>Âm lượng Soundscape:</span>
                      <span className="font-mono text-emerald-600 dark:text-emerald-400">{Math.round(audioVolume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={audioVolume}
                      onChange={handleVolumeChange}
                      className="w-full h-1.5 accent-emerald-500 cursor-pointer"
                    />
                  </div>
                </div>

                {/* 2. Vibe Theme Selector */}
                <div className="flex flex-col gap-2.5">
                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <PaletteIcon className="size-3.5 text-emerald-500" />
                    <span>Tông Màu Vibe Không Gian</span>
                  </span>

                  <div className="grid grid-cols-1 gap-2">
                    {[
                      { id: "sage", name: "🌿 Rừng Sương (Sage)", desc: "Xanh lá mát mẻ & dịu êm" },
                      { id: "sunset", name: "🌅 Hoàng Hôn (Sunset)", desc: "Tông hổ phách ấm áp" },
                      { id: "midnight", name: "🌌 Đêm Tĩnh Lặng (Midnight)", desc: "Xanh chàm đắm chìm" },
                    ].map((t) => {
                      const selected = zenTheme === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setZenTheme(t.id as ZenTheme)}
                          className={cn(
                            "flex items-center justify-between p-2.5 rounded-2xl border text-left transition-all duration-200 cursor-pointer",
                            selected
                              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-200 shadow-xs"
                              : "bg-background/40 border-border/40 hover:bg-background/80"
                          )}
                        >
                          <div className="flex flex-col">
                            <span className="text-xs font-bold">{t.name}</span>
                            <span className="text-[10px] text-muted-foreground">{t.desc}</span>
                          </div>

                          {selected && <CheckIcon className="size-4 text-emerald-500" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Footer Quote */}
              <div className="p-3 rounded-2xl bg-emerald-500/5 border border-emerald-500/15 flex flex-col gap-1 shrink-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <SmileIcon className="size-3.5 text-emerald-500" />
                  <span>Lời nhắn Zen</span>
                </div>
                <p className="text-[10px] text-muted-foreground italic leading-relaxed">
                  &quot;Tận hưởng từng nhịp thở chậm. Sự bình an luôn bắt đầu từ bên trong.&quot;
                </p>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  Flower2Icon,
  HeartPulseIcon,
  TreesIcon,
  EyeIcon,
  SparklesIcon,
  ArrowLeftIcon,
  CandlestickChartIcon,
  SmileIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BreathworkSection } from "@/components/wellness/breathwork-section";
import { TouchGrassSection } from "@/components/wellness/touch-grass-section";
import { PostureEyecareSection } from "@/components/wellness/posture-eyecare-section";
import { InteractiveZenSection } from "@/components/wellness/interactive-zen-section";
import { NetflixTransition } from "./netflix-transition";
import { DualClock } from "@/components/desk/dual-clock";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { cn } from "@/lib/utils";

const ZEN_SIDEBAR_ITEMS = [
  { id: "breath", label: "Breathwork & Reset", sublabel: "Hít thở & Cắt cảm xúc", icon: HeartPulseIcon, color: "text-rose-600 dark:text-rose-400" },
  { id: "grass", label: "Chạm Cỏ & Đi Dạo", sublabel: "Touch Grass Outdoor", icon: TreesIcon, color: "text-emerald-600 dark:text-emerald-400" },
  { id: "posture", label: "Mắt & Tư Thế Ngồi", sublabel: "Bảo vệ mắt & Cột sống", icon: EyeIcon, color: "text-cyan-600 dark:text-cyan-400" },
  { id: "zen-canvas", label: "Interactive Zen Canvas", sublabel: "Âm thanh & Canvas xả stress", icon: SparklesIcon, color: "text-amber-600 dark:text-amber-400" },
];

export function ZenPage() {
  const [activeTab, setActiveTab] = useState<string>("breath");
  const [showNetflixTransition, setShowNetflixTransition] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const activeItem = ZEN_SIDEBAR_ITEMS.find((item) => item.id === activeTab) || ZEN_SIDEBAR_ITEMS[0];

  const handleReturnToChartLab = () => {
    try {
      sessionStorage.setItem("chart-lab:trigger-intro", "1");
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="relative h-dvh w-full overflow-hidden p-2 sm:p-2.5 gap-2 sm:gap-2.5 flex flex-col md:flex-row bg-background dark:bg-black text-foreground antialiased selection:bg-emerald-500/30 font-sans transition-colors duration-300">
      {/* Netflix Cinematic Intro Overlay */}
      {showNetflixTransition && (
        <NetflixTransition onComplete={() => setShowNetflixTransition(false)} />
      )}

      {/* Main UI - Hidden while Netflix intro is running, fades in smoothly when done */}
      <div
        className={cn(
          "flex flex-col md:flex-row w-full h-full flex-1 gap-2 sm:gap-2.5 overflow-hidden transition-opacity duration-500",
          showNetflixTransition ? "opacity-0 pointer-events-none invisible" : "opacity-100 visible"
        )}
      >
        {/* Floating Animated Bio-Luminescent Orbs */}
        <div className="fixed top-[-10%] left-[-5%] size-[550px] bg-emerald-400/20 dark:bg-emerald-600/15 rounded-full blur-[140px] pointer-events-none animate-pulse" />
        <div className="fixed bottom-[-10%] right-[-5%] size-[500px] bg-teal-400/20 dark:bg-teal-500/15 rounded-full blur-[140px] pointer-events-none animate-pulse" />

        {/* Desktop Standalone Zen Sidebar */}
        <aside className="hidden md:flex w-64 shrink-0 glass-surface border border-emerald-500/20 rounded-2xl p-3 flex-col justify-between gap-4 backdrop-blur-2xl z-20 h-full overflow-hidden transition-colors duration-300 shadow-xs">
          <div className="flex flex-col gap-4">
            {/* Top Brand Logo & Return Button */}
            <div className="flex flex-col gap-2.5">
              <Link href="/" onClick={handleReturnToChartLab}>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-start gap-2 rounded-xl px-3 py-2 text-xs font-extrabold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 transition-all duration-300 hover:scale-[1.02] shadow-xs"
                >
                  <ArrowLeftIcon className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                  <CandlestickChartIcon className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Chart Lab</span>
                </Button>
              </Link>

              <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-100/80 dark:bg-black/40 border border-emerald-500/20">
                <div className="size-8 rounded-lg bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.3)] shrink-0">
                  <Flower2Icon className="size-4 animate-spin-slow" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-extrabold text-[11px] tracking-wider uppercase text-slate-900 dark:text-emerald-100 truncate">
                    ZEN SANCTUARY
                  </span>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400/80 font-medium">Không Gian Thư Giãn</span>
                </div>
              </div>
            </div>

            {/* Navigation Items */}
            <nav className="flex flex-col gap-1" aria-label="Zen Space Sidebar">
              {ZEN_SIDEBAR_ITEMS.map((item) => {
                const active = activeTab === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={cn(
                      "group relative flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-all duration-300 cursor-pointer touch-manipulation",
                      active
                        ? "text-slate-900 dark:text-white font-bold"
                        : "text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-foreground hover:bg-slate-200/50 dark:hover:bg-white/5"
                    )}
                  >
                    {active && (
                      <motion.div
                        layoutId="activeZenSidebarPill"
                        className="absolute inset-0 rounded-xl bg-emerald-500/15 dark:bg-gradient-to-r dark:from-emerald-600/30 dark:via-teal-500/25 dark:to-emerald-600/20 border border-emerald-500/30 dark:border-emerald-400/40 shadow-xs dark:shadow-[0_0_20px_rgba(16,185,129,0.3)]"
                        transition={{ type: "spring", stiffness: 400, damping: 30 }}
                      />
                    )}
                    {active && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-0.5 rounded-r-full bg-emerald-500 dark:bg-emerald-400 shadow-[0_0_8px_#10b981] z-10" />
                    )}
                    <Icon className={cn("size-4 shrink-0 relative z-10 transition-transform duration-300 group-hover:scale-110", active ? "text-emerald-600 dark:text-emerald-400 scale-110" : item.color)} />
                    <div className="flex flex-col min-w-0 relative z-10">
                      <span className="text-xs font-extrabold tracking-wide truncate">{item.label}</span>
                      <span className="text-[10px] text-slate-500 dark:text-emerald-100/50 font-normal truncate">{item.sublabel}</span>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom Trader Wellness Quote */}
          <div className="p-3 rounded-xl bg-emerald-50/90 dark:bg-black/60 border border-emerald-500/20 flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <SmileIcon className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Trader Wellness Tip</span>
            </div>
            <p className="text-[10px] text-slate-700 dark:text-muted-foreground leading-relaxed italic">
              &quot;Tâm trí tĩnh lặng và cơ thể khỏe mạnh là chìa khóa duy trì kỷ luật giao dịch dài hạn.&quot;
            </p>
          </div>
        </aside>

        {/* Mobile Top Header & Horizontal Scroll Navigation Bar */}
        <div className="md:hidden glass-surface border border-emerald-500/20 rounded-xl backdrop-blur-2xl flex flex-col overflow-hidden shrink-0">
          <div className="flex items-center justify-between px-3 py-2 border-b border-emerald-500/10 gap-2">
            <Link href="/" onClick={handleReturnToChartLab}>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 gap-1.5 px-2.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 rounded-lg"
              >
                <ArrowLeftIcon className="size-3.5" />
                <span>Chart Lab</span>
              </Button>
            </Link>

            <div className="flex items-center gap-2">
              <Flower2Icon className="size-4 text-emerald-400 animate-spin-slow" />
              <span className="font-extrabold text-xs tracking-wider uppercase text-slate-900 dark:text-emerald-100">
                ZEN
              </span>
            </div>

            <ThemeToggle />
          </div>

          {/* Mobile Compact Horizontal Scroll Tabs */}
          <nav className="flex items-center gap-1.5 overflow-x-auto px-3 py-2 scrollbar-none touch-pan-x">
            {ZEN_SIDEBAR_ITEMS.map((item) => {
              const active = activeTab === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    "flex items-center gap-1.5 shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition-all duration-200 cursor-pointer touch-manipulation",
                    active
                      ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/40 shadow-xs"
                      : "text-slate-600 dark:text-muted-foreground hover:text-foreground bg-slate-100 dark:bg-white/5 border border-transparent"
                  )}
                >
                  <Icon className={cn("size-3.5 shrink-0", active ? "text-emerald-500" : item.color)} />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Main Sanctuary Content Area */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 relative z-10 gap-2 sm:gap-2.5">
          {/* Desktop Topbar Header */}
          <header className="hidden md:flex shrink-0 glass-surface border border-emerald-500/20 rounded-2xl px-4 py-2 backdrop-blur-2xl items-center justify-between gap-4 shadow-xs transition-colors duration-300">
            <div className="flex items-center gap-2.5">
              <div className="size-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <activeItem.icon className="size-3.5" />
              </div>
              <div className="flex flex-col">
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white leading-tight">{activeItem.label}</h2>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400/80 font-semibold leading-tight">{activeItem.sublabel}</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="inline-flex items-center rounded-full border border-emerald-500/20 bg-slate-100/80 dark:bg-black/40 px-3 py-1 text-xs shadow-inner backdrop-blur-md text-slate-800 dark:text-foreground">
                {mounted ? <DualClock variant="topbar" live /> : <span className="text-xs text-muted-foreground">00:00 UTC</span>}
              </div>
              <ThemeToggle />
            </div>
          </header>

          {/* Content Body Workspace — NO SCROLL on page level; sections use h-full + internal scroll if needed */}
          <div className="glass-surface border border-emerald-500/15 rounded-2xl flex-1 min-h-0 overflow-hidden p-3 sm:p-3.5">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: "easeInOut" }}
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
    </div>
  );
}

"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  CandlestickChartIcon,
  NewspaperIcon,
  SparklesIcon,
  CompassIcon,
  FlameIcon,
  BookOpenIcon,
  HomeIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DualClock } from "@/components/desk/dual-clock";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { BlogNetflixTransition } from "./blog-netflix-transition";
import { cn } from "@/lib/utils";

type BlogSpaceShellProps = {
  children: ReactNode;
};

export function BlogSpaceShell({ children }: BlogSpaceShellProps) {
  const [showNetflixTransition, setShowNetflixTransition] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const hasPlayed = sessionStorage.getItem("blog-space:played-intro") === "1";
      if (!hasPlayed) {
        setShowNetflixTransition(true);
        sessionStorage.setItem("blog-space:played-intro", "1");
      }
    } catch {
      setShowNetflixTransition(false);
    }
  }, []);

  const handleReturnToChartLab = () => {
    try {
      sessionStorage.setItem("chart-lab:trigger-intro", "1");
      sessionStorage.removeItem("blog-space:played-intro");
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="relative h-dvh w-full overflow-hidden p-2 sm:p-2.5 gap-2 sm:gap-2.5 flex flex-col bg-background dark:bg-black text-foreground antialiased selection:bg-rose-500/30 font-sans transition-colors duration-300">
      {/* Netflix Cinematic Intro Overlay */}
      {showNetflixTransition && (
        <BlogNetflixTransition onComplete={() => setShowNetflixTransition(false)} />
      )}

      {/* Main Blog Space UI Shell */}
      <div
        className={cn(
          "flex flex-col w-full h-full flex-1 gap-2 sm:gap-2.5 overflow-hidden transition-opacity duration-500",
          showNetflixTransition ? "opacity-0 pointer-events-none invisible" : "opacity-100 visible"
        )}
      >
        {/* Ambient Background Glow Orbs */}
        <div className="fixed top-[-10%] left-[-5%] size-[550px] bg-rose-500/10 dark:bg-rose-600/5 rounded-full blur-[140px] pointer-events-none" />
        <div className="fixed bottom-[-10%] right-[-5%] size-[500px] bg-amber-500/10 dark:bg-amber-600/5 rounded-full blur-[140px] pointer-events-none" />

        {/* Top Floating Space Header - Sạch sẽ không còn đường viền sáng hồng */}
        <header className="glass-surface flex h-12 shrink-0 items-center justify-between gap-3 rounded-2xl border border-border/40 px-3 sm:px-4 shadow-2xs backdrop-blur-2xl z-20">
          <div className="flex items-center gap-3">
            {/* Return to Chart Lab / Desk Button */}
            <Link href="/" onClick={handleReturnToChartLab}>
              <Button
                variant="outline"
                size="sm"
                className="gap-2 rounded-xl px-3 py-1.5 text-xs font-extrabold bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 transition-all duration-300 hover:scale-[1.02] shadow-xs"
              >
                <ArrowLeftIcon className="size-3.5" />
                <HomeIcon className="size-3.5 hidden sm:inline" />
                <span>Trở về Desk</span>
              </Button>
            </Link>

            <div className="h-4 w-px bg-border/40" />

            {/* Space Title Branding */}
            <Link href="/blog" className="flex items-center gap-2.5 group">
              <div className="size-7 sm:size-8 rounded-lg bg-gradient-to-tr from-rose-500/20 to-amber-500/20 border border-rose-500/30 flex items-center justify-center text-rose-500 shadow-xs shrink-0 group-hover:scale-105 transition-transform">
                <NewspaperIcon className="size-4 animate-pulse" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-extrabold text-xs sm:text-sm tracking-wider uppercase text-foreground truncate flex items-center gap-1.5">
                  BLOG SPACE
                  <span className="size-1.5 rounded-full bg-rose-500 animate-ping hidden sm:inline-block" />
                </span>
                <span className="text-[10px] text-muted-foreground font-medium hidden xs:block">Bài viết & Bàn luận</span>
              </div>
            </Link>
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-2">
            <div className="hidden lg:inline-flex items-center rounded-lg border border-border/50 bg-card/60 px-2.5 py-1 shadow-2xs backdrop-blur-md">
              <DualClock variant="topbar" live />
            </div>

            <ThemeToggle />
          </div>
        </header>

        {/* Space Body Content Container */}
        <main className="relative flex-1 min-h-0 overflow-y-auto rounded-2xl border border-border/40 bg-card/40 p-4 sm:p-6 shadow-xs backdrop-blur-xl">
          {children}
        </main>
      </div>
    </div>
  );
}

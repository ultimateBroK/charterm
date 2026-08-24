"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";
import { motion, useMotionValue, useSpring, AnimatePresence } from "motion/react";
import { DualClock } from "@/components/desk/dual-clock";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { ReturnToChartLabButton } from "@/components/layout/return-to-chart-lab-button";
import { SpaceBrandBadge } from "@/components/layout/space-brand-badge";
import { getChapter } from "@/lib/academy";
import { Button } from "@/components/ui/button";

type AcademySpaceShellProps = {
  children: ReactNode;
};

export function AcademySpaceShell({ children }: AcademySpaceShellProps) {
  const router = useRouter();
  const pathname = usePathname() || "/academy";
  const isOnChapter = pathname !== "/academy" && pathname.startsWith("/academy/");
  const currentSlug = isOnChapter ? pathname.replace(/^\/academy\/?/, "").split("/")[0] : null;
  const currentChapter = currentSlug ? getChapter(currentSlug) : null;
  const [isReturning, setIsReturning] = useState(false);

  const mainRef = useRef<HTMLElement>(null);

  // Reading progress tracking
  const progress = useMotionValue(0);
  const scaleX = useSpring(progress, { stiffness: 140, damping: 30, mass: 0.4 });

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollHeight - el.clientHeight;
      progress.set(max > 0 ? el.scrollTop / max : 0);
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [progress]);

  return (
    <div className="relative h-dvh w-full overflow-hidden p-2 sm:p-2.5 gap-2 sm:gap-2.5 flex flex-col bg-background dark:bg-black text-foreground antialiased selection:bg-emerald-500/30 font-sans transition-colors duration-300">
      {/* Return Overlay */}
      <AnimatePresence>
        {isReturning && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeInOut" }}
            className="fixed inset-0 z-50 bg-background/80 dark:bg-black/80 backdrop-blur-md flex items-center justify-center pointer-events-none"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="flex flex-col items-center gap-3 px-6 py-4 rounded-3xl border border-border/60 bg-card/90 shadow-2xl backdrop-blur-2xl"
            >
              <div className="size-8 rounded-full flex items-center justify-center ring-1 ring-emerald-500/30 bg-emerald-500/10">
                <ArrowLeftIcon className="size-4 animate-pulse text-emerald-500" />
              </div>
              <span className="text-xs font-bold text-foreground tracking-wide font-mono">
                Đang quay về Academy Hub...
              </span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Academy Space UI Shell */}
      <div className="flex flex-col w-full h-full flex-1 gap-2 sm:gap-2.5 overflow-hidden">
        {/* Ambient Background Glow Orbs */}
        <div className="fixed top-[-10%] left-[-5%] size-[550px] bg-emerald-500/10 dark:bg-emerald-600/5 rounded-full blur-[140px] pointer-events-none" />
        <div className="fixed bottom-[-10%] right-[-5%] size-[500px] bg-teal-500/10 dark:bg-teal-600/5 rounded-full blur-[140px] pointer-events-none" />

        {/* Top Floating Space Header */}
        <header className="glass-surface relative flex h-12 shrink-0 items-center justify-between gap-3 rounded-3xl border border-border/40 px-3 sm:px-4 shadow-2xs backdrop-blur-2xl z-20 overflow-hidden">
          <div className="flex items-center gap-2 min-w-0">
            {/* Compact icon-only return to Chart Lab */}
            <ReturnToChartLabButton compact />

            <div className="h-4 w-px bg-border/40 shrink-0" />

            {/* Space Brand Badge */}
            <SpaceBrandBadge space="academy" />

            {/* Divider + Back-to-academy button — visible on chapter pages */}
            {isOnChapter && (
              <>
                <div className="h-4 w-px bg-border/40 shrink-0" />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (isReturning) return;
                    setIsReturning(true);
                    setTimeout(() => {
                      router.push("/academy");
                    }, 240);
                  }}
                  className="h-7 gap-1.5 rounded-full px-2.5 sm:px-3 text-xs font-semibold text-muted-foreground hover:bg-emerald-500/10 hover:text-emerald-500 transition-all cursor-pointer truncate"
                >
                  <ArrowLeftIcon className="size-3.5 shrink-0" />
                  <span className="hidden sm:inline">Tổng quan Học viện</span>
                  <span className="sm:hidden">Học viện</span>
                </Button>
                {currentChapter && (
                  <span className="hidden md:inline-flex text-xs font-semibold text-muted-foreground/80 truncate max-w-xs">
                    / {currentChapter.title.vi || currentChapter.title.en}
                  </span>
                )}
              </>
            )}
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden lg:inline-flex items-center rounded-full border border-border/50 bg-card/60 px-3 py-1 shadow-2xs backdrop-blur-md">
              <DualClock variant="topbar" live />
            </div>

            <ThemeToggle />
          </div>

          {/* Reading Progress Bar for chapter detail pages */}
          {isOnChapter && (
            <motion.div
              style={{ scaleX }}
              className="absolute bottom-0 left-0 right-0 h-[2px] origin-left bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-400 z-30"
            />
          )}
        </header>

        {/* Space Body Content Container */}
        <main
          ref={mainRef}
          className="relative flex-1 min-h-0 overflow-y-auto rounded-3xl sm:rounded-[2.25rem] border border-border/40 bg-card/40 p-4 sm:p-6 shadow-xs backdrop-blur-xl"
        >
          <div className="mx-auto max-w-6xl w-full">{children}</div>
        </main>
      </div>
    </div>
  );
}

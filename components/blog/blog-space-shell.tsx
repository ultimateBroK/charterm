"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { motion, useMotionValue, useSpring } from "motion/react";
import { DualClock } from "@/components/desk/dual-clock";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { ReturnToChartLabButton } from "@/components/layout/return-to-chart-lab-button";
import { SpaceBrandBadge } from "@/components/layout/space-brand-badge";
import { BlogNetflixTransition } from "./blog-netflix-transition";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type BlogSpaceShellProps = {
  children: ReactNode;
  showIntro?: boolean;
};

export function BlogSpaceShell({ children, showIntro = true }: BlogSpaceShellProps) {
  const pathname = usePathname() || "/blog";
  const isOnPost = pathname !== "/blog" && pathname.startsWith("/blog/");

  // Show Netflix intro when entering /blog from outside, but skip on post pages or when returning from a post
  const [showNetflixTransition, setShowNetflixTransition] = useState(() => {
    if (typeof window === "undefined") return false;
    const isPost = window.location.pathname !== "/blog" && window.location.pathname.startsWith("/blog/");
    if (isPost || !showIntro) return false;
    try {
      if (sessionStorage.getItem("skip_next_blog_intro") === "true") {
        sessionStorage.removeItem("skip_next_blog_intro");
        return false;
      }
    } catch {
      // ignore
    }
    return true;
  });

  const handleTransitionComplete = () => {
    setShowNetflixTransition(false);
  };

  const mainRef = useRef<HTMLElement>(null);

  // Reading progress tracking — driven by the <main> scroll container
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
    <div className="relative h-dvh w-full overflow-hidden p-2 sm:p-2.5 gap-2 sm:gap-2.5 flex flex-col bg-background dark:bg-black text-foreground antialiased selection:bg-rose-500/30 font-sans transition-colors duration-300">
      {/* Netflix Cinematic Intro Overlay */}
      {showNetflixTransition && (
        <BlogNetflixTransition onComplete={handleTransitionComplete} />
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

        {/* Top Floating Space Header — overflow-hidden lets progress bar respect rounded corners */}
        <header className="glass-surface relative flex h-12 shrink-0 items-center justify-between gap-3 rounded-3xl border border-border/40 px-3 sm:px-4 shadow-2xs backdrop-blur-2xl z-20 overflow-hidden">
          <div className="flex items-center gap-2">
            {/* Compact icon-only return to Chart Lab */}
            <ReturnToChartLabButton compact />

            <div className="h-4 w-px bg-border/40" />

            {/* Space Brand Badge */}
            <SpaceBrandBadge space="blog" />

            {/* Divider + Back-to-blog button — visible only on post pages */}
            {isOnPost && (
              <>
                <div className="h-4 w-px bg-border/40" />
                <Link
                  href="/blog"
                  onClick={() => {
                    try {
                      sessionStorage.setItem("skip_next_blog_intro", "true");
                    } catch {}
                  }}
                >
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 gap-1.5 rounded-full px-3 text-xs font-semibold text-muted-foreground hover:bg-muted/70 hover:text-foreground transition-all"
                  >
                    <ArrowLeftIcon className="size-3.5" />
                    <span>Trở về Blog</span>
                  </Button>
                </Link>
              </>
            )}
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-2">
            <div className="hidden lg:inline-flex items-center rounded-full border border-border/50 bg-card/60 px-3 py-1 shadow-2xs backdrop-blur-md">
              <DualClock variant="topbar" live />
            </div>

            <ThemeToggle />
          </div>

          {/* Reading Progress Bar — absolute bottom of header, clipped by overflow-hidden */}
          {isOnPost && (
            <motion.div
              style={{ scaleX }}
              className="absolute bottom-0 left-0 right-0 h-[3px] origin-left bg-gradient-to-r from-red-600 via-red-500 to-rose-400 shadow-[0_0_8px_rgba(239,68,68,0.5)]"
              aria-hidden
            />
          )}
        </header>

        {/* Space Body Content Container */}
        <main
          ref={mainRef}
          className="relative flex-1 min-h-0 overflow-y-auto rounded-3xl sm:rounded-[2.25rem] border border-border/40 bg-card/40 p-4 sm:p-6 shadow-xs backdrop-blur-xl"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

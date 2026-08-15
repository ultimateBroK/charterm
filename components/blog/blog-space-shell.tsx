"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { motion, useMotionValue, useSpring, AnimatePresence } from "motion/react";
import { DualClock } from "@/components/desk/dual-clock";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { ReturnToChartLabButton } from "@/components/layout/return-to-chart-lab-button";
import { SpaceBrandBadge } from "@/components/layout/space-brand-badge";
import { BlogNetflixTransition } from "./blog-netflix-transition";
import { BlogStatusBar } from "./blog-status-bar";
import { getBlogTheme } from "./blog-theme-config";
import { BLOG_POSTS } from "@/lib/blog/posts-data";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type BlogSpaceShellProps = {
  children: ReactNode;
  showIntro?: boolean;
};

export function BlogSpaceShell({ children, showIntro = true }: BlogSpaceShellProps) {
  const router = useRouter();
  const pathname = usePathname() || "/blog";
  const isOnPost = pathname !== "/blog" && pathname.startsWith("/blog/");
  const currentSlug = isOnPost ? pathname.replace(/^\/blog\/?/, "").split("/")[0] : null;
  const currentPost = currentSlug ? BLOG_POSTS.find((p) => p.slug === currentSlug) : null;
  const currentTheme = currentPost?.themeColor || "blue";
  const theme = getBlogTheme(currentTheme);
  const [isReturning, setIsReturning] = useState(false);

  // Show Netflix intro only when first entering the blog space from outside, but NEVER when returning from a post
  const [showNetflixTransition, setShowNetflixTransition] = useState(false);

  useEffect(() => {
    if (!showIntro) {
      try {
        sessionStorage.setItem("blog_intro_seen", "true");
      } catch {}
      return;
    }

    const isPost = pathname !== "/blog" && pathname.startsWith("/blog/");
    if (isPost) {
      try {
        sessionStorage.setItem("blog_intro_seen", "true");
      } catch {}
      return;
    }

    try {
      if (sessionStorage.getItem("blog_intro_seen") === "true") {
        return;
      }
      sessionStorage.setItem("blog_intro_seen", "true");
      setShowNetflixTransition(true);
    } catch {
      // ignore
    }
  }, [showIntro, pathname]);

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

      {/* Smooth Return to Blog Overlay */}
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
              <div className={cn("size-8 rounded-full flex items-center justify-center", theme.ring)}>
                <ArrowLeftIcon className={cn("size-4 animate-pulse", theme.text)} />
              </div>
              <span className="text-xs font-bold text-foreground tracking-wide font-mono">
                Đang quay về Blog Space...
              </span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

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
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (isReturning) return;
                    setIsReturning(true);
                    setTimeout(() => {
                      router.push("/blog");
                    }, 240);
                  }}
                  className={cn(
                    "h-7 gap-1.5 rounded-full px-3 text-xs font-semibold text-muted-foreground hover:bg-muted/70 hover:text-foreground transition-all cursor-pointer",
                    currentTheme === "blue" && "hover:text-blue-500 hover:bg-blue-500/10",
                    currentTheme === "emerald" && "hover:text-emerald-500 hover:bg-emerald-500/10",
                    currentTheme === "amber" && "hover:text-amber-500 hover:bg-amber-500/10",
                    currentTheme === "red" && "hover:text-rose-500 hover:bg-rose-500/10",
                    currentTheme === "indigo" && "hover:text-indigo-500 hover:bg-indigo-500/10",
                    currentTheme === "purple" && "hover:text-purple-500 hover:bg-purple-500/10"
                  )}
                >
                  <ArrowLeftIcon className="size-3.5" />
                  <span>Trở về Blog</span>
                </Button>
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

          {/* Reading Progress / Status Bar — synchronized with article theme */}
          {isOnPost && (
            <BlogStatusBar
              themeColor={currentTheme}
              scaleX={scaleX}
              variant="header-bar"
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

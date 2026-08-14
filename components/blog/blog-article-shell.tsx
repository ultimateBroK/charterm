"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  ListFilterIcon,
  SearchIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  SparklesIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";

export type BlogSectionItem = {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  cat?: string;
};

export type BlogArticleShellTheme = "blue" | "emerald" | "amber" | "red" | "indigo" | "purple";

interface BlogArticleShellProps {
  sections: readonly BlogSectionItem[] | BlogSectionItem[];
  themeColor?: BlogArticleShellTheme;
  topicLabel?: string;
  readTime?: string;
  children: React.ReactNode;
}

/* ============================================================ */
/* REUSABLE EDITORIAL TYPOGRAPHY & LAYOUT PRIMITIVES             */
/* ============================================================ */

export function ArticleSection({
  id,
  badge,
  title,
  icon: Icon,
  themeColor = "blue",
  children,
  className,
}: {
  id: string;
  badge?: string;
  title: string;
  icon?: React.ComponentType<{ className?: string }>;
  themeColor?: BlogArticleShellTheme;
  children: React.ReactNode;
  className?: string;
}) {
  const theme = THEME_STYLES[themeColor] || THEME_STYLES.blue;
  return (
    <section id={id} className={cn("scroll-mt-24 space-y-4", className)}>
      {(badge || Icon) && (
        <div className={cn("flex items-center gap-2 text-xs sm:text-sm font-bold uppercase tracking-wider", theme.text)}>
          {Icon && <Icon className="size-4" />}
          {badge && <span>{badge}</span>}
        </div>
      )}
      <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function ArticleCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "liquid-glass rounded-2xl sm:rounded-3xl p-5 sm:p-7 space-y-4 relative overflow-hidden transition-all duration-300",
        className
      )}
    >
      {/* Specular Liquid Glass Top Rim Light */}
      <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/80 dark:via-white/25 to-transparent pointer-events-none" />
      {children}
    </div>
  );
}

export function ArticleParagraph({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p className={cn("text-base sm:text-lg leading-relaxed sm:leading-8 text-foreground/90 font-normal", className)}>
      {children}
    </p>
  );
}

export function ArticleCallout({
  variant = "info",
  title,
  icon: Icon,
  children,
  className,
}: {
  variant?: "info" | "warning" | "success" | "danger";
  title?: string;
  icon?: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  className?: string;
}) {
  const variants = {
    info: "border-blue-300/80 dark:border-blue-500/40 bg-blue-50/70 dark:bg-blue-500/10 text-blue-950 dark:text-blue-200 shadow-blue-500/5",
    warning: "border-amber-300/80 dark:border-amber-500/40 bg-amber-50/70 dark:bg-amber-500/10 text-amber-950 dark:text-amber-200 shadow-amber-500/5",
    success: "border-emerald-300/80 dark:border-emerald-500/40 bg-emerald-50/70 dark:bg-emerald-500/10 text-emerald-950 dark:text-emerald-200 shadow-emerald-500/5",
    danger: "border-red-300/80 dark:border-red-500/40 bg-red-50/70 dark:bg-red-500/10 text-red-950 dark:text-red-200 shadow-red-500/5",
  };

  const titleColors = {
    info: "text-blue-800 dark:text-blue-400",
    warning: "text-amber-800 dark:text-amber-400",
    success: "text-emerald-800 dark:text-emerald-400",
    danger: "text-red-800 dark:text-red-400",
  };

  return (
    <div
      className={cn(
        "liquid-glass-subtle rounded-xl sm:rounded-2xl p-4 sm:p-5 space-y-2 relative overflow-hidden transition-all duration-300",
        variants[variant],
        className
      )}
    >
      {/* Specular Liquid Glass Top Rim Light */}
      <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/70 dark:via-white/20 to-transparent pointer-events-none" />
      {title && (
        <div className={cn("flex items-center gap-2 text-sm sm:text-base font-bold", titleColors[variant])}>
          {Icon && <Icon className="size-4.5 shrink-0" />}
          <span>{title}</span>
        </div>
      )}
      <div className="text-sm sm:text-base leading-relaxed opacity-95">{children}</div>
    </div>
  );
}

const THEME_STYLES: Record<
  BlogArticleShellTheme,
  {
    text: string;
    bgHover: string;
    activeBg: string;
    border: string;
    ring: string;
    focusBorder: string;
    gradientLine: string;
    btn: string;
  }
> = {
  blue: {
    text: "text-blue-600 dark:text-blue-400",
    bgHover: "hover:border-blue-300 hover:bg-blue-50/70 dark:hover:border-blue-500/40 dark:hover:bg-blue-500/5",
    activeBg: "bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30 shadow-2xs",
    border: "border-blue-200 dark:border-blue-500/30",
    ring: "ring-blue-500/20 bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400 dark:ring-blue-500/30",
    focusBorder: "focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20",
    gradientLine: "via-blue-500/40 dark:via-blue-400/30",
    btn: "bg-blue-600 text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 shadow-xs",
  },
  emerald: {
    text: "text-emerald-600 dark:text-emerald-400",
    bgHover: "hover:border-emerald-300 hover:bg-emerald-50/70 dark:hover:border-emerald-500/40 dark:hover:bg-emerald-500/5",
    activeBg: "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30 shadow-2xs",
    border: "border-emerald-200 dark:border-emerald-500/30",
    ring: "ring-emerald-500/20 bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400 dark:ring-emerald-500/30",
    focusBorder: "focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20",
    gradientLine: "via-emerald-500/40 dark:via-emerald-400/30",
    btn: "bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600 shadow-xs",
  },
  amber: {
    text: "text-amber-700 dark:text-amber-400",
    bgHover: "hover:border-amber-300 hover:bg-amber-50/70 dark:hover:border-amber-500/40 dark:hover:bg-amber-500/5",
    activeBg: "bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30 shadow-2xs",
    border: "border-amber-200 dark:border-amber-500/30",
    ring: "ring-amber-500/20 bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-400 dark:ring-amber-500/30",
    focusBorder: "focus:border-amber-500 focus:ring-1 focus:ring-amber-500/20",
    gradientLine: "via-amber-500/40 dark:via-amber-400/30",
    btn: "bg-amber-600 text-white hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-600 shadow-xs",
  },
  red: {
    text: "text-red-600 dark:text-red-400",
    bgHover: "hover:border-red-300 hover:bg-red-50/70 dark:hover:border-red-500/40 dark:hover:bg-red-500/5",
    activeBg: "bg-red-50 text-red-700 border border-red-200 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30 shadow-2xs",
    border: "border-red-200 dark:border-red-500/30",
    ring: "ring-red-500/20 bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400 dark:ring-red-500/30",
    focusBorder: "focus:border-red-500 focus:ring-1 focus:ring-red-500/20",
    gradientLine: "via-red-500/40 dark:via-red-400/30",
    btn: "bg-red-600 text-white hover:bg-red-700 dark:bg-red-500 dark:hover:bg-red-600 shadow-xs",
  },
  indigo: {
    text: "text-indigo-600 dark:text-indigo-400",
    bgHover: "hover:border-indigo-300 hover:bg-indigo-50/70 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/5",
    activeBg: "bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30 shadow-2xs",
    border: "border-indigo-200 dark:border-indigo-500/30",
    ring: "ring-indigo-500/20 bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-400 dark:ring-indigo-500/30",
    focusBorder: "focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20",
    gradientLine: "via-indigo-500/40 dark:via-indigo-400/30",
    btn: "bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 shadow-xs",
  },
  purple: {
    text: "text-purple-600 dark:text-purple-400",
    bgHover: "hover:border-purple-300 hover:bg-purple-50/70 dark:hover:border-purple-500/40 dark:hover:bg-purple-500/5",
    activeBg: "bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30 shadow-2xs",
    border: "border-purple-200 dark:border-purple-500/30",
    ring: "ring-purple-500/20 bg-purple-100 text-purple-700 dark:bg-purple-500/15 dark:text-purple-400 dark:ring-purple-500/30",
    focusBorder: "focus:border-purple-500 focus:ring-1 focus:ring-purple-500/20",
    gradientLine: "via-purple-500/40 dark:via-purple-400/30",
    btn: "bg-purple-600 text-white hover:bg-purple-700 dark:bg-purple-500 dark:hover:bg-purple-600 shadow-xs",
  },
};

export function BlogArticleShell({
  sections,
  themeColor = "blue",
  topicLabel = "Nghiên cứu",
  readTime = "12 phút",
  children,
}: BlogArticleShellProps) {
  const [activeSection, setActiveSection] = useState<string>(sections[0]?.id || "");
  const [searchFilter, setSearchFilter] = useState("");
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  const pageRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLElement | null>(null);
  const reduce = useReducedMotion();
  const theme = THEME_STYLES[themeColor] || THEME_STYLES.blue;

  useEffect(() => {
    setMounted(true);
  }, []);

  // Scrollspy & container detection
  useEffect(() => {
    const el = pageRef.current;
    if (!el) return;

    let scroller: HTMLElement | null = el.parentElement;
    while (scroller && scroller !== document.body) {
      const st = getComputedStyle(scroller);
      if (
        /(auto|scroll)/.test(st.overflowY) &&
        scroller.scrollHeight > scroller.clientHeight + 50
      ) {
        break;
      }
      scroller = scroller.parentElement;
    }
    if (!scroller || scroller === document.body) {
      scroller = document.scrollingElement as HTMLElement;
    }

    scrollerRef.current = scroller;

    let raf = 0;
    const update = () => {
      raf = 0;
      setShowBackToTop(scroller.scrollTop > 200 || window.scrollY > 200);

      const viewportMid =
        scroller.getBoundingClientRect().top + scroller.clientHeight * 0.3;
      let current: string = sections[0]?.id || "";
      for (const s of sections) {
        const node = document.getElementById(s.id);
        if (node && node.getBoundingClientRect().top <= viewportMid) {
          current = s.id;
        }
      }
      setActiveSection(current);
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    update();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      scroller?.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [sections]);

  const scrollToSection = (id: string) => {
    const target = document.getElementById(id);
    if (!target) return;

    const scroller = scrollerRef.current;
    if (scroller && scroller !== document.body && scroller !== document.documentElement) {
      const scrollerRect = scroller.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const offsetTop = targetRect.top - scrollerRect.top + scroller.scrollTop - 24;
      scroller.scrollTo({
        top: offsetTop,
        behavior: reduce ? "auto" : "smooth",
      });
    } else {
      const topOffset = target.getBoundingClientRect().top + window.pageYOffset - 80;
      window.scrollTo({
        top: topOffset,
        behavior: reduce ? "auto" : "smooth",
      });
    }
  };

  const scrollToTop = () => {
    if (scrollerRef.current && scrollerRef.current !== document.body) {
      scrollerRef.current.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    }
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };

  // Filter sections for TOC sidebar search
  const visibleSections = useMemo(() => {
    if (!searchFilter.trim()) return sections;
    return sections.filter((s) =>
      s.label.toLowerCase().includes(searchFilter.toLowerCase())
    );
  }, [searchFilter, sections]);

  const currentSection = useMemo(() => {
    return sections.find((s) => s.id === activeSection) || sections[0];
  }, [activeSection, sections]);

  const currentSectionIndex = useMemo(() => {
    const idx = sections.findIndex((s) => s.id === activeSection);
    return idx >= 0 ? idx + 1 : 1;
  }, [activeSection, sections]);

  return (
    <div ref={pageRef} className="relative space-y-6 pb-6">
      {/* 2-Column Grid Layout matching Mirror's Edge & other blogs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Sticky Blog TOC Sidebar (Desktop Only) — lg:col-span-2 */}
        <aside className="hidden lg:block lg:col-span-2 sticky top-4 space-y-2.5">
          <div className="liquid-glass rounded-2xl p-3.5 space-y-3 relative overflow-hidden">
            {/* Specular highlight */}
            <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/80 dark:via-white/20 to-transparent pointer-events-none" />
            <div className="flex items-center justify-between border-b border-border/40 dark:border-border/30 pb-2">
              <span className={cn("text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1 font-mono", theme.text)}>
                <ListFilterIcon className="size-3" /> Mục lục
              </span>
              <Badge variant="outline" className="text-[9px] font-mono px-1 py-0 border-border/50 dark:border-border/40">
                {sections.length}
              </Badge>
            </div>

            {/* Sidebar quick search */}
            <div className="relative">
              <SearchIcon className="absolute left-2 top-1/2 -translate-y-1/2 size-3 text-muted-foreground" />
              <input
                type="text"
                placeholder="Lọc phần..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className={cn(
                  "w-full pl-6 pr-2 py-1 text-[11px] rounded-lg border border-border/50 bg-muted/40 dark:bg-muted/30 focus:outline-none transition-colors placeholder:text-muted-foreground",
                  theme.focusBorder
                )}
              />
            </div>

            {/* Nav links */}
            <nav className="space-y-0.5 max-h-[calc(100vh-220px)] overflow-y-auto pr-1 custom-scrollbar">
              {visibleSections.map((s) => {
                const Icon = s.icon;
                const isActive = activeSection === s.id;
                return (
                  <button
                    key={s.id}
                    onClick={() => scrollToSection(s.id)}
                    className={cn(
                      "w-full text-left flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs transition-all duration-150 group cursor-pointer",
                      isActive
                        ? cn(theme.activeBg, "font-bold shadow-2xs")
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                    )}
                  >
                    <Icon
                      className={cn(
                        "size-3.5 shrink-0 transition-transform group-hover:scale-110",
                        isActive
                          ? theme.text
                          : "text-muted-foreground group-hover:text-foreground"
                      )}
                    />
                    <span className="truncate leading-tight">{s.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Sidebar Back to Top */}
          <AnimatePresence>
            {showBackToTop && (
              <motion.button
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                onClick={() =>
                  window.scrollTo({
                    top: 0,
                    behavior: "smooth",
                  })
                }
                className="liquid-glass-subtle w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-[10px] font-bold font-mono text-muted-foreground hover:text-foreground transition-all cursor-pointer"
              >
                <ArrowLeftIcon className={cn("size-3 rotate-90", theme.text)} />
                <span>Lên đầu trang</span>
              </motion.button>
            )}
          </AnimatePresence>
        </aside>

        {/* Main Article Body Container — lg:col-span-10 */}
        <main className="lg:col-span-10 space-y-6">{children}</main>
      </div>

      {/* Floating Bottom-Right Floating TOC Bar (Mobile & Tablet) */}
      {mounted &&
        createPortal(
          <div className="lg:hidden fixed bottom-5 right-3 sm:right-6 z-50 flex items-center gap-2 max-w-[calc(100vw-1.5rem)] pointer-events-auto">
            {/* Back to Top floating circular button */}
            <AnimatePresence>
              {showBackToTop && (
                <motion.button
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                  className={cn(
                    "flex size-10 items-center justify-center rounded-full border bg-card/95 dark:bg-card/90 text-foreground shadow-xs hover:shadow-sm backdrop-blur-2xl transition-all cursor-pointer shrink-0",
                    theme.border
                  )}
                  title="Trở về đầu trang"
                  aria-label="Trở về đầu trang"
                >
                  <ArrowLeftIcon className="size-4 rotate-90" />
                </motion.button>
              )}
            </AnimatePresence>

            {/* Dynamic Section Tracking Pill with anchored compact Popover */}
            <Popover open={mobileTocOpen} onOpenChange={setMobileTocOpen}>
              <PopoverTrigger asChild>
                <motion.button
                  initial={{ opacity: 0, scale: 0.9, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  className={cn(
                    "group relative flex items-center gap-2 rounded-full border bg-card/95 dark:bg-card/90 p-1.5 pr-3.5 shadow-[0_2px_12px_0_rgba(0,0,0,0.04),0_1px_3px_0_rgba(0,0,0,0.02)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] backdrop-blur-2xl transition-all overflow-hidden cursor-pointer",
                    theme.border
                  )}
                >
                  {/* Subtle specular gloss reflection line */}
                  <div className={cn("absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent to-transparent pointer-events-none", theme.gradientLine)} />

                  {/* Active section icon */}
                  <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full ring-1", theme.ring)}>
                    {(() => {
                      const ActiveIcon = currentSection?.icon || SparklesIcon;
                      return <ActiveIcon className="size-3.5" />;
                    })()}
                  </span>

                  {/* Active section info */}
                  <div className="flex flex-col text-left min-w-0 max-w-[130px] sm:max-w-[190px]">
                    <span className={cn("text-[9px] font-mono font-bold uppercase tracking-wider leading-tight truncate", theme.text)}>
                      Phần {currentSectionIndex}/{sections.length}
                    </span>
                    <span className="text-xs font-bold text-foreground truncate group-hover:text-foreground/90 transition-colors leading-tight">
                      {currentSection?.label}
                    </span>
                  </div>

                  <div className="h-3.5 w-px bg-border/50 shrink-0" />

                  {/* TOC action label */}
                  <div className={cn("flex items-center gap-1 text-[11px] font-bold shrink-0", theme.text)}>
                    <ListFilterIcon className="size-3.5" />
                    <span>Mục lục</span>
                  </div>
                </motion.button>
              </PopoverTrigger>

              <PopoverContent
                side="top"
                align="end"
                sideOffset={10}
                className="w-[280px] sm:w-[320px] max-h-[380px] rounded-3xl border border-border/80 dark:border-border/50 bg-card/95 dark:bg-card/95 p-3.5 shadow-[0_8px_24px_-4px_rgba(0,0,0,0.06),0_2px_6px_-2px_rgba(0,0,0,0.03)] dark:shadow-[0_12px_28px_rgba(0,0,0,0.4)] backdrop-blur-2xl flex flex-col gap-2.5 z-50 overflow-hidden"
              >
                <div className="flex items-center justify-between border-b border-border/30 pb-2 px-1">
                  <div className="flex items-center gap-2">
                    <span className={cn("flex size-6 items-center justify-center rounded-full", theme.ring)}>
                      <ListFilterIcon className="size-3.5" />
                    </span>
                    <span className="text-xs font-extrabold text-foreground">
                      Mục lục bài viết
                    </span>
                  </div>
                  <Badge variant="outline" className="text-[9px] font-mono rounded-full px-2 py-0 border-border/40">
                    {sections.length} phần
                  </Badge>
                </div>

                {/* Search inside Popover */}
                <div className="relative">
                  <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Lọc phần..."
                    value={searchFilter}
                    onChange={(e) => setSearchFilter(e.target.value)}
                    className={cn(
                      "w-full pl-7 pr-3 py-1 text-[11px] rounded-full border border-border/50 bg-background/80 focus:outline-none transition-colors placeholder:text-muted-foreground",
                      theme.focusBorder
                    )}
                  />
                </div>

                {/* Section list */}
                <div className="flex-1 overflow-y-auto space-y-1 pr-0.5 custom-scrollbar max-h-[220px]">
                  {visibleSections.map((s) => {
                    const Icon = s.icon;
                    const isActive = activeSection === s.id;
                    return (
                      <button
                        key={s.id}
                        onClick={() => {
                          setMobileTocOpen(false);
                          setTimeout(() => {
                            scrollToSection(s.id);
                          }, 100);
                        }}
                        className={cn(
                          "w-full flex items-center justify-between p-2 rounded-xl text-[11px] font-medium transition-all text-left cursor-pointer",
                          isActive
                            ? theme.activeBg
                            : "bg-muted/30 text-foreground/80 hover:bg-muted hover:text-foreground"
                        )}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <Icon className={cn("size-3.5 shrink-0", isActive ? theme.text : "text-muted-foreground")} />
                          <span className="truncate">{s.label}</span>
                        </div>
                        {s.cat && (
                          <span className="text-[9px] font-mono text-muted-foreground shrink-0 ml-1">
                            {s.cat}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </PopoverContent>
            </Popover>
          </div>,
          document.body
        )}
    </div>
  );
}

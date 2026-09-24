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
  QuoteIcon,
  CheckIcon,
  CopyIcon,
  Maximize2Icon,
  XIcon,
  ZoomInIcon,
  ZoomOutIcon,
  RotateCcwIcon,
  ExternalLinkIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { BlogArticleFooter } from "./blog-article-footer";
import { BorderBeam } from "@/components/ui/border-beam";
import {
  generateNumberedSections,
  cleanSectionTitle,
  BlogSectionNumberContext,
  useSectionNumber,
  type NumberingMode,
  type SectionNumberMap,
} from "./blog-autonumber";

export {
  generateNumberedSections,
  cleanSectionTitle,
  BlogSectionNumberContext,
  useSectionNumber,
};
export type { NumberingMode, SectionNumberMap };

export type BlogSectionItem = {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  cat?: string;
  level?: number;
  badge?: string;
};

export type BlogArticleShellTheme = "blue" | "emerald" | "amber" | "red" | "indigo" | "purple";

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
    beamFrom: string;
    beamTo: string;
    badgeBg: string;
    specularRim: string;
    ambientGlow: string;
    rule: string;
  }
> = {
  blue: {
    text: "text-blue-900 dark:text-blue-400",
    bgHover: "hover:border-blue-500/30 hover:bg-blue-500/10",
    activeBg: "bg-blue-100/80 dark:bg-blue-500/15 text-blue-950 dark:text-blue-300 border-blue-300 dark:border-blue-500/30 shadow-2xs font-semibold",
    border: "border-blue-200/90 dark:border-blue-500/30",
    ring: "ring-blue-500/25 bg-blue-100/70 text-blue-900 dark:bg-blue-500/15 dark:text-blue-400",
    focusBorder: "focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30",
    gradientLine: "via-blue-500/40 dark:via-blue-400/40",
    btn: "bg-blue-700 text-white hover:bg-blue-600 dark:bg-blue-600 dark:hover:bg-blue-500 shadow-xs",
    beamFrom: "#1d4ed8",
    beamTo: "#2563eb",
    badgeBg: "bg-blue-100/70 text-blue-900 border-blue-300/80 dark:bg-blue-500/15 dark:text-blue-400 dark:border-blue-500/30",
    specularRim: "via-blue-500/40 dark:via-blue-400/30",
    ambientGlow: "bg-blue-500/10 dark:bg-blue-500/15",
    rule: "from-blue-600 to-blue-600/20 dark:from-blue-500 dark:to-blue-500/20",
  },
  emerald: {
    text: "text-emerald-900 dark:text-emerald-400",
    bgHover: "hover:border-emerald-500/30 hover:bg-emerald-500/10",
    activeBg: "bg-emerald-100/80 dark:bg-emerald-500/15 text-emerald-950 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30 shadow-2xs font-semibold",
    border: "border-emerald-200/90 dark:border-emerald-500/30",
    ring: "ring-emerald-500/25 bg-emerald-100/70 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-400",
    focusBorder: "focus:border-emerald-500/60 focus:ring-1 focus:ring-emerald-500/30",
    gradientLine: "via-emerald-500/40 dark:via-emerald-400/40",
    btn: "bg-emerald-700 text-white hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500 shadow-xs",
    beamFrom: "#047857",
    beamTo: "#059669",
    badgeBg: "bg-emerald-100/70 text-emerald-900 border-emerald-300/80 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30",
    specularRim: "via-emerald-500/40 dark:via-emerald-400/30",
    ambientGlow: "bg-emerald-500/10 dark:bg-emerald-500/15",
    rule: "from-emerald-600 to-emerald-600/20 dark:from-emerald-500 dark:to-emerald-500/20",
  },
  amber: {
    text: "text-amber-900 dark:text-amber-400",
    bgHover: "hover:border-amber-500/30 hover:bg-amber-500/10",
    activeBg: "bg-amber-100/80 dark:bg-amber-500/15 text-amber-950 dark:text-amber-300 border-amber-300 dark:border-amber-500/30 shadow-2xs font-semibold",
    border: "border-amber-200/90 dark:border-amber-500/30",
    ring: "ring-amber-500/25 bg-amber-100/70 text-amber-900 dark:bg-amber-500/15 dark:text-amber-400",
    focusBorder: "focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/30",
    gradientLine: "via-amber-500/40 dark:via-amber-400/40",
    btn: "bg-amber-700 text-white hover:bg-amber-600 dark:bg-amber-600 dark:hover:bg-amber-500 shadow-xs",
    beamFrom: "#b45309",
    beamTo: "#d97706",
    badgeBg: "bg-amber-100/70 text-amber-900 border-amber-300/80 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30",
    specularRim: "via-amber-500/40 dark:via-amber-400/30",
    ambientGlow: "bg-amber-500/10 dark:bg-amber-500/15",
    rule: "from-amber-600 to-amber-600/20 dark:from-amber-500 dark:to-amber-500/20",
  },
  red: {
    text: "text-rose-900 dark:text-rose-400",
    bgHover: "hover:border-rose-500/30 hover:bg-rose-500/10",
    activeBg: "bg-rose-100/80 dark:bg-rose-500/15 text-rose-950 dark:text-rose-300 border-rose-300 dark:border-rose-500/30 shadow-2xs font-semibold",
    border: "border-rose-200/90 dark:border-rose-500/30",
    ring: "ring-rose-500/25 bg-rose-100/70 text-rose-900 dark:bg-rose-500/15 dark:text-rose-400",
    focusBorder: "focus:border-rose-500/60 focus:ring-1 focus:ring-rose-500/30",
    gradientLine: "via-rose-500/40 dark:via-rose-400/40",
    btn: "bg-rose-700 text-white hover:bg-rose-600 dark:bg-rose-600 dark:hover:bg-rose-500 shadow-xs",
    beamFrom: "#be123c",
    beamTo: "#e11d48",
    badgeBg: "bg-rose-100/70 text-rose-900 border-rose-300/80 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/30",
    specularRim: "via-rose-500/40 dark:via-rose-400/30",
    ambientGlow: "bg-rose-500/10 dark:bg-rose-500/15",
    rule: "from-rose-600 to-rose-600/20 dark:from-rose-500 dark:to-rose-500/20",
  },
  indigo: {
    text: "text-indigo-900 dark:text-indigo-400",
    bgHover: "hover:border-indigo-500/30 hover:bg-indigo-500/10",
    activeBg: "bg-indigo-100/80 dark:bg-indigo-500/15 text-indigo-950 dark:text-indigo-300 border-indigo-300 dark:border-indigo-500/30 shadow-2xs font-semibold",
    border: "border-indigo-200/90 dark:border-indigo-500/30",
    ring: "ring-indigo-500/25 bg-indigo-100/70 text-indigo-900 dark:bg-indigo-500/15 dark:text-indigo-400",
    focusBorder: "focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/30",
    gradientLine: "via-indigo-500/40 dark:via-indigo-400/40",
    btn: "bg-indigo-700 text-white hover:bg-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500 shadow-xs",
    beamFrom: "#4338ca",
    beamTo: "#4f46e5",
    badgeBg: "bg-indigo-100/70 text-indigo-900 border-indigo-300/80 dark:bg-indigo-500/15 dark:text-indigo-400 dark:border-indigo-500/30",
    specularRim: "via-indigo-500/40 dark:via-indigo-400/30",
    ambientGlow: "bg-indigo-500/10 dark:bg-indigo-500/15",
    rule: "from-indigo-600 to-indigo-600/20 dark:from-indigo-500 dark:to-indigo-500/20",
  },
  purple: {
    text: "text-purple-900 dark:text-purple-400",
    bgHover: "hover:border-purple-500/30 hover:bg-purple-500/10",
    activeBg: "bg-purple-100/80 dark:bg-purple-500/15 text-purple-950 dark:text-purple-300 border-purple-300 dark:border-purple-500/30 shadow-2xs font-semibold",
    border: "border-purple-200/90 dark:border-purple-500/30",
    ring: "ring-purple-500/25 bg-purple-100/70 text-purple-900 dark:bg-purple-500/15 dark:text-purple-400",
    focusBorder: "focus:border-purple-500/60 focus:ring-1 focus:ring-purple-500/30",
    gradientLine: "via-purple-500/40 dark:via-purple-400/40",
    btn: "bg-purple-700 text-white hover:bg-purple-600 dark:bg-purple-600 dark:hover:bg-purple-500 shadow-xs",
    beamFrom: "#7e22ce",
    beamTo: "#9333ea",
    badgeBg: "bg-purple-100/70 text-purple-900 border-purple-300/80 dark:bg-purple-500/15 dark:text-purple-400 dark:border-purple-500/30",
    specularRim: "via-purple-500/40 dark:via-purple-400/30",
    ambientGlow: "bg-purple-500/10 dark:bg-purple-500/15",
    rule: "from-purple-600 to-purple-600/20 dark:from-purple-500 dark:to-purple-500/20",
  },
};

interface BlogArticleShellProps {
  sections: readonly BlogSectionItem[] | BlogSectionItem[];
  themeColor?: BlogArticleShellTheme;
  topicLabel?: string;
  readTime?: string;
  showFooter?: boolean;
  autoNumber?: boolean;
  numberingMode?: NumberingMode;
  children: React.ReactNode;
}

const BlogArticleThemeContext = React.createContext<BlogArticleShellTheme>("blue");

/* ============================================================ */
/* REUSABLE EDITORIAL TYPOGRAPHY & LIQUID GLASS PRIMITIVES       */
/* ============================================================ */

export function ArticleSection({
  id,
  badge,
  sectionBadge,
  title,
  subtitle,
  icon: Icon,
  themeColor,
  children,
  className,
}: {
  id: string;
  badge?: string;
  sectionBadge?: string;
  title: string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string }>;
  themeColor?: BlogArticleShellTheme;
  children: React.ReactNode;
  className?: string;
}) {
  const shellTheme = React.useContext(BlogArticleThemeContext);
  const effectiveThemeColor = themeColor || shellTheme || "blue";
  const theme = THEME_STYLES[effectiveThemeColor] || THEME_STYLES.blue;
  const sectionNumber = useSectionNumber(id);

  // Smart extract section prefix if in title (e.g. "P1.1: Title", "P2: Title", "1.2: Title", "1. Title")
  const { badge: extractedBadge, cleanTitle: parsedCleanTitle } = cleanSectionTitle(title);
  const displaySectionBadge = sectionBadge || sectionNumber?.badge || extractedBadge;
  const displayCategoryBadge = badge || sectionNumber?.category;
  const cleanTitle = parsedCleanTitle || title;
  const isNumericBadge = displaySectionBadge ? /^\d+(?:\.\d+)*$/.test(displaySectionBadge) : false;

  return (
    <section id={id} className={cn("scroll-mt-24 space-y-6 pt-2", className)}>
      {/* Editorial Chapter Header Box with Precision Running Border Beam */}
      <div className="relative overflow-hidden rounded-2xl border border-border/80 dark:border-white/12 bg-card/95 dark:bg-gradient-to-br dark:from-black dark:via-zinc-950/90 dark:to-black p-5 sm:p-7 shadow-xs dark:shadow-[0_12px_40px_rgba(0,0,0,0.95)] backdrop-blur-2xl transition-all">
        {/* Precision Running Border Beam (Traces exact border outline) */}
        <BorderBeam
          duration={6}
          borderWidth={1.5}
          colorFrom={theme.beamFrom}
          colorTo={theme.beamTo}
          beamLength={24}
          rx={16}
        />

        <div className="relative z-1 space-y-3">
          {/* Kicker bar: Category badge + Chapter pill badge */}
          <div className="flex flex-wrap items-center gap-2">
            {displaySectionBadge && (
              <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-0.8 rounded-lg text-xs font-mono font-black uppercase tracking-wider shadow-2xs border", theme.badgeBg)}>
                {Icon && <Icon className="size-3.5 shrink-0" />}
                {displaySectionBadge}
              </span>
            )}
            {displayCategoryBadge && (
              <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-muted-foreground/90 dark:text-muted-foreground/70">
                {!displaySectionBadge && Icon && <Icon className="size-3.5 shrink-0" />}
                {displaySectionBadge && <span className="text-border/80">•</span>}
                <span>{displayCategoryBadge}</span>
              </span>
            )}
          </div>

          {/* Main Chapter Title */}
          <h2 className="text-xl sm:text-2xl lg:text-[26px] font-extrabold text-foreground tracking-tight leading-snug">
            {isNumericBadge && (
              <span className="mr-2 font-mono tabular-nums text-foreground/90">
                {displaySectionBadge}.
              </span>
            )}
            {cleanTitle}
          </h2>

          {/* Subtitle / Synopsis */}
          {subtitle && (
            <p className="text-sm leading-relaxed text-muted-foreground pt-1 max-w-3xl font-normal">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {/* Main Section Content */}
      <div className="space-y-4">
        {children}
      </div>
    </section>
  );
}


export function ArticleCard({
  children,
  className,
  variant = "default",
}: {
  children: React.ReactNode;
  className?: string;
  variant?: "default" | "blue" | "emerald" | "amber" | "indigo" | "purple" | "red";
}) {
  const variantStyles = {
    default: "border-border/80 dark:border-white/12 dark:bg-black/90 shadow-2xs dark:shadow-[0_10px_36px_rgba(0,0,0,0.9)]",
    blue: "border-blue-200/90 dark:border-blue-500/35 bg-blue-50/60 dark:bg-gradient-to-br dark:from-black dark:via-blue-950/25 dark:to-black shadow-[0_0_30px_rgba(59,130,246,0.04)] dark:shadow-[0_0_40px_rgba(59,130,246,0.1)]",
    emerald: "border-emerald-200/90 dark:border-emerald-500/35 bg-emerald-50/60 dark:bg-gradient-to-br dark:from-black dark:via-emerald-950/25 dark:to-black shadow-[0_0_30px_rgba(16,185,129,0.04)] dark:shadow-[0_0_40px_rgba(16,185,129,0.1)]",
    amber: "border-amber-200/90 dark:border-amber-500/35 bg-amber-50/60 dark:bg-gradient-to-br dark:from-black dark:via-amber-950/25 dark:to-black shadow-[0_0_30px_rgba(245,158,11,0.04)] dark:shadow-[0_0_40px_rgba(245,158,11,0.1)]",
    indigo: "border-indigo-200/90 dark:border-indigo-500/35 bg-indigo-50/60 dark:bg-gradient-to-br dark:from-black dark:via-indigo-950/25 dark:to-black shadow-[0_0_30px_rgba(99,102,241,0.04)] dark:shadow-[0_0_40px_rgba(99,102,241,0.1)]",
    purple: "border-purple-200/90 dark:border-purple-500/35 bg-purple-50/60 dark:bg-gradient-to-br dark:from-black dark:via-purple-950/25 dark:to-black shadow-[0_0_30px_rgba(168,85,247,0.04)] dark:shadow-[0_0_40px_rgba(168,85,247,0.1)]",
    red: "border-rose-200/90 dark:border-rose-500/35 bg-rose-50/60 dark:bg-gradient-to-br dark:from-black dark:via-rose-950/25 dark:to-black shadow-[0_0_30px_rgba(239,68,68,0.04)] dark:shadow-[0_0_40px_rgba(239,68,68,0.1)]",
  };

  return (
    <div
      className={cn(
        "liquid-glass rounded-xl sm:rounded-2xl p-4 sm:p-6 space-y-3.5 relative overflow-hidden transition-all duration-300",
        variantStyles[variant],
        className
      )}
    >
      {/* Specular Liquid Glass Top Rim Light */}
      <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/40 dark:via-white/25 to-transparent pointer-events-none" />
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
    <p className={cn("text-[16px] sm:text-[17.5px] leading-[1.8] sm:leading-[1.85] text-foreground/90 font-normal tracking-[0.005em]", className)}>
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
  variant?: "info" | "warning" | "success" | "danger" | "purple" | "neutral";
  title?: string;
  icon?: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  className?: string;
}) {
  const variants = {
    info: "border-blue-200/90 bg-blue-50/60 text-foreground dark:border-blue-500/35 dark:bg-gradient-to-br dark:from-black dark:via-blue-950/20 dark:to-black",
    warning: "border-amber-200/90 bg-amber-50/60 text-foreground dark:border-amber-500/35 dark:bg-gradient-to-br dark:from-black dark:via-amber-950/20 dark:to-black",
    success: "border-emerald-200/90 bg-emerald-50/60 text-foreground dark:border-emerald-500/35 dark:bg-gradient-to-br dark:from-black dark:via-emerald-950/20 dark:to-black",
    danger: "border-rose-200/90 bg-rose-50/60 text-foreground dark:border-red-500/35 dark:bg-gradient-to-br dark:from-black dark:via-rose-950/20 dark:to-black",
    purple: "border-purple-200/90 bg-purple-50/60 text-foreground dark:border-indigo-500/35 dark:bg-gradient-to-br dark:from-black dark:via-indigo-950/20 dark:to-black",
    neutral: "border-border/80 dark:border-white/12 dark:bg-black/90 text-foreground",
  };

  const titleColors = {
    info: "text-blue-900 dark:text-blue-400 font-bold",
    warning: "text-amber-900 dark:text-amber-400 font-bold",
    success: "text-emerald-900 dark:text-emerald-400 font-bold",
    danger: "text-rose-900 dark:text-rose-400 font-bold",
    purple: "text-purple-900 dark:text-purple-400 font-bold",
    neutral: "text-foreground font-bold",
  };

  return (
    <div
      className={cn(
        "liquid-glass-subtle rounded-xl sm:rounded-2xl p-5 sm:p-6 space-y-3 relative overflow-hidden transition-all duration-300",
        variants[variant],
        className
      )}
    >
      {/* Specular Liquid Glass Top Rim Light */}
      <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/30 dark:via-white/20 to-transparent pointer-events-none" />
      {title && (
        <div className={cn("flex items-center gap-2 text-base sm:text-[17px] font-bold tracking-tight", titleColors[variant])}>
          {Icon && <Icon className="size-4.5 shrink-0" />}
          <span>{title}</span>
        </div>
      )}
      <div className="text-[15px] sm:text-[16px] leading-[1.75] text-foreground/90 space-y-2">{children}</div>
    </div>
  );
}

export function ArticlePillarCard({
  pillarNumber,
  title,
  children,
  badgeColor = "blue",
  className,
}: {
  pillarNumber: number | string;
  title: string;
  children: React.ReactNode;
  badgeColor?: "blue" | "indigo" | "emerald" | "amber" | "red" | "slate" | "purple";
  className?: string;
}) {
  const badgeStyles = {
    blue: "bg-blue-100/70 text-blue-900 border-blue-300/80 dark:bg-blue-500/15 dark:text-blue-400 dark:border-blue-500/30",
    indigo: "bg-indigo-100/70 text-indigo-900 border-indigo-300/80 dark:bg-indigo-500/15 dark:text-indigo-400 dark:border-indigo-500/30",
    emerald: "bg-emerald-100/70 text-emerald-900 border-emerald-300/80 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30",
    amber: "bg-amber-100/70 text-amber-900 border-amber-300/80 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30",
    red: "bg-rose-100/70 text-rose-900 border-rose-300/80 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/30",
    slate: "bg-slate-100 text-slate-800 border-slate-300/80 dark:bg-slate-500/15 dark:text-slate-300 dark:border-slate-500/30",
    purple: "bg-purple-100/70 text-purple-900 border-purple-300/80 dark:bg-purple-500/15 dark:text-purple-400 dark:border-purple-500/30",
  };

  return (
    <ArticleCard className={cn("space-y-3", className)}>
      <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-foreground">
        <Badge variant="outline" className={cn("text-[11px] px-2 py-0.5 font-bold font-mono uppercase tracking-wider", badgeStyles[badgeColor])}>
          Trụ cột {pillarNumber}
        </Badge>
        <h3 className="tracking-tight">{title}</h3>
      </div>
      <div className="text-[14px] sm:text-[15px] leading-relaxed text-foreground/85">
        {children}
      </div>
    </ArticleCard>
  );
}

export function ArticleQuote({
  quote,
  context,
  onCopy,
  copied = false,
  className,
}: {
  quote: string;
  context?: string;
  onCopy?: () => void;
  copied?: boolean;
  className?: string;
}) {
  return (
    <ArticleCallout variant="warning" className={cn("space-y-3", className)}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-amber-900 dark:text-amber-400 font-bold text-xs sm:text-sm">
          <QuoteIcon className="size-4 text-amber-800 dark:text-amber-400" />
          <span>{context || "Trích dẫn"}</span>
        </div>
        {onCopy && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onCopy}
            className="h-6.5 text-[11px] sm:text-xs gap-1 text-muted-foreground hover:text-foreground cursor-pointer px-2"
          >
            {copied ? <CheckIcon className="size-3 text-emerald-500" /> : <CopyIcon className="size-3" />}
            <span>{copied ? "Đã chép" : "Trích dẫn"}</span>
          </Button>
        )}
      </div>
      <blockquote className="text-[14.5px] sm:text-[16px] italic text-foreground/95 border-l-2 border-amber-600 dark:border-amber-500 pl-3.5 py-1 leading-[1.7] font-serif">
        {quote}
      </blockquote>
    </ArticleCallout>
  );
}

export function ArticleImage({
  src,
  alt,
  caption,
  priority = false,
  className,
  containerClassName,
  maxHeight = "max-h-[340px] sm:max-h-[380px]",
}: {
  src: string;
  alt: string;
  caption?: string;
  priority?: boolean;
  className?: string;
  containerClassName?: string;
  maxHeight?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Handle ESC key and body scroll lock when modal is open
  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <figure className={cn("my-5 sm:my-7 space-y-2 group flex flex-col items-center w-full", containerClassName)}>
      <div
        onClick={() => {
          setZoom(1);
          setIsOpen(true);
        }}
        className={cn(
          "relative w-fit max-w-full overflow-hidden rounded-2xl border border-border/80 dark:border-white/15 shadow-md transition-all duration-300 hover:border-amber-500/50 dark:hover:border-amber-400/40 hover:shadow-xl cursor-zoom-in bg-white",
          className
        )}
      >
        {/* Specular rim */}
        <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/40 dark:via-white/20 to-transparent pointer-events-none z-10" />

        {/* Full image hugging frame without black letterboxing */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          className={cn(
            "w-auto max-w-full h-auto object-contain block rounded-2xl transition-transform duration-300 group-hover:scale-[1.015] bg-white",
            maxHeight
          )}
        />

        {/* Zoom hover indicator badge */}
        <div className="absolute top-2.5 right-2.5 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-medium bg-black/85 text-white/95 backdrop-blur-md border border-white/20 shadow-lg">
            <Maximize2Icon className="size-3.5" />
            <span>Phóng to</span>
          </span>
        </div>
      </div>

      {caption && (
        <figcaption className="text-center text-xs sm:text-sm text-muted-foreground italic px-2 max-w-2xl">
          {caption}
        </figcaption>
      )}

      {/* Lightbox Modal with AnimatePresence (Portaled to document.body) */}
      {mounted && typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {isOpen && (
            <motion.div
              key="lightbox-modal"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="fixed inset-0 z-[9999] flex flex-col items-center justify-between bg-black/95 backdrop-blur-2xl p-3 sm:p-6 select-none"
              onClick={() => setIsOpen(false)}
            >
              {/* Top Toolbar */}
              <motion.div
                initial={{ opacity: 0, y: -14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                transition={{ duration: 0.2, delay: 0.04 }}
                className="w-full max-w-6xl flex items-center justify-end z-20 gap-3 text-white/90"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                    title="Thu nhỏ"
                  >
                    <ZoomOutIcon className="size-4" />
                  </button>
                  <span className="font-mono text-xs text-white/70 min-w-[3rem] text-center">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                    title="Phóng to"
                  >
                    <ZoomInIcon className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom(1)}
                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer text-xs font-mono"
                    title="Đặt lại (100%)"
                  >
                    <RotateCcwIcon className="size-4" />
                  </button>
                  <a
                    href={src}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                    title="Mở tab mới"
                  >
                    <ExternalLinkIcon className="size-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="p-2 rounded-xl bg-rose-500/80 hover:bg-rose-500 text-white transition-colors cursor-pointer ml-1 sm:ml-2"
                    title="Đóng (ESC)"
                  >
                    <XIcon className="size-4" />
                  </button>
                </div>
              </motion.div>

              {/* Main Fullsize Image Area */}
              <div
                className="flex-1 w-full flex items-center justify-center overflow-auto p-2 sm:p-4 cursor-default"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setIsOpen(false);
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <motion.img
                  src={src}
                  alt={alt}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: zoom }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ type: "spring", stiffness: 350, damping: 28 }}
                  style={{ transformOrigin: "center center" }}
                  className="max-w-full max-h-[85vh] object-contain rounded-xl shadow-2xl select-none cursor-grab active:cursor-grabbing bg-white"
                  onClick={(e) => e.stopPropagation()}
                />
              </div>

              {/* Bottom Caption Bar */}
              {caption && (
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 14 }}
                  transition={{ duration: 0.2, delay: 0.04 }}
                  className="w-full max-w-4xl text-center text-xs sm:text-sm text-white/80 italic px-5 py-2.5 bg-black/70 rounded-2xl border border-white/15 backdrop-blur-xl z-20 shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  {caption}
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </figure>
  );
}




export function BlogArticleShell({
  sections: rawSections,
  themeColor = "blue",
  topicLabel = "Nghiên cứu",
  readTime = "12 phút",
  showFooter = true,
  autoNumber = true,
  numberingMode = "auto",
  children,
}: BlogArticleShellProps) {
  const { sections, sectionMap } = useMemo(() => {
    if (!autoNumber) {
      const map: SectionNumberMap = {};
      return { sections: rawSections as BlogSectionItem[], sectionMap: map };
    }
    return generateNumberedSections(rawSections, numberingMode);
  }, [rawSections, autoNumber, numberingMode]);

  const [activeSection, setActiveSection] = useState<string>(sections[0]?.id || "");
  const [searchFilter, setSearchFilter] = useState("");
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  const pageRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLElement | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const activeItemRef = useRef<HTMLButtonElement | null>(null);
  const reduce = useReducedMotion();
  const theme = THEME_STYLES[themeColor] || THEME_STYLES.blue;

  useEffect(() => {
    setMounted(true);
  }, []);

  // Smoothly keep the active TOC item in view inside the sidebar nav when page scrolls
  useEffect(() => {
    if (activeItemRef.current && navRef.current) {
      const nav = navRef.current;
      const el = activeItemRef.current;
      const navRect = nav.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();

      if (elRect.top < navRect.top + 16 || elRect.bottom > navRect.bottom - 16) {
        el.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
          inline: "nearest",
        });
      }
    }
  }, [activeSection]);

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
      const isScrollerScrolled = (scroller.scrollTop || 0) > 200 || (window.scrollY || 0) > 200;
      setShowBackToTop(isScrollerScrolled);

      // Check if user has scrolled to the bottom of the container or window
      const maxScroll = scroller.scrollHeight - scroller.clientHeight;
      const isScrollerAtBottom =
        maxScroll > 20 && scroller.scrollTop >= maxScroll - 48;

      const docHeight = document.documentElement.scrollHeight;
      const winHeight = window.innerHeight;
      const winScroll = window.scrollY || document.documentElement.scrollTop || 0;
      const isWinAtBottom =
        docHeight - winHeight > 20 && winScroll + winHeight >= docHeight - 48;

      if ((isScrollerAtBottom || isWinAtBottom) && sections.length > 0) {
        setActiveSection(sections[sections.length - 1].id);
        return;
      }

      const viewportMid =
        scroller.getBoundingClientRect().top + scroller.clientHeight * 0.35;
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

  // Helper to parse hierarchical badge and title
  const parseSectionInfo = (s: BlogSectionItem) => {
    const { badge: extractedBadge, cleanTitle } = cleanSectionTitle(s.label);
    const badge = s.badge || extractedBadge;
    const title = cleanTitle || s.label;
    const isSub = badge?.includes(".") || false;

    return {
      badge,
      title,
      level: s.level ?? (isSub ? 2 : 1),
    };
  };

  // Filter sections for TOC sidebar search
  const visibleSections = useMemo(() => {
    if (!searchFilter.trim()) return sections;
    return sections.filter((s) =>
      s.label.toLowerCase().includes(searchFilter.toLowerCase()) ||
      (s.cat && s.cat.toLowerCase().includes(searchFilter.toLowerCase()))
    );
  }, [searchFilter, sections]);

  // Group sections by category when search is empty
  const groupedSections = useMemo(() => {
    if (searchFilter.trim()) {
      return [{ category: null, items: visibleSections }];
    }

    const groups: { category: string | null; items: BlogSectionItem[] }[] = [];
    let currentCat: string | null = null;
    let currentItems: BlogSectionItem[] = [];

    for (const s of visibleSections) {
      const cat = s.cat || null;
      if (cat !== currentCat) {
        if (currentItems.length > 0) {
          groups.push({ category: currentCat, items: currentItems });
        }
        currentCat = cat;
        currentItems = [s];
      } else {
        currentItems.push(s);
      }
    }
    if (currentItems.length > 0) {
      groups.push({ category: currentCat, items: currentItems });
    }

    return groups;
  }, [visibleSections, searchFilter]);

  const currentSection = useMemo(() => {
    return sections.find((s) => s.id === activeSection) || sections[0];
  }, [activeSection, sections]);

  const currentSectionIndex = useMemo(() => {
    const idx = sections.findIndex((s) => s.id === activeSection);
    return idx >= 0 ? idx + 1 : 1;
  }, [activeSection, sections]);

  return (
    <BlogArticleThemeContext.Provider value={themeColor}>
      <BlogSectionNumberContext.Provider value={sectionMap}>
        <div ref={pageRef} className="relative space-y-6 pb-6">
          {/* 2-Column Grid Layout matching Mirror's Edge & other blogs */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Sticky Blog TOC Sidebar (Desktop Only) — lg:col-span-2 */}
            <aside className="hidden lg:block lg:col-span-2 sticky top-4 space-y-2.5 max-w-full">
              <div className="liquid-glass rounded-2xl p-3.5 space-y-3 relative overflow-hidden dark:border-white/12 dark:shadow-[0_12px_40px_rgba(0,0,0,0.95)]">
                {/* Specular highlight */}
                <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/80 dark:via-white/30 to-transparent pointer-events-none" />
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

                {/* Nav links with Hierarchical Levels & Groupings */}
                <nav
                  ref={navRef}
                  className="space-y-2 max-h-[calc(100vh-220px)] overflow-y-auto overflow-x-hidden pr-1 custom-scrollbar"
                >
                  {groupedSections.map((group, gIdx) => (
                    <div key={gIdx} className="space-y-1">
                      {group.category && (
                        <div className="pt-1.5 pb-0.5 px-1 first:pt-0">
                          <div className="flex items-center gap-1.5 text-[9.5px] font-mono font-extrabold uppercase tracking-wider text-muted-foreground/80 dark:text-muted-foreground/70">
                            <span className={cn("size-1.5 rounded-full shrink-0", theme.text ? "bg-amber-400/80" : "bg-primary")} />
                            <span className="truncate">{group.category}</span>
                          </div>
                        </div>
                      )}

                      <div className={cn(group.category ? "space-y-0.5 pl-1.5 border-l border-border/30 dark:border-border/20 ml-1" : "space-y-0.5")}>
                        {group.items.map((s) => {
                          const Icon = s.icon;
                          const isActive = activeSection === s.id;
                          const { badge, title, level } = parseSectionInfo(s);

                          return (
                            <button
                              key={s.id}
                              ref={isActive ? activeItemRef : null}
                              onClick={() => scrollToSection(s.id)}
                              title={s.label}
                              className={cn(
                                "w-full text-left flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs transition-colors duration-150 group cursor-pointer border border-transparent box-border overflow-hidden min-w-0",
                                level === 2 && "text-[11.5px] pl-2",
                                isActive
                                  ? cn(theme.activeBg, "shadow-2xs")
                                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50 font-medium"
                              )}
                            >
                              {badge ? (
                                <span
                                  className={cn(
                                    "font-mono text-[9.5px] tabular-nums px-1 py-0.2 rounded shrink-0 font-bold transition-colors min-w-[1.25rem] text-center",
                                    isActive
                                      ? cn(theme.text, "bg-background/80 dark:bg-black/50 ring-1 ring-border/50")
                                      : "bg-muted/60 text-muted-foreground group-hover:text-foreground group-hover:bg-muted"
                                  )}
                                >
                                  {badge}
                                </span>
                              ) : (
                                Icon && (
                                  <Icon
                                    className={cn(
                                      "size-3.5 shrink-0 transition-transform group-hover:scale-110",
                                      isActive
                                        ? theme.text
                                        : "text-muted-foreground group-hover:text-foreground"
                                    )}
                                  />
                                )
                              )}
                              <span className="truncate leading-tight flex-1 block min-w-0 font-medium">{title}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </nav>
              </div>

              {/* Sidebar Back to Top */}
              <AnimatePresence>
                {showBackToTop && (
                  <motion.button
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    onClick={() => scrollToTop()}
                    className="liquid-glass-subtle w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-[10px] font-bold font-mono text-muted-foreground hover:text-foreground transition-all cursor-pointer"
                  >
                    <ArrowLeftIcon className={cn("size-3 rotate-90", theme.text)} />
                    <span>Lên đầu trang</span>
                  </motion.button>
                )}
              </AnimatePresence>
            </aside>

            {/* Main Article Body Container — lg:col-span-10 */}
            <main className="lg:col-span-10 space-y-6">
              {children}
              {showFooter && <BlogArticleFooter themeColor={themeColor} />}
            </main>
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
                      onClick={() => scrollToTop()}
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

                    {/* Section list with Hierarchical Layout */}
                    <div className="flex-1 overflow-y-auto overflow-x-hidden space-y-2 pr-0.5 custom-scrollbar max-h-[220px]">
                      {groupedSections.map((group, gIdx) => (
                        <div key={gIdx} className="space-y-1">
                          {group.category && (
                            <div className="text-[9px] font-mono font-bold uppercase text-muted-foreground/80 px-1 pt-1">
                              {group.category}
                            </div>
                          )}
                          <div className={cn(group.category ? "pl-1.5 border-l border-border/30 space-y-1" : "space-y-1")}>
                            {group.items.map((s) => {
                              const Icon = s.icon;
                              const isActive = activeSection === s.id;
                              const { badge, title } = parseSectionInfo(s);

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
                                    "w-full flex items-center justify-between p-2 rounded-xl text-[11px] font-medium transition-colors text-left cursor-pointer border border-transparent box-border overflow-hidden min-w-0",
                                    isActive
                                      ? theme.activeBg
                                      : "bg-muted/30 text-foreground/80 hover:bg-muted hover:text-foreground"
                                  )}
                                >
                                  <div className="flex items-center gap-1.5 truncate min-w-0 flex-1">
                                    {badge ? (
                                      <span className="font-mono text-[9px] tabular-nums px-1 py-0.2 rounded bg-background/60 font-bold shrink-0 min-w-[1.2rem] text-center">
                                        {badge}
                                      </span>
                                    ) : (
                                      <Icon className={cn("size-3.5 shrink-0", isActive ? theme.text : "text-muted-foreground")} />
                                    )}
                                    <span className="truncate block min-w-0">{title}</span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
              </div>,
              document.body
            )}
        </div>
      </BlogSectionNumberContext.Provider>
    </BlogArticleThemeContext.Provider>
  );
}

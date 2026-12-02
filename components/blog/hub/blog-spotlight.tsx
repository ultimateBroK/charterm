"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PauseIcon,
  PlayIcon,
} from "lucide-react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import type { BlogPost } from "@/lib/blog/posts-data";
import {
  extractCoverPaletteFromUrl,
  getCachedCoverPalette,
  getFallbackCoverPalette,
  type CoverPalette,
} from "@/lib/blog/cover-palette";
import { getBlogCategoryMeta, getBlogCategoryTextClass } from "./blog-categories";
import { cn } from "@/lib/utils";

interface BlogSpotlightProps {
  posts: readonly BlogPost[];
}

const AUTO_ADVANCE_MS = 9000;
const FOLIO_PAGE_SIZE = 5;
const STAGE_EASE = [0.22, 1, 0.36, 1] as const;

export function BlogSpotlight({ posts }: BlogSpotlightProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusWithin, setIsFocusWithin] = useState(false);
  const shouldReduceMotion = useReducedMotion();
  const plateRef = useRef<HTMLDivElement>(null);

  const safeIndex = posts.length > 0 ? activeIndex % posts.length : 0;
  const activePost = posts[safeIndex];

  const [palette, setPalette] = useState<CoverPalette>(() => {
    const first = posts[0];
    return (
      getCachedCoverPalette(first?.coverImage) ??
      getFallbackCoverPalette(first?.themeColor)
    );
  });

  // Pointer micro-parallax outside React render state
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 160, damping: 24, mass: 0.4 });
  const smoothY = useSpring(pointerY, { stiffness: 160, damping: 24, mass: 0.4 });
  const plateTranslateX = useTransform(smoothX, [-0.5, 0.5], [-6, 6]);
  const plateTranslateY = useTransform(smoothY, [-0.5, 0.5], [-6, 6]);

  const pageStart = Math.floor(safeIndex / FOLIO_PAGE_SIZE) * FOLIO_PAGE_SIZE;
  const sidePicks = useMemo(
    () => posts.slice(pageStart, pageStart + FOLIO_PAGE_SIZE),
    [posts, pageStart],
  );

  const folioRanges = useMemo(() => {
    const ranges: { start: number; end: number; label: string }[] = [];
    for (let start = 0; start < posts.length; start += FOLIO_PAGE_SIZE) {
      const end = Math.min(start + FOLIO_PAGE_SIZE, posts.length);
      ranges.push({
        start,
        end,
        label: `${String(start + 1).padStart(2, "0")}–${String(end).padStart(2, "0")}`,
      });
    }
    return ranges;
  }, [posts.length]);

  // Sync adaptive palette with active cover artwork & pre-warm visible folio window
  useEffect(() => {
    if (!activePost) return;
    const cached = getCachedCoverPalette(activePost.coverImage);
    if (cached) {
      setPalette(cached);
    } else {
      setPalette(getFallbackCoverPalette(activePost.themeColor));
    }

    let cancelled = false;
    if (activePost.coverImage && !cached) {
      extractCoverPaletteFromUrl(activePost.coverImage).then((extracted) => {
        if (!cancelled && extracted) {
          setPalette(extracted);
        }
      });
    }

    for (const pick of sidePicks) {
      if (pick.coverImage && !getCachedCoverPalette(pick.coverImage)) {
        void extractCoverPaletteFromUrl(pick.coverImage);
      }
    }

    return () => {
      cancelled = true;
    };
  }, [activePost, sidePicks]);

  const selectIndex = useCallback(
    (targetIdx: number, explicitDir?: 1 | -1) => {
      if (posts.length === 0) return;
      const normalized = ((targetIdx % posts.length) + posts.length) % posts.length;
      if (normalized === safeIndex) return;
      const inferredDir: 1 | -1 =
        explicitDir ?? (normalized > safeIndex ? 1 : -1);
      setDirection(inferredDir);
      setActiveIndex(normalized);
    },
    [posts.length, safeIndex],
  );

  const handlePrev = useCallback(() => {
    selectIndex(safeIndex - 1, -1);
  }, [safeIndex, selectIndex]);

  const handleNext = useCallback(() => {
    selectIndex(safeIndex + 1, 1);
  }, [safeIndex, selectIndex]);

  const isAutoRunning =
    posts.length > 1 &&
    !isPaused &&
    !isHovered &&
    !isFocusWithin &&
    !shouldReduceMotion;

  useEffect(() => {
    if (!isAutoRunning) return;
    const timer = window.setInterval(() => {
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % posts.length);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [isAutoRunning, posts.length, safeIndex]);

  const handlePlatePointerMove = (e: MouseEvent<HTMLDivElement>) => {
    if (shouldReduceMotion || !plateRef.current) return;
    const rect = plateRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    pointerX.set(Math.max(-0.5, Math.min(0.5, nx)));
    pointerY.set(Math.max(-0.5, Math.min(0.5, ny)));
  };

  const handlePlatePointerLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  const handleSectionKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable)
    ) {
      return;
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      handlePrev();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      handleNext();
    }
  };

  if (!activePost) return null;

  const folioNumber = String(safeIndex + 1).padStart(2, "0");
  const totalCountLabel = String(posts.length).padStart(2, "0");

  const coverVars = {
    "--cover-dominant": palette.dominant,
    "--cover-secondary": palette.secondary,
    "--cover-accent": palette.accent,
  } as CSSProperties;

  return (
    <section
      aria-label="Tiêu điểm biên tập"
      data-slot="blog-spotlight"
      style={coverVars}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocusWithin(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsFocusWithin(false);
        }
      }}
      onKeyDown={handleSectionKeyDown}
      className="blog-cover-theme relative overflow-hidden rounded-sm border border-border bg-card/35"
    >
      {/* Adaptive Chromatic Wash & Paper Grain */}
      <div aria-hidden="true" className="blog-spotlight-atmosphere pointer-events-none absolute inset-0" />
      <div aria-hidden="true" className="blog-cover-grain pointer-events-none absolute inset-0" />

      {/* Architectural Corner Registration Marks */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 size-2.5 border-t border-l border-border-strong/80"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-0 size-2.5 border-t border-r border-border-strong/80"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 size-2.5 border-b border-l border-border-strong/80"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 size-2.5 border-b border-r border-border-strong/80"
      />

      {/* Top Archival Calibration Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle px-4 py-1.5">
        <div className="flex min-w-0 items-center gap-2 font-mono text-micro tabular-nums text-muted-foreground">
          <span
            aria-hidden="true"
            className={cn(
              "size-2 shrink-0 rounded-full transition-colors duration-500",
              isAutoRunning && "animate-pulse",
            )}
            style={{ backgroundColor: "var(--cover-accent)" }}
          />
          <span className="font-semibold uppercase tracking-[0.14em] text-foreground/90 shrink-0">
            Tiêu điểm biên tập
          </span>
          <span aria-hidden="true" className="text-border-strong">
            /
          </span>
          <span className="shrink-0">
            <span className="font-semibold" style={{ color: "var(--cover-accent)" }}>
              {folioNumber}
            </span>
            <span className="text-muted-foreground"> / {totalCountLabel}</span>
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-border-strong">
            ·
          </span>
          <span
            className={cn(
              "hidden sm:inline truncate uppercase tracking-[0.1em]",
              getBlogCategoryTextClass(activePost.category),
            )}
          >
            {activePost.categoryName}
          </span>
        </div>

        {posts.length > 1 && (
          <div className="flex items-center gap-2 shrink-0">
            {/* Compact Folio Range Pills */}
            {folioRanges.length > 1 && (
              <div className="hidden xl:flex items-center gap-1 pr-1 font-mono text-[10.5px] tabular-nums">
                {folioRanges.map((range) => {
                  const isCurrentRange = range.start === pageStart;
                  return (
                    <button
                      key={range.label}
                      type="button"
                      onClick={() => selectIndex(range.start)}
                      aria-pressed={isCurrentRange}
                      className={cn(
                        "rounded-xs border px-1.5 py-0.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        isCurrentRange
                          ? "border-border-strong bg-background text-foreground font-medium"
                          : "border-transparent text-muted-foreground hover:border-border-subtle hover:text-foreground",
                      )}
                    >
                      {range.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Interactive Story Scrubber */}
            <div
              role="tablist"
              aria-label="Chọn bài tiêu điểm"
              className="hidden md:flex items-center gap-1 pr-1"
            >
              {posts.map((post, idx) => {
                const isActive = idx === safeIndex;
                return (
                  <button
                    key={post.slug}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Xem tiêu điểm ${idx + 1}: ${post.title}`}
                    onClick={() => selectIndex(idx)}
                    className="group py-1 px-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xs"
                  >
                    <span
                      className={cn(
                        "block h-1 rounded-full transition-all duration-300",
                        isActive
                          ? "w-6"
                          : "w-2 bg-border-strong/75 group-hover:bg-foreground/45",
                      )}
                      style={
                        isActive
                          ? { backgroundColor: "var(--cover-accent)" }
                          : undefined
                      }
                    />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setIsPaused((prev) => !prev)}
              aria-pressed={isPaused}
              aria-label={isPaused ? "Tiếp tục tự động chuyển bài" : "Tạm dừng tự động chuyển bài"}
              className="inline-flex size-6 items-center justify-center rounded-sm border border-border-subtle text-muted-foreground hover:border-border-strong hover:text-foreground active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {isPaused ? (
                <PlayIcon className="size-3" />
              ) : (
                <PauseIcon className="size-3" />
              )}
            </button>

            <div
              aria-label="Điều hướng tiêu điểm"
              className="flex items-center gap-1 font-mono text-micro tabular-nums"
            >
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Bài tiêu điểm trước"
                className="inline-flex size-6 items-center justify-center rounded-sm border border-border-subtle text-muted-foreground hover:border-border-strong hover:text-foreground active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ChevronLeftIcon className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Bài tiêu điểm tiếp theo"
                className="inline-flex size-6 items-center justify-center rounded-sm border border-border-subtle text-muted-foreground hover:border-border-strong hover:text-foreground active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ChevronRightIcon className="size-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Horizontal 12-Col Widescreen Banner Stage */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left 4 Cols — Framed Cover Artwork Plate */}
        <div className="lg:col-span-4 p-3 sm:p-3.5 flex items-center">
          {activePost.coverImage ? (
            <div
              ref={plateRef}
              onMouseMove={handlePlatePointerMove}
              onMouseLeave={handlePlatePointerLeave}
              className="blog-cover-plate-shadow relative w-full overflow-hidden rounded-sm border border-border-subtle bg-muted/20"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activePost.slug}
                  initial={
                    shouldReduceMotion
                      ? false
                      : { opacity: 0, x: direction * 18, scale: 0.985 }
                  }
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={
                    shouldReduceMotion
                      ? undefined
                      : { opacity: 0, x: direction * -18, scale: 0.985 }
                  }
                  transition={{ duration: 0.4, ease: STAGE_EASE }}
                  className="relative"
                >
                  <Link
                    to="/blog/$slug"
                    params={{ slug: activePost.slug }}
                    className="group relative block aspect-[16/10] w-full max-h-[206px] overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <motion.img
                      src={activePost.coverImage}
                      alt={activePost.title}
                      decoding="async"
                      style={
                        shouldReduceMotion
                          ? undefined
                          : { x: plateTranslateX, y: plateTranslateY }
                      }
                      className="size-full scale-[1.035] object-cover transition-transform duration-500 ease-out group-hover:scale-[1.055]"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/55 via-transparent to-transparent opacity-80"
                    />

                    {/* Anchored Bottom-Left Archival Plate Stamp */}
                    <div className="pointer-events-none absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-xs border border-border-subtle bg-background/88 backdrop-blur-md px-2 py-0.5 font-mono text-[10.5px] tabular-nums text-foreground/90">
                      <span className="font-semibold tracking-[0.12em]">
                        PLATE {folioNumber}
                      </span>
                      <span aria-hidden="true" className="text-border-strong">
                        ·
                      </span>
                      <span>{activePost.readTime}</span>
                    </div>

                    {/* Anchored Top-Right Open Cue */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-2.5 right-2.5 inline-flex size-6 items-center justify-center rounded-xs border border-border-subtle bg-background/85 backdrop-blur-md text-foreground/80 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
                    >
                      <ArrowUpRightIcon className="size-3.5" />
                    </div>
                  </Link>
                </motion.div>
              </AnimatePresence>

              {/* Auto-advance progress hair flush along bottom edge */}
              {posts.length > 1 && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-border-subtle/50"
                >
                  {isAutoRunning ? (
                    <motion.div
                      key={`progress-${activePost.slug}-${safeIndex}`}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{
                        duration: AUTO_ADVANCE_MS / 1000,
                        ease: "linear",
                      }}
                      className="h-full w-full origin-left"
                      style={{ backgroundColor: "var(--cover-accent)" }}
                    />
                  ) : (
                    <div
                      className="h-full w-full origin-left opacity-45"
                      style={{ backgroundColor: "var(--cover-accent)" }}
                    />
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="aspect-[16/10] w-full max-h-[206px] rounded-sm border border-border-subtle bg-muted/20 flex items-center justify-center font-mono text-xs text-muted-foreground">
              PLATE {folioNumber}
            </div>
          )}
        </div>

        {/* Center 5 Cols — Editorial Headline, Excerpt & CTA */}
        <article className="relative lg:col-span-5 p-3.5 sm:px-5 sm:py-4 flex flex-col justify-between gap-3">
          {/* Oversized Ghosted Folio Numeral */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute right-4 top-2 z-0 overflow-hidden"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={`folio-${activePost.slug}`}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.34, ease: STAGE_EASE }}
                className="block font-serif italic text-[72px] lg:text-[92px] leading-none tracking-[-0.06em]"
                style={{
                  color: "color-mix(in oklab, var(--cover-accent) 13%, transparent)",
                }}
              >
                {folioNumber}
              </motion.span>
            </AnimatePresence>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`copy-${activePost.slug}`}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.34, ease: STAGE_EASE }}
              className="relative z-10 space-y-2.5"
            >
              <div
                className="border-s-2 pl-3.5 space-y-1.5 transition-colors duration-500"
                style={{ borderColor: "var(--cover-accent)" }}
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-micro tabular-nums text-muted-foreground sm:hidden">
                  <span
                    className={cn(
                      "uppercase tracking-[0.12em] font-medium",
                      getBlogCategoryTextClass(activePost.category),
                    )}
                  >
                    {activePost.categoryName}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activePost.readTime}</span>
                </div>

                <Link
                  to="/blog/$slug"
                  params={{ slug: activePost.slug }}
                  className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xs"
                >
                  <h2 className="font-serif font-medium text-xl sm:text-[22px] lg:text-[24px] tracking-[-0.022em] leading-[1.18] text-foreground group-hover:text-primary transition-colors line-clamp-2 text-balance">
                    {activePost.title}
                  </h2>
                </Link>

                <p className="text-[13px] sm:text-[13.5px] text-muted-foreground leading-[1.52] line-clamp-2 text-pretty">
                  {activePost.excerpt}
                </p>
              </div>

              {activePost.stats && activePost.stats.length > 0 && (
                <dl className="flex flex-wrap items-stretch gap-1.5 pt-0.5 font-mono text-[11px] tabular-nums">
                  {activePost.stats.slice(0, 2).map((stat, idx) => (
                    <div
                      key={idx}
                      className="inline-flex items-center gap-1.5 rounded-xs border border-border-subtle bg-background/55 px-2 py-1"
                    >
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: "var(--cover-accent)" }}
                      />
                      <dt className="text-muted-foreground">{stat.label}:</dt>
                      <dd className="text-foreground font-medium">{stat.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </motion.div>
          </AnimatePresence>

          {/* Bottom Colophon Row */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-border-subtle">
            <div className="min-w-0 text-micro font-mono tabular-nums text-muted-foreground truncate">
              <span className="font-sans font-medium text-xs text-foreground">
                {activePost.author.name}
              </span>
              <span className="hidden sm:inline"> · {activePost.date}</span>
            </div>

            <Link
              to="/blog/$slug"
              params={{ slug: activePost.slug }}
              className="group inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm bg-foreground px-3 py-1.5 text-xs font-medium text-background hover:opacity-90 active:scale-[0.98] transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>Đọc chuyên đề</span>
              <ArrowRightIcon className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </article>

        {/* Right 3 Cols — Compact 5-Item Editorial Index Spine */}
        <aside className="lg:col-span-3 lg:border-l border-t lg:border-t-0 border-border-subtle flex flex-col bg-background/30">
          <ol className="divide-y divide-border-subtle flex-1 flex flex-col justify-between">
            {sidePicks.map((pick, idx) => {
              const globalIndex = pageStart + idx;
              const isCurrent = pick.slug === activePost.slug;
              const numLabel = String(globalIndex + 1).padStart(2, "0");
              const categoryMeta = getBlogCategoryMeta(pick.category);

              return (
                <li
                  key={pick.slug}
                  className="relative flex-1 flex items-center transition-colors duration-300"
                  style={
                    isCurrent
                      ? {
                          backgroundColor:
                            "color-mix(in oklab, var(--cover-dominant) 10%, transparent)",
                        }
                      : undefined
                  }
                >
                  {isCurrent && (
                    <motion.span
                      layoutId="spotlight-active-spine"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-[3px]"
                      style={{ backgroundColor: "var(--cover-accent)" }}
                    />
                  )}

                  <div className="flex w-full items-center justify-between gap-2.5 px-3.5 py-2">
                    <button
                      type="button"
                      onClick={() => selectIndex(globalIndex)}
                      aria-current={isCurrent ? "true" : undefined}
                      className="group min-w-0 flex-1 text-left space-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xs"
                    >
                      <div className="flex items-center gap-1.5 text-[10.5px] font-mono tabular-nums text-muted-foreground">
                        <span
                          className={cn(
                            "font-semibold transition-colors",
                            !isCurrent && "text-foreground/65 group-hover:text-foreground",
                          )}
                          style={isCurrent ? { color: "var(--cover-accent)" } : undefined}
                        >
                          {numLabel}
                        </span>
                        <span
                          aria-hidden="true"
                          className={cn("size-1.5 rounded-full shrink-0", categoryMeta.dotClass)}
                        />
                        <span className={cn("truncate", categoryMeta.textClass)}>
                          {categoryMeta.shortLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="shrink-0">{pick.readTime}</span>
                      </div>

                      <p
                        className={cn(
                          "font-serif font-medium text-[13.5px] leading-snug line-clamp-1 transition-colors",
                          isCurrent
                            ? "text-foreground"
                            : "text-foreground/85 group-hover:text-foreground",
                        )}
                      >
                        {pick.title}
                      </p>
                    </button>

                    <Link
                      to="/blog/$slug"
                      params={{ slug: pick.slug }}
                      aria-label={`Mở bài viết ${pick.title}`}
                      className={cn(
                        "inline-flex size-6 shrink-0 items-center justify-center rounded-xs border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        isCurrent
                          ? "border-border-strong bg-background/70 text-foreground hover:text-primary"
                          : "border-border-subtle text-muted-foreground hover:border-border-strong hover:text-foreground",
                      )}
                    >
                      <ArrowUpRightIcon className="size-3" />
                    </Link>
                  </div>
                </li>
              );
            })}
          </ol>

          {/* Compact Mobile/Tablet Folio Switcher */}
          {folioRanges.length > 1 && (
            <div className="xl:hidden flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-t border-border-subtle">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">
                Folio
              </span>
              <div className="flex flex-wrap items-center gap-1 font-mono text-[10.5px] tabular-nums">
                {folioRanges.map((range) => {
                  const isCurrentRange = range.start === pageStart;
                  return (
                    <button
                      key={range.label}
                      type="button"
                      onClick={() => selectIndex(range.start)}
                      aria-pressed={isCurrentRange}
                      className={cn(
                        "rounded-xs border px-1.5 py-0.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        isCurrentRange
                          ? "border-border-strong bg-background text-foreground font-medium"
                          : "border-transparent text-muted-foreground hover:border-border-subtle hover:text-foreground",
                      )}
                    >
                      {range.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}

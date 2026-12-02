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
import { getBlogCategoryTextClass } from "./blog-categories";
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

  // Sync adaptive palette with active cover artwork & pre-warm adjacent posts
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

    if (posts.length > 1) {
      const adjacent = [
        posts[(safeIndex - 1 + posts.length) % posts.length],
        posts[(safeIndex + 1) % posts.length],
      ];
      for (const adj of adjacent) {
        if (adj?.coverImage && !getCachedCoverPalette(adj.coverImage)) {
          void extractCoverPaletteFromUrl(adj.coverImage);
        }
      }
    }

    return () => {
      cancelled = true;
    };
  }, [activePost, posts, safeIndex]);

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
      className="blog-cover-theme relative"
    >
      {posts.length > 1 && (
        <>
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Bài tiêu điểm trước"
            className="group/nav absolute top-1/2 -translate-y-1/2 left-2 sm:-left-4 lg:-left-5 2xl:-left-14 z-30 inline-flex size-9 sm:size-11 items-center justify-center rounded-full border border-border-strong/80 bg-background/88 backdrop-blur-md text-foreground/85 hover:text-foreground hover:bg-card hover:border-foreground/40 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronLeftIcon className="size-5 transition-transform duration-200 group-hover/nav:-translate-x-0.5" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Bài tiêu điểm tiếp theo"
            className="group/nav absolute top-1/2 -translate-y-1/2 right-2 sm:-right-4 lg:-right-5 2xl:-right-14 z-30 inline-flex size-9 sm:size-11 items-center justify-center rounded-full border border-border-strong/80 bg-background/88 backdrop-blur-md text-foreground/85 hover:text-foreground hover:bg-card hover:border-foreground/40 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronRightIcon className="size-5 transition-transform duration-200 group-hover/nav:translate-x-0.5" />
          </button>
        </>
      )}

      <div className="relative overflow-hidden rounded-2xl border border-border bg-card/84 backdrop-blur-md">
        {/* Adaptive Chromatic Wash & Paper Grain */}
        <div aria-hidden="true" className="blog-spotlight-atmosphere pointer-events-none absolute inset-0" />
        <div aria-hidden="true" className="blog-cover-grain pointer-events-none absolute inset-0" />

        {/* Top Archival Calibration Bar */}
        <div className="relative z-10 flex items-center justify-between gap-3 border-b border-border-subtle px-5 sm:px-6 py-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2 font-mono text-micro tabular-nums text-muted-foreground">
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
                <div className="hidden lg:flex items-center gap-1 pr-1 font-mono text-[10.5px] tabular-nums">
                  {folioRanges.map((range) => {
                    const isCurrentRange = range.start === pageStart;
                    return (
                      <button
                        key={range.label}
                        type="button"
                        onClick={() => selectIndex(range.start)}
                        aria-pressed={isCurrentRange}
                        className={cn(
                          "rounded-md border px-1.5 py-0.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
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
                      className="group py-1 px-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
                    >
                      <span
                        className={cn(
                          "block h-1.5 rounded-full transition-all duration-300",
                          isActive
                            ? "w-7"
                            : "w-2.5 bg-border-strong/75 group-hover:bg-foreground/45",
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
                className="inline-flex size-7 items-center justify-center rounded-lg border border-border-subtle text-muted-foreground hover:border-border-strong hover:text-foreground active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {isPaused ? (
                  <PlayIcon className="size-3.5" />
                ) : (
                  <PauseIcon className="size-3.5" />
                )}
              </button>
            </div>
          )}
        </div>

        {/* Horizontal 2-Column 50/50 Widescreen Banner Stage */}
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-stretch lg:h-[440px] xl:h-[464px]">
          {/* Left 6 Cols — Framed Cover Artwork Plate */}
          <div className="lg:col-span-6 p-4 sm:p-6 lg:py-7 lg:pl-7 lg:pr-4 flex items-center lg:h-full">
            <div
              ref={plateRef}
              onMouseMove={handlePlatePointerMove}
              onMouseLeave={handlePlatePointerLeave}
              className="blog-cover-plate-shadow relative aspect-[16/10] lg:aspect-auto lg:h-full w-full overflow-hidden rounded-xl border border-border-subtle bg-muted/20"
            >
              <AnimatePresence initial={false}>
                <motion.div
                  key={activePost.slug}
                  initial={
                    shouldReduceMotion
                      ? false
                      : { opacity: 0, x: direction * 20 }
                  }
                  animate={{ opacity: 1, x: 0 }}
                  exit={
                    shouldReduceMotion
                      ? undefined
                      : { opacity: 0, x: direction * -20 }
                  }
                  transition={{ duration: 0.34, ease: STAGE_EASE }}
                  className="absolute inset-0 size-full"
                >
                  {activePost.coverImage ? (
                    <Link
                      to="/blog/$slug"
                      params={{ slug: activePost.slug }}
                      className="group relative block size-full overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                        className="absolute inset-0 size-full scale-[1.035] object-cover transition-transform duration-500 ease-out group-hover:scale-[1.055]"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/55 via-transparent to-transparent opacity-80"
                      />

                      {/* Anchored Bottom-Left Archival Plate Stamp */}
                      <div className="pointer-events-none absolute bottom-3.5 left-3.5 inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-background/88 backdrop-blur-md px-2.5 py-1 font-mono text-[11px] tabular-nums text-foreground/90">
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
                        className="pointer-events-none absolute top-3.5 right-3.5 inline-flex size-7 items-center justify-center rounded-lg border border-border-subtle bg-background/85 backdrop-blur-md text-foreground/80 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
                      >
                        <ArrowUpRightIcon className="size-4" />
                      </div>
                    </Link>
                  ) : (
                    <Link
                      to="/blog/$slug"
                      params={{ slug: activePost.slug }}
                      className="group relative flex size-full flex-col items-center justify-center gap-2 p-6 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-foreground/85">
                        PLATE {folioNumber}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                        {activePost.categoryName} · {activePost.readTime}
                      </span>
                    </Link>
                  )}
                </motion.div>
              </AnimatePresence>

              {/* Auto-advance progress hair flush along bottom edge */}
              {posts.length > 1 && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[2px] bg-border-subtle/50"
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
          </div>

          {/* Right 6 Cols — Editorial Headline, Excerpt, Stats & CTA */}
          <article className="lg:col-span-6 relative p-5 sm:px-7 sm:py-6 lg:py-7 lg:pl-6 lg:pr-8 flex flex-col justify-between gap-4 lg:h-full overflow-hidden">
            {/* Oversized Ghosted Folio Numeral */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute right-7 top-3 z-0 h-[144px] w-[180px] overflow-hidden"
            >
              <AnimatePresence initial={false}>
                <motion.span
                  key={`folio-${activePost.slug}`}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.28, ease: STAGE_EASE }}
                  className="absolute right-0 top-0 block font-serif italic text-[104px] lg:text-[140px] leading-none tracking-[-0.06em]"
                  style={{
                    color: "color-mix(in oklab, var(--cover-accent) 13%, transparent)",
                  }}
                >
                  {folioNumber}
                </motion.span>
              </AnimatePresence>
            </div>

            <div className="relative z-10 flex-1 min-h-[250px] sm:min-h-[270px] lg:min-h-0 overflow-hidden">
              <AnimatePresence initial={false}>
                <motion.div
                  key={`copy-${activePost.slug}`}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -10 }}
                  transition={{ duration: 0.28, ease: STAGE_EASE }}
                  className="absolute inset-0 flex flex-col justify-center space-y-3.5"
                >
                  <div
                    className="border-s-2 pl-4 sm:pl-5 space-y-2.5 transition-colors duration-500"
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
                      className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
                    >
                      <h2 className="font-serif font-medium text-2xl sm:text-[27px] lg:text-[30px] xl:text-[34px] tracking-[-0.025em] leading-[1.15] text-foreground group-hover:text-primary transition-colors line-clamp-3 text-balance">
                        {activePost.title}
                      </h2>
                    </Link>

                    <p className="text-[14px] sm:text-[15px] text-muted-foreground leading-[1.58] line-clamp-3 max-w-[58ch] text-pretty">
                      {activePost.excerpt}
                    </p>
                  </div>

                  {activePost.stats && activePost.stats.length > 0 && (
                    <dl className="flex flex-wrap items-stretch gap-2 pt-0.5 font-mono text-[11px] tabular-nums">
                      {activePost.stats.slice(0, 3).map((stat, idx) => (
                        <div
                          key={idx}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-background/55 px-2.5 py-1"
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
            </div>

            {/* Bottom Colophon Row */}
            <div className="relative z-10 flex items-center justify-between gap-3 pt-4 border-t border-border-subtle shrink-0">
            <div className="min-w-0 text-micro font-mono tabular-nums text-muted-foreground truncate">
              <span className="font-sans font-medium text-[13px] text-foreground">
                {activePost.author.name}
              </span>
              <span className="hidden sm:inline"> · {activePost.date}</span>
            </div>

            <Link
              to="/blog/$slug"
              params={{ slug: activePost.slug }}
              className="group inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-foreground px-5 py-2.5 text-[13.5px] font-medium text-background hover:opacity-90 active:scale-[0.98] transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>Đọc chuyên đề</span>
              <ArrowRightIcon className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </article>
        </div>
      </div>
    </section>
  );
}

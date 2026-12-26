"use client";

import {
  useCallback,
  useEffect,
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
import { FROSTED_CARD_SURFACE } from "@/components/panelui/frosted-surface";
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

const STAGE_EASE = [0.22, 1, 0.36, 1] as const;

export function BlogSpotlight({ posts }: BlogSpotlightProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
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
      onKeyDown={handleSectionKeyDown}
      className="blog-cover-theme relative"
    >
      <div className="relative">
        {posts.length > 1 && (
          <>
            <button
              type="button"
              data-blog-pill=""
              onClick={handlePrev}
              aria-label="Bài tiêu điểm trước"
              className="group/nav absolute -bottom-12 left-0 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:-left-4 lg:-left-5 2xl:-left-14 z-30 inline-flex size-9 sm:size-11 items-center justify-center rounded-full border border-border bg-card/75 dark:bg-[rgb(8_8_8/0.78)] backdrop-blur-md shadow-[var(--btn-frosted-shadow)] text-foreground/90 hover:text-foreground hover:bg-accent/80 dark:hover:bg-[rgb(20_20_20/0.88)] hover:border-border-strong transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronLeftIcon className="size-5 transition-transform duration-200 group-hover/nav:-translate-x-0.5" />
            </button>
            <button
              type="button"
              data-blog-pill=""
              onClick={handleNext}
              aria-label="Bài tiêu điểm tiếp theo"
              className="group/nav absolute -bottom-12 right-0 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:-right-4 lg:-right-5 2xl:-right-14 z-30 inline-flex size-9 sm:size-11 items-center justify-center rounded-full border border-border bg-card/75 dark:bg-[rgb(8_8_8/0.78)] backdrop-blur-md shadow-[var(--btn-frosted-shadow)] text-foreground/90 hover:text-foreground hover:bg-accent/80 dark:hover:bg-[rgb(20_20_20/0.88)] hover:border-border-strong transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronRightIcon className="size-5 transition-transform duration-200 group-hover/nav:translate-x-0.5" />
            </button>
          </>
        )}

        <div className={cn("relative overflow-hidden rounded-2xl", FROSTED_CARD_SURFACE)}>
          {/* Adaptive Chromatic Wash & Paper Grain */}
          <div aria-hidden="true" className="blog-spotlight-atmosphere pointer-events-none absolute inset-0" />
          <div aria-hidden="true" className="blog-cover-grain pointer-events-none absolute inset-0" />

          {/* Horizontal 2-Column 50/50 Widescreen Banner Stage */}
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-stretch lg:min-h-[384px] lg:h-[432px] xl:h-[456px]">
          {/* Left 6 Cols — Framed Cover Artwork Plate */}
          <div className="lg:col-span-6 p-[12px] pb-[8px] sm:p-6 lg:p-[24px] lg:pr-[12px] flex items-center lg:h-full lg:min-h-0">
            <div
              ref={plateRef}
              onMouseMove={handlePlatePointerMove}
              onMouseLeave={handlePlatePointerLeave}
              className="blog-cover-plate-shadow relative aspect-[16/9] sm:aspect-[16/10] lg:aspect-auto lg:h-full w-full overflow-hidden rounded-xl border border-border-subtle bg-muted/20 dark:bg-black/70"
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

                      {/* Anchored Top-Right Open Cue */}
                      <div
                        aria-hidden="true"
                        data-slot="blog-spotlight-inner-pill"
                        className="pointer-events-none absolute top-3.5 right-3.5 inline-flex size-7 items-center justify-center rounded-lg border border-border-subtle bg-background/82 dark:bg-[rgb(8_8_8/0.78)] backdrop-blur-md text-foreground/80 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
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

            </div>
          </div>

          {/* Right 6 Cols — Editorial Headline, Excerpt, Stats & CTA */}
          <article className="blog-spotlight-copy lg:col-span-6 relative flex flex-col justify-between h-[332px] sm:h-[348px] lg:h-full min-h-0 overflow-hidden">
            <div className="relative z-10 flex-1 min-h-0 overflow-hidden">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`copy-${activePost.slug}`}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: STAGE_EASE }}
                  className="relative flex flex-col justify-center h-full min-h-0 gap-2.5 sm:gap-3"
                >
                  <div
                    className="border-s-2 ps-[calc(var(--copy-inset)-2px)] space-y-[4px] sm:space-y-2 py-0.5 transition-colors duration-500 min-w-0"
                    style={{ borderColor: "var(--cover-accent)" }}
                  >
                    <div className="flex flex-nowrap items-center gap-x-[5px] sm:gap-x-2 font-mono text-micro tabular-nums text-muted-foreground min-w-0">
                      <span
                        className={cn(
                          "uppercase tracking-[0.12em] font-medium truncate min-w-0",
                          getBlogCategoryTextClass(activePost.category),
                        )}
                      >
                        {activePost.categoryName}
                      </span>
                      <span aria-hidden="true" className="shrink-0">·</span>
                      <span className="shrink-0 whitespace-nowrap">{activePost.readTime}</span>
                    </div>

                    <Link
                      to="/blog/$slug"
                      params={{ slug: activePost.slug }}
                      className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
                    >
                      <h2 className="font-serif font-medium text-xl sm:text-[25px] lg:text-[27px] xl:text-[30px] tracking-[-0.025em] leading-[1.2] sm:py-0.5 text-foreground group-hover:text-primary transition-colors text-balance line-clamp-3 sm:line-clamp-4">
                        {activePost.title}
                      </h2>
                    </Link>

                    <p className="text-[13.5px] sm:text-[14.5px] text-muted-foreground leading-[1.52] line-clamp-2 max-w-[58ch] text-pretty">
                      {activePost.excerpt}
                    </p>
                  </div>

                  {activePost.stats && activePost.stats.length > 0 && (
                    <dl className="ms-(--copy-inset) divide-y divide-border-subtle text-[11px] sm:text-xs leading-relaxed tabular-nums shrink-0">
                      {activePost.stats.slice(0, 3).map((stat) => (
                        <div
                          key={stat.label}
                          className="flex flex-nowrap items-baseline justify-between gap-x-[10px] sm:gap-x-[12px] py-[4px] sm:py-1.5 min-w-0"
                        >
                          <dt className="text-muted-foreground truncate min-w-0 shrink-0 max-w-[48%]">
                            {stat.label}
                          </dt>
                          <dd className="font-medium text-foreground truncate min-w-0 text-right">
                            {stat.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Bottom Colophon Row */}
            <div className="relative z-10 flex items-center justify-between gap-3 ms-(--copy-inset) pt-[8px] sm:pt-3 border-t border-border-subtle shrink-0">
            <div className="min-w-0 flex-1 truncate text-micro font-mono tabular-nums text-muted-foreground">
              <span className="font-sans font-medium text-[13px] text-foreground">
                {activePost.author.name}
              </span>
              <span className="hidden sm:inline"> · {activePost.date}</span>
            </div>

            <Link
              to="/blog/$slug"
              params={{ slug: activePost.slug }}
              data-slot="blog-spotlight-inner-pill"
              className="group inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-border-strong/80 bg-card/82 dark:bg-[rgb(8_8_8/0.82)] shadow-[var(--btn-frosted-shadow)] px-4 py-1.5 sm:px-5 sm:py-2 text-[13px] sm:text-[13.5px] font-medium text-foreground hover:bg-accent/85 dark:hover:bg-[rgb(22_22_22/0.92)] hover:border-foreground/35 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>Đọc chuyên đề</span>
              <ArrowRightIcon className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>
          </article>
          </div>
        </div>
      </div>

      {posts.length > 1 && (
        <div
          role="tablist"
          aria-label="Chọn bài tiêu điểm"
          className="mt-[12px] min-h-9 px-11 sm:min-h-0 sm:px-0 flex flex-wrap items-center justify-center gap-1.5"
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
                className="group py-1.5 px-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full"
              >
                <span
                  className={cn(
                    "block h-1.5 rounded-full transition-all duration-300",
                    isActive
                      ? "w-7"
                      : "w-1.5 bg-foreground/25 group-hover:bg-foreground/55",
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
      )}
    </section>
  );
}

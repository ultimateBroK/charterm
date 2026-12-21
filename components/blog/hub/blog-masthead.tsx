"use client";

import { useMemo, type ReactNode } from "react";
import { SearchIcon } from "lucide-react";
import type { BlogPost, BlogPostCategory } from "@/lib/blog/posts-data";
import { cn } from "@/lib/utils";
import { GradientASCII } from "./gradient-ascii";
import { useTheme } from "@/components/theme-provider";
import { BLOG_CATEGORIES } from "./blog-categories";

interface BlogMastheadProps {
  totalPosts: number;
  filteredCount: number;
  totalReadMinutes: number;
  categoryCounts: Record<string, number>;
  onOpenCommand: () => void;
  featuredPost?: BlogPost;
  onSelectCategory?: (category: BlogPostCategory | "all") => void;
  children?: ReactNode;
}

export function BlogMasthead({
  totalPosts,
  filteredCount,
  totalReadMinutes,
  categoryCounts,
  onOpenCommand,
  children,
}: BlogMastheadProps) {
  const { resolvedTheme } = useTheme();
  const hasSpotlight = Boolean(children);

  const activeCategories = useMemo(
    () => BLOG_CATEGORIES.filter((c) => c.id !== "all" && (categoryCounts[c.id] ?? 0) > 0),
    [categoryCounts],
  );

  const approxHours = Math.max(1, Math.round(totalReadMinutes / 60));

  return (
    <div
      data-slot="blog-hero-canopy"
      className={cn(
        "relative w-full overflow-hidden bg-background",
        !hasSpotlight && "border-b border-border",
      )}
    >
      <div aria-hidden="true" className="blog-spectrum absolute inset-0">
        <GradientASCII
          shape="canopy"
          colors={["#00e6be", "#00b6fa", "#575aff", "#ab49ef", "#ff5086", "#ff993e", "#ffcf68"]}
          characters=" .:·+*×#"
          lightMode={resolvedTheme === "light"}
          cellSize={13}
          colorCycleSpeed={0.16}
          colorCycleSpan={2.3}
          speed={0.45}
          glow={0.24}
          flicker={0.08}
          mouseInteraction
          clickEffect="wave"
        />
      </div>
      <header
        aria-label="Khảo Cứu & Chuyên Đề"
        className="relative z-10 w-full"
      >
        <div className="relative z-10 blog-page-width">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 sm:gap-3 py-[8px] sm:py-4">
          {/* Left: Compact Eyebrow Metadata + Serif Title */}
          <div className="sm:space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-[5px] sm:gap-x-2 sm:gap-y-0.5 font-mono text-micro tabular-nums text-muted-foreground">
              <span className="max-sm:basis-full uppercase tracking-[0.16em] font-medium text-foreground/90">
                Charterm Monographs
              </span>
              <span aria-hidden="true" className="text-border-strong">
                /
              </span>
              <span>{totalPosts} bài</span>
              <span aria-hidden="true">·</span>
              <span>{activeCategories.length} chuyên mục</span>
              <span aria-hidden="true">·</span>
              <span>
                {totalReadMinutes} phút
                <span className="hidden sm:inline"> (~{approxHours}h đọc)</span>
              </span>
              {filteredCount !== totalPosts && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-primary">Đang lọc {filteredCount}</span>
                </>
              )}
            </div>

            <div className="flex items-center justify-between gap-3">
              <h1 className="font-serif font-normal text-[22px] sm:text-[28px] lg:text-[38px] tracking-[-0.025em] leading-[1.16] py-0.5 text-foreground text-balance">
                Khảo Cứu &amp; Chuyên Đề
              </h1>

              <button
                type="button"
                data-blog-pill=""
                onClick={onOpenCommand}
                aria-label="Tìm nhanh chuyên đề"
                className="lg:hidden inline-flex items-center gap-1.5 rounded-full border border-border bg-card/75 dark:bg-[rgb(8_8_8/0.78)] backdrop-blur-md shadow-[var(--btn-frosted-shadow)] px-3 max-sm:mb-[16px] py-[10px] sm:py-1.5 text-micro font-mono text-muted-foreground hover:text-foreground hover:bg-accent/80 dark:hover:bg-[rgb(20_20_20/0.88)] hover:border-border-strong transition-colors cursor-pointer shrink-0"
              >
                <SearchIcon className="size-3.5 text-primary" />
                <span>Tìm</span>
              </button>
            </div>
          </div>

          {/* Right: 1-Line Editorial Scope + Command Search */}
          <div className="hidden lg:flex flex-col lg:items-end gap-1.5 shrink-0">
            <p className="hidden xl:block text-xs text-foreground/75 whitespace-nowrap text-right">
              Chuyên khảo thị trường, tâm lý, AI &amp; thể chế.
            </p>

            <button
              type="button"
              data-blog-pill=""
              onClick={onOpenCommand}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card/75 dark:bg-[rgb(8_8_8/0.78)] backdrop-blur-md shadow-[var(--btn-frosted-shadow)] px-3 py-1 text-micro font-mono text-muted-foreground hover:text-foreground hover:bg-accent/80 dark:hover:bg-[rgb(20_20_20/0.88)] hover:border-border-strong transition-colors cursor-pointer"
            >
              <SearchIcon className="size-3 text-primary" />
              <span>Tìm nhanh</span>
              <kbd className="hidden sm:inline-flex h-4 min-w-4 items-center justify-center rounded-sm border border-border-subtle bg-muted/60 dark:bg-black/70 px-1 text-[10px] leading-none text-muted-foreground">
                /
              </kbd>
            </button>
          </div>
        </div>
      </div>
      </header>

      {children && <div className="relative z-20">{children}</div>}
    </div>
  );
}

"use client";

import { useMemo, type ReactNode } from "react";
import { SearchIcon } from "lucide-react";
import type { BlogPost, BlogPostCategory } from "@/lib/blog/posts-data";
import { cn } from "@/lib/utils";
import { useTheme } from "@/components/theme-provider";
import { BLOG_CATEGORIES } from "./blog-categories";
import { GradientASCII } from "./gradient-ascii";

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

// Sequential 7-stop rainbow spectrum (Red -> Orange -> Yellow -> Emerald -> Cyan -> Blue -> Violet)
const DARK_RAINBOW_COLORS = [
  "#ef4444",
  "#f97316",
  "#eab308",
  "#10b981",
  "#06b6d4",
  "#3b82f6",
  "#a855f7",
];

const LIGHT_RAINBOW_COLORS = [
  "#dc2626",
  "#ea580c",
  "#ca8a04",
  "#059669",
  "#0891b2",
  "#2563eb",
  "#7c3aed",
];

export function BlogMasthead({
  totalPosts,
  filteredCount,
  totalReadMinutes,
  categoryCounts,
  onOpenCommand,
  onSelectCategory,
  children,
}: BlogMastheadProps) {
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === "light";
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
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 size-full">
        <GradientASCII
          colors={isLight ? LIGHT_RAINBOW_COLORS : DARK_RAINBOW_COLORS}
          colorCycleSpeed={0.35}
          colorCycleSpan={hasSpotlight ? 2.6 : 2.4}
          shape={hasSpotlight ? "canopy" : "horizon"}
          characters=" .:-=+*#%@"
          cellSize={hasSpotlight ? 15 : 16}
          density={hasSpotlight ? 0.84 : 0.78}
          glyphOpacity={isLight ? (hasSpotlight ? 0.72 : 0.68) : hasSpotlight ? 0.88 : 0.82}
          gradientOpacity={isLight ? (hasSpotlight ? 0.76 : 0.72) : hasSpotlight ? 0.92 : 0.86}
          glow={isLight ? (hasSpotlight ? 0.14 : 0.12) : hasSpotlight ? 0.3 : 0.24}
          flicker={0.18}
          softness={hasSpotlight ? 0.74 : 0.55}
          scale={hasSpotlight ? 1.08 : 1.12}
          flow={hasSpotlight ? 0.48 : 0.45}
          speed={0.75}
          grain={0.07}
          mouseInteraction
          scrambleRadius={0.12}
          clickEffect="wave"
          intro
          lightMode={isLight}
          fontFamily='"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace'
          className="h-full w-full"
        />
      </div>

      {/* Directional readability scrims so serif typography stays crisp while keeping flank ASCII luminous */}
      {hasSpotlight ? (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,transparent_0%,transparent_58%,color-mix(in_oklab,var(--background)_68%,transparent)_86%,var(--background)_100%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_54%_62%_at_50%_58%,color-mix(in_oklab,var(--background)_58%,transparent)_0%,color-mix(in_oklab,var(--background)_22%,transparent)_58%,transparent_84%)]"
          />
        </>
      ) : (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 backdrop-blur-[2px] bg-[linear-gradient(180deg,color-mix(in_oklab,var(--background)_92%,transparent)_0%,color-mix(in_oklab,var(--background)_76%,transparent)_60%,color-mix(in_oklab,var(--background)_52%,transparent)_100%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_78%_82%_at_22%_64%,color-mix(in_oklab,var(--background)_76%,transparent)_0%,transparent_74%)]"
          />
        </>
      )}

      <header
        aria-label="Khảo Cứu & Chuyên Đề"
        className="relative z-10 w-full"
      >
        {hasSpotlight && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[calc(100%+48px)] backdrop-blur-md [mask-image:linear-gradient(180deg,black_0%,black_58%,transparent_100%)] [-webkit-mask-image:linear-gradient(180deg,black_0%,black_58%,transparent_100%)]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[calc(100%+64px)] bg-[linear-gradient(180deg,var(--background)_0%,color-mix(in_oklab,var(--background)_92%,transparent)_36%,color-mix(in_oklab,var(--background)_72%,transparent)_62%,color-mix(in_oklab,var(--background)_28%,transparent)_82%,transparent_100%)]"
            />
          </>
        )}
        <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 py-3.5 sm:py-4">
          {/* Left: Compact Eyebrow Metadata + Serif Title */}
          <div className="space-y-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-micro tabular-nums text-muted-foreground">
              <span className="uppercase tracking-[0.16em] font-medium text-foreground/90">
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
                {totalReadMinutes} phút (~{approxHours}h đọc)
              </span>
              {filteredCount !== totalPosts && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-primary">Đang lọc {filteredCount}</span>
                </>
              )}
            </div>

            <h1 className="font-serif font-normal text-2xl sm:text-[28px] lg:text-[31px] tracking-[-0.025em] leading-[1.16] py-0.5 text-foreground text-balance">
              Khảo Cứu &amp; Chuyên Đề
            </h1>
          </div>

          {/* Right: 1-Line Editorial Scope + Quick Category Links + Command Search */}
          <div className="flex flex-col lg:items-end gap-1.5 shrink-0">
            <p className="hidden xl:block text-xs text-foreground/75 whitespace-nowrap text-right">
              Chuyên khảo thị trường, tâm lý, AI &amp; thể chế.
            </p>

            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
              {activeCategories.length > 0 && (
                <nav
                  aria-label="Đi nhanh tới chuyên mục"
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 text-micro font-mono tabular-nums"
                >
                  {activeCategories.map((cat) => {
                    const count = categoryCounts[cat.id] ?? 0;
                    if (onSelectCategory) {
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => onSelectCategory(cat.id)}
                          className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        >
                          <span>{cat.shortLabel}</span>
                          <span className="text-foreground/70">{count}</span>
                        </button>
                      );
                    }
                    return (
                      <span
                        key={cat.id}
                        className="inline-flex items-center gap-1 text-muted-foreground"
                      >
                        <span>{cat.shortLabel}</span>
                        <span className="text-foreground/70">{count}</span>
                      </span>
                    );
                  })}
                </nav>
              )}

              <button
                type="button"
                onClick={onOpenCommand}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-card/75 backdrop-blur-md px-2.5 py-1 text-micro font-mono text-muted-foreground hover:text-foreground hover:bg-card hover:border-border-strong transition-colors cursor-pointer"
              >
                <SearchIcon className="size-3 text-primary" />
                <span>Tìm nhanh</span>
                <kbd className="inline-flex h-4 min-w-4 items-center justify-center rounded-sm border border-border-subtle bg-muted/50 px-1 text-[10px] leading-none text-muted-foreground">
                  /
                </kbd>
              </button>
            </div>
          </div>
        </div>
      </div>
      </header>

      {children && <div className="relative z-20">{children}</div>}
    </div>
  );
}

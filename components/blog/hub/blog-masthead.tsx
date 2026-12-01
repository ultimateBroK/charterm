"use client";

import { useMemo } from "react";
import { SearchIcon } from "lucide-react";
import type { BlogPost, BlogPostCategory } from "@/lib/blog/posts-data";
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
}: BlogMastheadProps) {
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === "light";

  const activeCategories = useMemo(
    () => BLOG_CATEGORIES.filter((c) => c.id !== "all" && (categoryCounts[c.id] ?? 0) > 0),
    [categoryCounts],
  );

  const approxHours = Math.max(1, Math.round(totalReadMinutes / 60));

  return (
    <header
      aria-label="Khảo Cứu & Chuyên Đề"
      className="relative w-full overflow-hidden border-b border-border bg-background"
    >
      <div aria-hidden="true" className="absolute inset-0 size-full">
        <GradientASCII
          colors={isLight ? LIGHT_RAINBOW_COLORS : DARK_RAINBOW_COLORS}
          colorCycleSpeed={0.35}
          colorCycleSpan={2.4}
          shape="horizon"
          characters=" .:-=+*#%@"
          cellSize={16}
          density={0.78}
          glyphOpacity={isLight ? 0.68 : 0.82}
          gradientOpacity={isLight ? 0.72 : 0.86}
          glow={isLight ? 0.12 : 0.24}
          flicker={0.18}
          softness={0.55}
          scale={1.12}
          flow={0.45}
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

      {/* Directional readability scrims so serif typography stays crisp over cycling rainbow phases */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background/72 via-background/38 to-background/92"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_78%_82%_at_22%_64%,color-mix(in_oklab,var(--background)_76%,transparent)_0%,transparent_74%)]"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Editorial Folio Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-b border-border-subtle">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-micro tabular-nums text-muted-foreground">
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

          <button
            type="button"
            onClick={onOpenCommand}
            className="inline-flex items-center gap-2 rounded-sm border border-border bg-card/75 backdrop-blur-md px-2.5 py-1 text-micro font-mono text-muted-foreground hover:text-foreground hover:bg-card hover:border-border-strong transition-colors cursor-pointer"
          >
            <SearchIcon className="size-3 text-primary" />
            <span>Tìm nhanh</span>
            <kbd className="inline-flex h-4 min-w-4 items-center justify-center rounded-xs border border-border-subtle bg-muted/50 px-1 text-[10px] leading-none text-muted-foreground">
              /
            </kbd>
          </button>
        </div>

        {/* Asymmetric 12-Col Broadsheet Title Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end py-8 sm:py-11">
          <div className="lg:col-span-7">
            <h1 className="font-serif font-normal text-4xl sm:text-5xl lg:text-[56px] tracking-[-0.028em] leading-[1.04] text-foreground text-balance">
              Khảo Cứu &amp; Chuyên Đề
            </h1>
          </div>

          <div className="lg:col-span-5 space-y-4 lg:pb-1">
            <p className="text-[14.5px] sm:text-[15px] text-foreground/85 leading-[1.65] text-pretty">
              Lưu trữ chuyên khảo về cấu trúc thị trường tài chính, tâm lý hành vi, kiến trúc AI
              và phân tích thể chế — thiết kế cho việc đọc sâu và đối chiếu dữ liệu.
            </p>

            {activeCategories.length > 0 && (
              <nav
                aria-label="Đi nhanh tới chuyên mục"
                className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-3 border-t border-border-subtle text-micro font-mono tabular-nums"
              >
                {activeCategories.map((cat) => {
                  const count = categoryCounts[cat.id] ?? 0;
                  if (onSelectCategory) {
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => onSelectCategory(cat.id)}
                        className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                      >
                        <span>{cat.shortLabel}</span>
                        <span className="text-foreground/70">{count}</span>
                      </button>
                    );
                  }
                  return (
                    <span
                      key={cat.id}
                      className="inline-flex items-center gap-1.5 text-muted-foreground"
                    >
                      <span>{cat.shortLabel}</span>
                      <span className="text-foreground/70">{count}</span>
                    </span>
                  );
                })}
              </nav>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

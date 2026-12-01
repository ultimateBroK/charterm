"use client";

import { useState, useMemo, useEffect, useRef, useCallback, type ComponentType } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRightIcon,
  BookOpenIcon,
  BrainIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  CpuIcon,
  Gamepad2Icon,
  LayersIcon,
  ScaleIcon,
  SearchIcon,
  Share2Icon,
  SparklesIcon,
  XIcon,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  BLOG_POSTS,
  filterBlogPosts,
  type BlogPostCategory,
} from "@/lib/blog/posts-data";
import { getBlogTheme } from "./blog-theme-config";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { Input } from "@/components/panelui/input";
import { cn } from "@/lib/utils";

const CATEGORIES: {
  id: BlogPostCategory | "all";
  label: string;
  icon: ComponentType<{ className?: string }>;
}[] = [
  { id: "all", label: "Tất cả", icon: SparklesIcon },
  { id: "tech-ai-philosophy", label: "Công nghệ & AI", icon: CpuIcon },
  { id: "social-political-analysis", label: "Xã hội & Tư pháp", icon: ScaleIcon },
  { id: "trading-psychology", label: "Tâm lý Giao dịch", icon: BrainIcon },
  { id: "market-structure", label: "Cấu trúc Thị trường", icon: LayersIcon },
  { id: "game-philosophy", label: "Triết học & Game", icon: Gamepad2Icon },
];

const AUTOPLAY_INTERVAL_MS = 6000;

export function BlogHubPage() {
  const prefersReducedMotion = useReducedMotion();
  const [selectedCategory, setSelectedCategory] = useState<BlogPostCategory | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);
  const articlesSectionRef = useRef<HTMLDivElement>(null);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: BLOG_POSTS.length };
    for (const post of BLOG_POSTS) {
      counts[post.category] = (counts[post.category] || 0) + 1;
    }
    return counts;
  }, []);

  const bannerPosts = useMemo(() => {
    const featured = BLOG_POSTS.filter((p) => p.featured);
    return featured.length > 0 ? featured : BLOG_POSTS;
  }, []);

  const nextSlide = useCallback(() => {
    setSlideDirection(1);
    setCurrentSlide((prev) => (prev + 1) % bannerPosts.length);
  }, [bannerPosts.length]);

  const prevSlide = useCallback(() => {
    setSlideDirection(-1);
    setCurrentSlide((prev) => (prev - 1 + bannerPosts.length) % bannerPosts.length);
  }, [bannerPosts.length]);

  useEffect(() => {
    if (prefersReducedMotion || isPaused || searchQuery.trim() !== "") return;
    const timer = setInterval(nextSlide, AUTOPLAY_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [prefersReducedMotion, isPaused, nextSlide, searchQuery]);

  const filteredPosts = useMemo(
    () => filterBlogPosts(BLOG_POSTS, selectedCategory, searchQuery),
    [selectedCategory, searchQuery],
  );

  const handleSelectCategory = (
    catId: BlogPostCategory | "all",
    e?: React.MouseEvent<HTMLButtonElement>,
  ) => {
    setSelectedCategory(catId);
    if (e?.currentTarget) {
      e.currentTarget.scrollIntoView({
        behavior: "smooth",
        inline: "center",
        block: "nearest",
      });
    }
    if (articlesSectionRef.current) {
      const mainEl = document.querySelector("main");
      if (mainEl && mainEl.scrollHeight > mainEl.clientHeight) {
        const mainRect = mainEl.getBoundingClientRect();
        const targetRect = articlesSectionRef.current.getBoundingClientRect();
        const top = mainEl.scrollTop + (targetRect.top - mainRect.top) - 16;
        mainEl.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      }
    }
  };

  const handleCopyLink = (slug: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const url = `${globalThis.location.origin}/blog/${slug}`;
    navigator.clipboard.writeText(url);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  };

  const activeBannerPost = bannerPosts[currentSlide] || bannerPosts[0];
  const bannerTheme = getBlogTheme(activeBannerPost.themeColor);

  return (
    <div className="relative min-h-full max-w-7xl mx-auto w-full space-y-6 pb-16">
      {/* Compact AMOLED Precision Editorial Masthead */}
      <header className="relative overflow-hidden rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent pointer-events-none" />
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-micro font-mono font-semibold uppercase tracking-wider text-primary">
              <BookOpenIcon className="size-3.5" />
              <span>Research & Editorial Space</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Khảo Cứu & Chuyên Đề
            </h1>
            <p className="text-body sm:text-sm text-muted-foreground max-w-2xl leading-relaxed font-serif">
              Các bài nghiên cứu chuyên sâu về cấu trúc thị trường tài chính, tâm lý giao dịch,
              công nghệ AI và phân tích thể chế - xã hội.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Badge variant="outline" size="md" className="font-mono tabular-nums">
              {BLOG_POSTS.length} bài viết
            </Badge>
          </div>
        </div>
      </header>

      {/* Featured Spotlight */}
      <section
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        className="space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-micro font-mono font-semibold uppercase tracking-wider text-muted-foreground">
            <SparklesIcon className="size-3.5 text-primary" />
            <span>Tiêu điểm nổi bật</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-caption font-mono tabular-nums text-muted-foreground">
              <strong className="text-foreground">{currentSlide + 1}</strong> / {bannerPosts.length}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon-xs"
                onClick={prevSlide}
                aria-label="Bài viết trước"
              >
                <ChevronLeftIcon className="size-3.5" />
              </Button>
              <Button
                variant="outline"
                size="icon-xs"
                onClick={nextSlide}
                aria-label="Bài viết tiếp theo"
              >
                <ChevronRightIcon className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>

        <Card className="overflow-hidden border-border">
          <div
            className={cn(
              "h-px w-full bg-gradient-to-r from-transparent to-transparent",
              bannerTheme.gradientLine,
            )}
          />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeBannerPost.slug}
              initial={prefersReducedMotion ? false : { opacity: 0, x: slideDirection * 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, x: slideDirection * -24 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 items-stretch"
            >
              <div className="lg:col-span-7 relative h-52 sm:h-64 lg:h-[300px] overflow-hidden bg-muted/30 border-b lg:border-b-0 lg:border-r border-border-subtle group">
                {activeBannerPost.coverImage && (
                  <img
                    src={activeBannerPost.coverImage}
                    alt={activeBannerPost.title}
                    decoding="async"
                    className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-black/50" />
                <div className="absolute top-3 left-3">
                  <Badge
                    variant="outline"
                    size="sm"
                    className={cn(
                      "font-mono bg-black/75 backdrop-blur-sm",
                      bannerTheme.badgeBorder,
                      bannerTheme.text,
                    )}
                  >
                    {activeBannerPost.categoryName}
                  </Badge>
                </div>
              </div>

              <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-micro font-mono tabular-nums text-muted-foreground">
                    <ClockIcon className="size-3 text-primary" />
                    <span>{activeBannerPost.readTime}</span>
                    <span>·</span>
                    <span>{activeBannerPost.date}</span>
                  </div>
                  <Link
                    to="/blog/$slug"
                    params={{ slug: activeBannerPost.slug }}
                    className="block group"
                  >
                    <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground group-hover:text-primary transition-colors line-clamp-2">
                      {activeBannerPost.title}
                    </h2>
                  </Link>
                  <p className="text-caption sm:text-body text-muted-foreground line-clamp-3 leading-relaxed">
                    {activeBannerPost.excerpt}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 pt-3 border-t border-border-subtle">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="size-7 rounded-full bg-muted border border-border-subtle flex items-center justify-center text-sm shrink-0">
                      {activeBannerPost.author.avatar}
                    </span>
                    <span className="text-caption font-medium text-foreground truncate">
                      {activeBannerPost.author.name}
                    </span>
                  </div>
                  <Button
                    size="sm"
                    render={<Link to="/blog/$slug" params={{ slug: activeBannerPost.slug }} />}
                  >
                    <span>Đọc bài</span>
                    <ArrowRightIcon className="size-3.5" />
                  </Button>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </Card>
      </section>

      {/* Sticky Category Filter & Search Toolbar */}
      <div
        ref={articlesSectionRef}
        className="sticky top-0 z-20 -mx-1 px-1 py-2.5 bg-background/95 backdrop-blur-sm border-y border-border-subtle flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5"
      >
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 scrollbar-none">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const active = selectedCategory === cat.id;
            const count = categoryCounts[cat.id] ?? 0;
            if (cat.id !== "all" && count === 0) return null;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={(e) => handleSelectCategory(cat.id, e)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 h-8 px-3 rounded-lg text-caption font-medium border transition-colors cursor-pointer",
                  active
                    ? "border-primary/40 bg-primary/12 text-primary"
                    : "border-border-subtle bg-card text-muted-foreground hover:text-foreground hover:border-border",
                )}
              >
                <Icon className="size-3.5" />
                <span>{cat.label}</span>
                <span className="font-mono text-micro tabular-nums opacity-75">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="w-full lg:w-72 shrink-0">
          <Input.Group size="sm">
            <Input.Addon>
              <SearchIcon className="size-3.5" />
            </Input.Addon>
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tiêu đề, thẻ, tác giả..."
              aria-label="Tìm kiếm bài viết"
            />
            {searchQuery && (
              <Input.Addon align="end">
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Xóa tìm kiếm"
                  className="text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <XIcon className="size-3.5" />
                </button>
              </Input.Addon>
            )}
          </Input.Group>
        </div>
      </div>

      {/* Article Grid */}
      {filteredPosts.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredPosts.map((post) => {
            const theme = getBlogTheme(post.themeColor);
            const isCopied = copiedSlug === post.slug;
            return (
              <Card
                key={post.slug}
                as="article"
                className="overflow-hidden border-border hover:border-border-strong transition-colors flex flex-col"
              >
                <Link
                  to="/blog/$slug"
                  params={{ slug: post.slug }}
                  className="group flex flex-col flex-1"
                >
                  {post.coverImage && (
                    <div className="relative h-44 w-full overflow-hidden bg-muted/30 border-b border-border-subtle">
                      <img
                        src={post.coverImage}
                        alt={post.title}
                        loading="lazy"
                        decoding="async"
                        className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                      <div className="absolute top-2.5 left-2.5">
                        <Badge
                          variant="outline"
                          size="sm"
                          className={cn(
                            "font-mono bg-black/75 backdrop-blur-sm",
                            theme.badgeBorder,
                            theme.text,
                          )}
                        >
                          {post.categoryName}
                        </Badge>
                      </div>
                    </div>
                  )}

                  <Card.Content className="pt-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-micro font-mono tabular-nums text-muted-foreground">
                        <ClockIcon className="size-3" />
                        <span>{post.readTime}</span>
                        <span>·</span>
                        <span>{post.date}</span>
                      </div>
                      <h3 className="text-base font-semibold tracking-tight text-foreground group-hover:text-primary transition-colors line-clamp-2 leading-snug">
                        {post.title}
                      </h3>
                      <p className="text-caption text-muted-foreground line-clamp-3 leading-relaxed">
                        {post.excerpt}
                      </p>
                    </div>
                  </Card.Content>
                </Link>

                <Card.Footer variant="panel" className="justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="size-6 rounded-full bg-background border border-border-subtle flex items-center justify-center text-xs shrink-0">
                      {post.author.avatar}
                    </span>
                    <span className="text-micro font-medium text-muted-foreground truncate">
                      {post.author.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={(e) => handleCopyLink(post.slug, e)}
                      aria-label={`Sao chép liên kết ${post.title}`}
                      title="Sao chép liên kết"
                    >
                      {isCopied ? (
                        <CheckIcon className="size-3.5 text-bull" />
                      ) : (
                        <Share2Icon className="size-3.5 text-muted-foreground" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      render={<Link to="/blog/$slug" params={{ slug: post.slug }} />}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <span>Đọc</span>
                      <ArrowRightIcon className="size-3" />
                    </Button>
                  </div>
                </Card.Footer>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="py-16 text-center">
          <Card.Content className="space-y-3">
            <p className="text-sm font-medium text-foreground">
              Không tìm thấy bài viết phù hợp với bộ lọc hiện tại.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedCategory("all");
                setSearchQuery("");
              }}
            >
              Đặt lại bộ lọc
            </Button>
          </Card.Content>
        </Card>
      )}
    </div>
  );
}

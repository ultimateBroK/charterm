"use client";

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import {
  BookOpenIcon,
  SparklesIcon,
  SearchIcon,
  ClockIcon,
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Share2Icon,
  CheckIcon,
  Gamepad2Icon,
  BrainIcon,
  LayersIcon,
  ScaleIcon,
  CpuIcon,
  XIcon,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { BLOG_POSTS, type BlogPostCategory, type BlogPost } from "@/lib/blog/posts-data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const CATEGORIES: { id: BlogPostCategory | "all"; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "all", label: "Tất cả", icon: SparklesIcon },
  { id: "tech-ai-philosophy", label: "Công nghệ & AI", icon: CpuIcon },
  { id: "social-political-analysis", label: "Xã hội & Tư pháp", icon: ScaleIcon },
  { id: "game-philosophy", label: "Triết học & Game", icon: Gamepad2Icon },
  { id: "trading-psychology", label: "Tâm lý Giao dịch", icon: BrainIcon },
  { id: "market-structure", label: "Cấu trúc Thị trường", icon: LayersIcon },
];

const CATEGORY_COLORS: Record<BlogPostCategory, { badge: string; text: string; gradient: string }> = {
  "tech-ai-philosophy": {
    badge: "bg-indigo-100/90 text-indigo-950 border-indigo-300 dark:bg-indigo-500/20 dark:text-indigo-200 dark:border-indigo-500/40",
    text: "text-indigo-600 dark:text-indigo-400",
    gradient: "from-indigo-600/20 via-indigo-500/5 to-transparent",
  },
  "social-political-analysis": {
    badge: "bg-blue-100/90 text-blue-900 border-blue-300 dark:bg-blue-500/20 dark:text-blue-200 dark:border-blue-500/40",
    text: "text-blue-600 dark:text-blue-400",
    gradient: "from-blue-600/20 via-blue-500/5 to-transparent",
  },
  "game-philosophy": {
    badge: "bg-rose-100/90 text-rose-900 border-rose-300 dark:bg-rose-500/20 dark:text-rose-200 dark:border-rose-500/40",
    text: "text-rose-600 dark:text-rose-400",
    gradient: "from-rose-600/20 via-rose-500/5 to-transparent",
  },
  "trading-psychology": {
    badge: "bg-emerald-100/90 text-emerald-900 border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-500/40",
    text: "text-emerald-600 dark:text-emerald-400",
    gradient: "from-emerald-600/20 via-emerald-500/5 to-transparent",
  },
  "market-structure": {
    badge: "bg-amber-100/90 text-amber-950 border-amber-300 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-500/40",
    text: "text-amber-600 dark:text-amber-400",
    gradient: "from-amber-600/20 via-amber-500/5 to-transparent",
  },
};

const AUTOPLAY_INTERVAL = 5000; // 5 seconds per slide

const hubContainerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.09,
      delayChildren: 0.04,
    },
  },
};

const hubItemVariants = {
  hidden: { opacity: 0, y: 18 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.45,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  },
};

const gridContainerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.07,
      delayChildren: 0.05,
    },
  },
};

const cardItemVariants = {
  hidden: { opacity: 0, y: 22, scale: 0.98 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.42,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  },
};

export function BlogHubPage() {
  const [selectedCategory, setSelectedCategory] = useState<BlogPostCategory | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  // Carousel State
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);

  // Refs for scrolling tags and articles
  const tagsContainerRef = useRef<HTMLDivElement>(null);
  const articlesSectionRef = useRef<HTMLDivElement>(null);

  const bannerPosts = useMemo(() => BLOG_POSTS, []);

  // Auto-advance banner slides
  const nextSlide = useCallback(() => {
    setSlideDirection(1);
    setCurrentSlide((prev) => (prev + 1) % bannerPosts.length);
  }, [bannerPosts.length]);

  const prevSlide = useCallback(() => {
    setSlideDirection(-1);
    setCurrentSlide((prev) => (prev - 1 + bannerPosts.length) % bannerPosts.length);
  }, [bannerPosts.length]);

  useEffect(() => {
    if (isPaused || searchQuery.trim() !== "") return;
    const timer = setInterval(nextSlide, AUTOPLAY_INTERVAL);
    return () => clearInterval(timer);
  }, [isPaused, nextSlide, searchQuery]);

  const filteredPosts = useMemo(() => {
    return BLOG_POSTS.filter((post) => {
      const matchesCategory = selectedCategory === "all" || post.category === selectedCategory;
      const matchesSearch =
        !searchQuery.trim() ||
        post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.subtitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.excerpt.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.tags.some((tag) => tag.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

  // Handle Category click with automatic smooth horizontal and vertical scrolling
  const handleSelectCategory = (catId: BlogPostCategory | "all", e?: React.MouseEvent<HTMLButtonElement>) => {
    setSelectedCategory(catId);

    // Scroll active tag pill horizontally into center view
    if (e?.currentTarget) {
      e.currentTarget.scrollIntoView({
        behavior: "smooth",
        inline: "center",
        block: "nearest",
      });
    }

    // Smoothly scroll down to articles section
    if (articlesSectionRef.current) {
      const topOffset = articlesSectionRef.current.getBoundingClientRect().top + window.pageYOffset - 80;
      window.scrollTo({
        top: topOffset,
        behavior: "smooth",
      });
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
  const bannerColors = CATEGORY_COLORS[activeBannerPost.category];

  return (
    <motion.div
      variants={hubContainerVariants}
      initial="hidden"
      animate="show"
      className="relative min-h-full space-y-8 sm:space-y-10 pb-16 max-w-7xl mx-auto"
    >
      {/* Editorial Header Section */}
      <motion.header
        variants={hubItemVariants}
        className="relative overflow-hidden space-y-3 sm:space-y-4 p-5 sm:p-7 rounded-2xl sm:rounded-3xl border border-border/70 dark:border-white/12 bg-card/80 dark:bg-gradient-to-br dark:from-black dark:via-zinc-950/90 dark:to-black backdrop-blur-xl shadow-sm dark:shadow-[0_14px_44px_rgba(0,0,0,0.95)]"
      >
        {/* Top subtle ambient rim */}
        <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-primary/70 to-transparent pointer-events-none" />

        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <BookOpenIcon className="size-4 text-primary" />
          <span>Research & Editorial Space</span>
        </div>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-foreground">
              Góc Nhìn & Chuyên Khảo
            </h1>
            <p className="mt-2 text-sm sm:text-base text-muted-foreground max-w-2xl leading-relaxed">
              Các bài viết nghiên cứu chuyên sâu về thể chế - xã hội, triết học nghệ thuật, tâm lý học hành vi và cấu trúc thị trường tài chính.
            </p>
          </div>

          {/* Quick total count */}
          <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-muted-foreground self-start md:self-end">
            <span className="font-bold text-foreground">{BLOG_POSTS.length}</span> bài viết xuất bản
          </div>
        </div>
      </motion.header>

      {/* ============================================================ */}
      {/* AUTO-PLAYING HERO BANNER CAROUSEL (Liquid Glass)             */}
      {/* ============================================================ */}
      <motion.section
        variants={hubItemVariants}
        className="relative"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div className="flex items-center justify-between gap-2 pb-2.5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <SparklesIcon className="size-3.5 text-amber-500 animate-pulse" />
            <span>Tiêu điểm nổi bật</span>
          </div>

          {/* Carousel Controls & Slide indicator */}
          <div className="flex items-center gap-2">
            <div className="text-xs font-mono text-muted-foreground">
              <span className="font-bold text-foreground">{currentSlide + 1}</span> / {bannerPosts.length}
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={prevSlide}
                className="liquid-glass-subtle size-7 rounded-full text-muted-foreground hover:text-foreground flex items-center justify-center transition-all cursor-pointer shadow-xs"
                title="Bài viết trước"
                aria-label="Bài viết trước"
              >
                <ChevronLeftIcon className="size-4" />
              </button>

              <button
                onClick={nextSlide}
                className="liquid-glass-subtle size-7 rounded-full text-muted-foreground hover:text-foreground flex items-center justify-center transition-all cursor-pointer shadow-xs"
                title="Bài viết tiếp theo"
                aria-label="Bài viết tiếp theo"
              >
                <ChevronRightIcon className="size-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Carousel Slide Card Container with Liquid Glass */}
        <div className="liquid-glass relative overflow-hidden rounded-3xl min-h-[360px] sm:min-h-[340px] flex flex-col justify-between dark:border-white/12 dark:shadow-[0_18px_50px_rgba(0,0,0,0.98)]">
          {/* Specular Liquid Glass Top Highlight */}
          <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-white/80 dark:via-white/40 to-transparent pointer-events-none z-20" />

          {/* Animated Slide Content */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeBannerPost.slug}
              initial={{ opacity: 0, x: slideDirection * 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: slideDirection * -40 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="w-full"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 items-stretch">
                {/* Banner Image (Left) */}
                <div className="lg:col-span-7 relative h-56 sm:h-72 lg:h-[340px] overflow-hidden bg-muted group border-b lg:border-b-0 lg:border-r border-border/50 dark:border-white/10">
                  {activeBannerPost.coverImage && (
                    <img
                      src={activeBannerPost.coverImage}
                      alt={activeBannerPost.title}
                      className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent lg:bg-gradient-to-r lg:from-transparent lg:via-black/25 lg:to-black" />

                  {/* Badge floating on image */}
                  <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
                    <Badge
                      variant="secondary"
                      className={cn("liquid-glass-subtle text-xs font-bold rounded-full px-3 py-0.5 shadow-sm backdrop-blur-md", bannerColors.badge)}
                    >
                      {activeBannerPost.categoryName}
                    </Badge>
                  </div>
                </div>

                {/* Banner Text Content (Right) */}
                <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between space-y-4 relative">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <ClockIcon className="size-3 text-primary" />
                        {activeBannerPost.readTime}
                      </span>
                      <span>•</span>
                      <span>{activeBannerPost.date}</span>
                    </div>

                    <Link href={`/blog/${activeBannerPost.slug}`} className="block group">
                      <h2 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight leading-snug group-hover:text-primary transition-colors line-clamp-2">
                        {activeBannerPost.title}
                      </h2>
                    </Link>

                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed line-clamp-3">
                      {activeBannerPost.excerpt}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-border/60 dark:border-white/10 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="text-xl">{activeBannerPost.author.avatar}</span>
                      <div>
                        <div className="text-xs font-bold text-foreground leading-tight">{activeBannerPost.author.name}</div>
                        <div className="text-[10px] text-muted-foreground font-mono">{activeBannerPost.author.role}</div>
                      </div>
                    </div>

                    <Link href={`/blog/${activeBannerPost.slug}`}>
                      <Button size="sm" className="rounded-full px-4 text-xs font-bold gap-1.5 shadow-xs cursor-pointer">
                        <span>Đọc chuyên khảo</span>
                        <ArrowRightIcon className="size-3.5" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Carousel Progress & Dots Bar */}
          <div className="px-6 py-3 bg-muted/30 dark:bg-black/80 border-t border-border/40 dark:border-white/10 flex items-center justify-between gap-4">
            {/* Dots navigation */}
            <div className="flex items-center gap-1.5">
              {bannerPosts.map((post, idx) => (
                <button
                  key={post.slug}
                  onClick={() => {
                    setSlideDirection(idx > currentSlide ? 1 : -1);
                    setCurrentSlide(idx);
                  }}
                  className={cn(
                    "h-2 rounded-full transition-all duration-300 cursor-pointer",
                    idx === currentSlide
                      ? "w-8 bg-primary shadow-xs"
                      : "w-2 bg-muted-foreground/30 hover:bg-muted-foreground/60"
                  )}
                  title={post.title}
                  aria-label={`Slide ${idx + 1}`}
                />
              ))}
            </div>

            {/* Subtle active post title snippet */}
            <span className="text-[11px] font-mono text-muted-foreground truncate hidden sm:inline-block max-w-[280px]">
              {activeBannerPost.title}
            </span>
          </div>
        </div>
      </motion.section>

      {/* ============================================================ */}
      {/* CATEGORY TAGS BAR (Liquid Glass Bar)                         */}
      {/* ============================================================ */}
      <motion.div
        variants={hubItemVariants}
        className="liquid-glass rounded-2xl p-2 sm:p-2.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sticky top-2 z-20 shadow-md dark:shadow-[0_12px_36px_rgba(0,0,0,0.95)] dark:border-white/12"
      >
        {/* Specular highlight */}
        <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/80 dark:via-white/30 to-transparent pointer-events-none" />

        {/* Category Horizontal Scroll Pills */}
        <div
          ref={tagsContainerRef}
          className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scroll-smooth custom-scrollbar"
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                id={`cat-pill-${cat.id}`}
                onClick={(e) => handleSelectCategory(cat.id, e)}
                className={cn(
                  "flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap cursor-pointer shrink-0",
                  active
                    ? "bg-foreground text-background shadow-[0_0_16px_rgba(255,255,255,0.25)] font-bold scale-[1.02]"
                    : "liquid-glass-subtle text-muted-foreground hover:text-foreground hover:bg-muted/80"
                )}
              >
                <Icon className="size-3.5 shrink-0" />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search Input Bar */}
        <div className="relative w-full sm:w-72 shrink-0">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Tìm kiếm bài viết..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-full border border-border/80 dark:border-white/15 bg-background/80 dark:bg-black/90 pl-8.5 pr-8 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-foreground/50 dark:focus:border-white/40 transition-colors shadow-2xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <XIcon className="size-3" />
            </button>
          )}
        </div>
      </motion.div>

      {/* ============================================================ */}
      {/* ALL ARTICLES GRID (Liquid Glass Cards)                       */}
      {/* ============================================================ */}
      <motion.section variants={hubItemVariants} ref={articlesSectionRef} className="space-y-4 scroll-mt-24">
        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <span>Danh sách bài viết ({filteredPosts.length})</span>
          {selectedCategory !== "all" && (
            <button
              onClick={() => setSelectedCategory("all")}
              className="text-primary hover:underline cursor-pointer lowercase first-letter:uppercase font-normal font-mono"
            >
              xem tất cả
            </button>
          )}
        </div>

        <motion.div
          variants={gridContainerVariants}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {filteredPosts.map((post) => {
            const colors = CATEGORY_COLORS[post.category];
            return (
              <motion.article
                key={post.slug}
                variants={cardItemVariants}
                whileHover={{ y: -6, transition: { duration: 0.2 } }}
                className="liquid-glass group flex flex-col justify-between rounded-2xl sm:rounded-3xl overflow-hidden transition-all duration-300 hover:border-border dark:hover:border-white/30 dark:hover:shadow-[0_16px_48px_rgba(0,0,0,0.98),0_0_24px_rgba(255,255,255,0.06)]"
              >
                {/* Specular Liquid Glass Top Rim Light */}
                <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/80 dark:via-white/35 to-transparent pointer-events-none z-10" />

                <div>
                  {/* Article Thumbnail */}
                  <Link href={`/blog/${post.slug}`} className="block relative h-48 sm:h-52 overflow-hidden bg-muted border-b border-border/50 dark:border-white/10">
                    {post.coverImage ? (
                      <img
                        src={post.coverImage}
                        alt={post.title}
                        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-muted/80 text-3xl">
                        {post.author.avatar}
                      </div>
                    )}
                    <div className="absolute top-3 left-3 z-10">
                      <Badge
                        variant="secondary"
                        className={cn("liquid-glass-subtle text-[11px] font-bold rounded-full px-2.5 py-0.5 backdrop-blur-md shadow-xs", colors.badge)}
                      >
                        {post.categoryName}
                      </Badge>
                    </div>
                  </Link>

                  {/* Article Details */}
                  <div className="p-5 sm:p-6 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <ClockIcon className="size-3" />
                        {post.readTime}
                      </span>
                      <span>•</span>
                      <span>{post.date}</span>
                    </div>

                    <Link href={`/blog/${post.slug}`} className="block">
                      <h3 className="text-base sm:text-lg font-bold text-foreground leading-snug line-clamp-2 group-hover:text-primary transition-colors">
                        {post.title}
                      </h3>
                    </Link>

                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed line-clamp-2">
                      {post.excerpt}
                    </p>
                  </div>
                </div>

                {/* Card Footer */}
                <div className="p-5 sm:p-6 pt-0 border-t border-border/40 dark:border-white/10 mt-auto flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-base">{post.author.avatar}</span>
                    <span className="text-xs font-semibold text-foreground/80 truncate max-w-[140px]">
                      {post.author.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 rounded-full text-muted-foreground hover:text-foreground cursor-pointer"
                      onClick={(e) => handleCopyLink(post.slug, e)}
                      title="Sao chép liên kết"
                    >
                      {copiedSlug === post.slug ? (
                        <CheckIcon className="size-3.5 text-emerald-500" />
                      ) : (
                        <Share2Icon className="size-3.5" />
                      )}
                    </Button>

                    <Link href={`/blog/${post.slug}`}>
                      <Button variant="ghost" size="sm" className="h-7 px-2.5 rounded-full text-xs font-bold text-foreground group-hover:text-primary cursor-pointer">
                        Đọc bài <ArrowRightIcon className="size-3 ml-1 group-hover:translate-x-0.5 transition-transform" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </motion.div>

        {filteredPosts.length === 0 && (
          <div className="liquid-glass text-center py-16 space-y-3 rounded-2xl p-8">
            <p className="text-sm text-muted-foreground">Không tìm thấy bài viết phù hợp với từ khóa.</p>
            <Button
              variant="outline"
              size="sm"
              className="rounded-full text-xs"
              onClick={() => {
                setSelectedCategory("all");
                setSearchQuery("");
              }}
            >
              Xóa bộ lọc
            </Button>
          </div>
        )}
      </motion.section>
    </motion.div>
  );
}

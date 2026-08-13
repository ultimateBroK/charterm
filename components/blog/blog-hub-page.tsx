"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  BookOpenIcon,
  SparklesIcon,
  SearchIcon,
  ClockIcon,
  ArrowRightIcon,
  NewspaperIcon,
  CompassIcon,
  FlameIcon,
  Share2Icon,
  CheckIcon,
  Gamepad2Icon,
  BrainIcon,
  LayersIcon,
  TrendingUpIcon,
  QuoteIcon,
  XIcon,
  ZapIcon,
  ShieldCheckIcon,
  EyeIcon,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { BLOG_POSTS, type BlogPostCategory, type BlogPost } from "@/lib/blog/posts-data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const CATEGORIES: { id: BlogPostCategory | "all"; label: string; icon: typeof SparklesIcon; color: string }[] = [
  { id: "all", label: "Tất cả bài viết", icon: SparklesIcon, color: "primary" },
  { id: "game-philosophy", label: "Triết học & Game", icon: Gamepad2Icon, color: "red" },
  { id: "trading-psychology", label: "Tâm lý Giao dịch", icon: BrainIcon, color: "emerald" },
  { id: "market-structure", label: "Cấu trúc Thị trường", icon: LayersIcon, color: "amber" },
];

/* Custom Dynamic Visual Graphic Header for each article card */
function ArticleCardGraphic({ category, slug }: { category: BlogPostCategory; slug: string }) {
  if (slug === "mirrors-edge") {
    return (
      <div className="relative h-32 w-full overflow-hidden rounded-2xl bg-gradient-to-br from-red-950/40 via-red-900/20 to-card border border-red-500/20 p-3 flex flex-col justify-between group-hover:border-red-500/40 transition-colors">
        {/* Ambient Neon Red Glow */}
        <div className="absolute -top-6 -right-6 size-24 rounded-full bg-red-500/20 blur-xl pointer-events-none" />
        
        {/* Runner Wireframe City Graphic */}
        <svg viewBox="0 0 200 60" className="absolute inset-0 size-full opacity-30 pointer-events-none" aria-hidden>
          <line x1="0" y1="50" x2="200" y2="50" stroke="currentColor" strokeWidth="1" className="text-red-500" />
          <line x1="20" y1="50" x2="40" y2="20" stroke="currentColor" strokeWidth="1.5" className="text-red-500" />
          <line x1="40" y1="20" x2="90" y2="20" stroke="currentColor" strokeWidth="1.5" className="text-red-500" />
          <line x1="90" y1="20" x2="110" y2="35" stroke="currentColor" strokeWidth="1.5" className="text-red-500" />
          <line x1="110" y1="35" x2="160" y2="35" stroke="currentColor" strokeWidth="1.5" className="text-red-500" />
          <line x1="160" y1="35" x2="180" y2="10" stroke="currentColor" strokeWidth="1.5" className="text-red-500" />
          <line x1="180" y1="10" x2="200" y2="10" stroke="currentColor" strokeWidth="1.5" className="text-red-500" />
          <polyline points="30,50 60,25 95,38 135,15 175,28" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" className="text-red-500" />
        </svg>

        <div className="relative z-10 flex items-center justify-between">
          <Badge className="bg-red-500/20 text-red-500 border-red-500/30 text-[10px] font-bold rounded-full px-2.5 py-0.5">
            <EyeIcon className="size-3 mr-1" />
            Dystopia & Parkour
          </Badge>
          <span className="text-[10px] font-mono font-bold text-red-400">ME 2008 · 2016</span>
        </div>

        <div className="relative z-10 flex items-center justify-between text-[11px] text-muted-foreground font-mono">
          <span className="text-red-400 font-bold">Runner Vision</span>
          <span className="text-xs">🔴 DICE Studio</span>
        </div>
      </div>
    );
  }

  if (slug === "zen-psychology") {
    return (
      <div className="relative h-32 w-full overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-950/40 via-emerald-900/20 to-card border border-emerald-500/20 p-3 flex flex-col justify-between group-hover:border-emerald-500/40 transition-colors">
        {/* Ambient Teal Zen Glow */}
        <div className="absolute -top-6 -right-6 size-24 rounded-full bg-emerald-500/20 blur-xl pointer-events-none" />

        {/* Harmonic Zen Ripple Graphic */}
        <svg viewBox="0 0 200 60" className="absolute inset-0 size-full opacity-35 pointer-events-none" aria-hidden>
          <circle cx="100" cy="30" r="15" fill="none" stroke="currentColor" strokeWidth="1" className="text-emerald-500" />
          <circle cx="100" cy="30" r="28" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" className="text-emerald-500" />
          <circle cx="100" cy="30" r="42" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2 4" className="text-emerald-500" />
          <path d="M 20 40 Q 60 10 100 30 T 180 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-emerald-400" />
        </svg>

        <div className="relative z-10 flex items-center justify-between">
          <Badge className="bg-emerald-500/20 text-emerald-500 border-emerald-500/30 text-[10px] font-bold rounded-full px-2.5 py-0.5">
            <BrainIcon className="size-3 mr-1" />
            Stoicism & Mindset
          </Badge>
          <span className="text-[10px] font-mono font-bold text-emerald-400">Kiểm soát FOMO</span>
        </div>

        <div className="relative z-10 flex items-center justify-between text-[11px] text-muted-foreground font-mono">
          <span className="text-emerald-400 font-bold">4 Trụ cột Zen</span>
          <span className="text-xs">🧘 Tâm bất biến</span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-32 w-full overflow-hidden rounded-2xl bg-gradient-to-br from-amber-950/40 via-amber-900/20 to-card border border-amber-500/20 p-3 flex flex-col justify-between group-hover:border-amber-500/40 transition-colors">
      {/* Ambient Gold Grid Glow */}
      <div className="absolute -top-6 -right-6 size-24 rounded-full bg-amber-500/20 blur-xl pointer-events-none" />

      {/* SMC Order Block Grid Graphic */}
      <svg viewBox="0 0 200 60" className="absolute inset-0 size-full opacity-35 pointer-events-none" aria-hidden>
        <rect x="25" y="15" width="30" height="25" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-amber-500" />
        <rect x="85" y="25" width="35" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-amber-500" />
        <rect x="145" y="10" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-amber-500" />
        <path d="M 10 45 L 40 20 L 70 35 L 100 15 L 130 30 L 160 8 L 190 25" fill="none" stroke="currentColor" strokeWidth="2" className="text-amber-400" />
        <circle cx="160" cy="8" r="3" fill="currentColor" className="text-amber-400" />
      </svg>

      <div className="relative z-10 flex items-center justify-between">
        <Badge className="bg-amber-500/20 text-amber-500 border-amber-500/30 text-[10px] font-bold rounded-full px-2.5 py-0.5">
          <LayersIcon className="size-3 mr-1" />
          Smart Money Concepts
        </Badge>
        <span className="text-[10px] font-mono font-bold text-amber-400">IPDA Algorithm</span>
      </div>

      <div className="relative z-10 flex items-center justify-between text-[11px] text-muted-foreground font-mono">
        <span className="text-amber-400 font-bold">BOS · CHoCH · FVG</span>
        <span className="text-xs">⚡ Bẫy Thanh khoản</span>
      </div>
    </div>
  );
}

export function BlogHubPage() {
  const [selectedCategory, setSelectedCategory] = useState<BlogPostCategory | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const featuredPost = BLOG_POSTS.find((p) => p.featured) || BLOG_POSTS[0];

  const filteredPosts = useMemo(() => {
    return BLOG_POSTS.filter((post) => {
      const matchesCategory = selectedCategory === "all" || post.category === selectedCategory;
      const matchesSearch =
        post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.subtitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.tags.some((tag) => tag.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

  const handleCopyLink = (slug: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const url = `${globalThis.location.origin}/blog/${slug}`;
    navigator.clipboard.writeText(url);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  };

  return (
    <div className="relative min-h-full space-y-8 pb-16">
      {/* Dynamic Background Atmospheric Orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute top-[5%] left-[20%] size-[500px] rounded-full bg-red-600/10 blur-[140px]" />
        <div className="absolute top-[30%] right-[10%] size-[450px] rounded-full bg-emerald-600/10 blur-[130px]" />
        <div className="absolute bottom-[15%] left-[10%] size-[500px] rounded-full bg-amber-600/10 blur-[140px]" />
      </div>

      {/* Hero Editorial Header Banner */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden rounded-3xl sm:rounded-[2.25rem] border border-border/60 bg-gradient-to-br from-card/95 via-card/70 to-card/40 p-6 sm:p-8 md:p-10 shadow-2xl backdrop-blur-2xl"
      >
        {/* Specular gloss highlight bar */}
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent pointer-events-none" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
          {/* Left Column: Title & Mission */}
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-3.5 py-1 text-xs font-bold text-red-500 shadow-xs">
              <NewspaperIcon className="size-3.5 text-red-500 animate-pulse" />
              <span className="tracking-wide uppercase">Không Gian Nghiên Cứu & Tạp Chí Tương Tác</span>
            </div>

            <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-foreground text-pretty leading-tight">
              Visualized Insights & Deep Philosophical Discourses
            </h1>

            <p className="text-sm sm:text-base leading-relaxed text-muted-foreground text-pretty">
              Nơi chuyển hóa các chuyên khảo triết học, ẩn dụ nghệ thuật game, tâm lý giao dịch đỉnh cao và vi cấu trúc thị trường thành trải nghiệm trực quan sống động.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <div className="flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 text-xs font-bold text-red-500">
                <Gamepad2Icon className="size-3.5" />
                <span>3 Chuyên Khảo Lớn</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-500">
                <BrainIcon className="size-3.5" />
                <span>15+ Sơ Đồ Động</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-500">
                <LayersIcon className="size-3.5" />
                <span>100% Interactive</span>
              </div>
            </div>
          </div>

          {/* Right Column: Visual Interactive Pillars Widget */}
          <div className="lg:col-span-5 grid grid-cols-1 gap-2.5">
            <Link
              href="/blog/mirrors-edge"
              className="group p-3.5 rounded-2xl border border-red-500/25 bg-red-500/5 hover:bg-red-500/15 hover:border-red-500/40 transition-all flex items-center justify-between shadow-xs"
            >
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-red-500/20 text-red-500 text-base">
                  🔴
                </span>
                <div>
                  <div className="text-xs font-black text-foreground group-hover:text-red-500 transition-colors">
                    Mirror's Edge Dystopia
                  </div>
                  <div className="text-[10px] text-muted-foreground">Kể chuyện bằng parkour & tự do</div>
                </div>
              </div>
              <ArrowRightIcon className="size-4 text-muted-foreground group-hover:text-red-500 group-hover:translate-x-1 transition-all" />
            </Link>

            <Link
              href="/blog/zen-psychology"
              className="group p-3.5 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 hover:bg-emerald-500/15 hover:border-emerald-500/40 transition-all flex items-center justify-between shadow-xs"
            >
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-500 text-base">
                  🧘
                </span>
                <div>
                  <div className="text-xs font-black text-foreground group-hover:text-emerald-500 transition-colors">
                    Triết Lý Zen & Tâm Lý Trading
                  </div>
                  <div className="text-[10px] text-muted-foreground">Nghệ thuật giữ tâm bất biến</div>
                </div>
              </div>
              <ArrowRightIcon className="size-4 text-muted-foreground group-hover:text-emerald-500 group-hover:translate-x-1 transition-all" />
            </Link>

            <Link
              href="/blog/market-structure"
              className="group p-3.5 rounded-2xl border border-amber-500/25 bg-amber-500/5 hover:bg-amber-500/15 hover:border-amber-500/40 transition-all flex items-center justify-between shadow-xs"
            >
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-500 text-base">
                  ⚡
                </span>
                <div>
                  <div className="text-xs font-black text-foreground group-hover:text-amber-500 transition-colors">
                    Cấu Trúc Thị Trường & SMC
                  </div>
                  <div className="text-[10px] text-muted-foreground">Đọc vị bẫy thanh khoản IPDA</div>
                </div>
              </div>
              <ArrowRightIcon className="size-4 text-muted-foreground group-hover:text-amber-500 group-hover:translate-x-1 transition-all" />
            </Link>
          </div>
        </div>
      </motion.div>

      {/* Featured Editorial Post Showcase */}
      {featuredPost && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="group relative"
        >
          <div className="absolute -inset-0.5 rounded-3xl sm:rounded-[2.25rem] bg-gradient-to-r from-red-600/40 via-rose-500/30 to-red-500/40 opacity-75 blur-lg group-hover:opacity-100 transition duration-500" />
          
          <div className="relative overflow-hidden rounded-3xl sm:rounded-[2.25rem] border border-red-500/40 bg-card/95 p-6 sm:p-8 md:p-10 shadow-2xl backdrop-blur-2xl">
            {/* Background Decorative Accent */}
            <div className="absolute -right-20 -bottom-20 size-80 rounded-full bg-red-500/10 blur-3xl pointer-events-none" />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
              <div className="lg:col-span-8 space-y-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Badge variant="default" className="bg-red-500 text-white font-bold rounded-full px-3.5 py-1 text-xs shadow-md shadow-red-500/30">
                    <FlameIcon className="size-3 mr-1 animate-bounce" />
                    Chuyên Khảo Tiêu Điểm
                  </Badge>
                  <Badge variant="outline" className="border-red-500/30 text-red-400 bg-red-500/5 rounded-full px-3 text-xs font-semibold">
                    {featuredPost.categoryName}
                  </Badge>
                  <span className="text-xs font-mono text-muted-foreground flex items-center gap-1">
                    <ClockIcon className="size-3 text-red-500" />
                    {featuredPost.readTime}
                  </span>
                </div>

                <Link href={`/blog/${featuredPost.slug}`} className="block group-hover:text-red-500 transition-colors">
                  <h2 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-foreground leading-tight">
                    {featuredPost.title}
                  </h2>
                </Link>

                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed line-clamp-3">
                  {featuredPost.subtitle} — {featuredPost.excerpt}
                </p>

                {/* Core Stats Pills */}
                <div className="grid grid-cols-3 gap-2.5 pt-1 max-w-lg">
                  {featuredPost.stats?.map((st) => (
                    <div key={st.label} className="p-2.5 rounded-xl border border-red-500/20 bg-red-500/5 text-center">
                      <div className="text-[10px] text-muted-foreground font-mono">{st.label}</div>
                      <div className="text-xs font-bold text-red-500 truncate">{st.value}</div>
                    </div>
                  ))}
                </div>

                {/* Tags list */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {featuredPost.tags.map((tag) => (
                    <span key={tag} className="text-[11px] font-mono text-red-400/90 bg-red-500/10 border border-red-500/20 px-2.5 py-0.5 rounded-full">
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Right Hero Action Card */}
              <div className="lg:col-span-4 flex flex-col items-stretch lg:items-center justify-center p-6 rounded-2xl border border-red-500/30 bg-gradient-to-b from-red-500/10 via-red-500/5 to-transparent text-center space-y-4">
                <div className="size-16 rounded-full bg-red-500/20 border border-red-500/40 flex items-center justify-center text-3xl shadow-lg shadow-red-500/20">
                  🔴
                </div>

                <div>
                  <div className="text-sm font-extrabold text-foreground">Faith Connors & Research Desk</div>
                  <div className="text-[11px] text-muted-foreground">Khởi đầu huyền thoại Parkour</div>
                </div>

                <Link href={`/blog/${featuredPost.slug}`} className="w-full">
                  <Button className="w-full gap-2 rounded-full font-bold shadow-xl shadow-red-500/30 bg-red-500 hover:bg-red-600 text-white border-none py-2.5">
                    <span>Đọc chuyên khảo ngay</span>
                    <ArrowRightIcon className="size-4" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Filter Tabs & Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 pt-2">
        {/* Category Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={cn(
                  "flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all whitespace-nowrap select-none cursor-pointer",
                  active
                    ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25 scale-[1.02]"
                    : "bg-card/80 hover:bg-muted text-muted-foreground hover:text-foreground border border-border/50"
                )}
              >
                <Icon className="size-3.5" />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search Input Bar */}
        <div className="relative w-full md:w-80 shrink-0">
          <SearchIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Tìm kiếm theo tiêu đề, thẻ, tác giả..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-full border border-border/60 bg-card/80 pl-9 pr-8 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all shadow-xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground hover:text-foreground"
            >
              <XIcon className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Articles Grid */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${selectedCategory}-${searchQuery}`}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {filteredPosts.map((post, idx) => (
            <motion.article
              key={post.slug}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
              className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-border/60 bg-card/80 p-5 sm:p-6 shadow-sm transition-all duration-300 hover:border-primary/50 hover:shadow-2xl hover:shadow-primary/10 hover:-translate-y-1.5"
            >
              <div className="space-y-4">
                {/* Visual Graphic Thumbnail */}
                <ArticleCardGraphic category={post.category} slug={post.slug} />

                {/* Article Header Info */}
                <div className="flex items-center justify-between gap-2">
                  <Badge
                    variant="secondary"
                    className={cn(
                      "text-[10px] font-bold rounded-full px-2.5",
                      post.category === "game-philosophy" && "bg-red-500/10 text-red-500 border-red-500/20",
                      post.category === "trading-psychology" && "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
                      post.category === "market-structure" && "bg-amber-500/10 text-amber-500 border-amber-500/20"
                    )}
                  >
                    {post.categoryName}
                  </Badge>
                  <span className="text-[11px] font-mono text-muted-foreground flex items-center gap-1">
                    <ClockIcon className="size-3" />
                    {post.readTime}
                  </span>
                </div>

                <Link href={`/blog/${post.slug}`} className="block">
                  <h3 className="text-base font-bold text-foreground group-hover:text-primary transition-colors line-clamp-2 leading-snug">
                    {post.title}
                  </h3>
                </Link>

                <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                  {post.excerpt}
                </p>

                {/* Tags */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {post.tags.slice(0, 3).map((tag) => (
                    <span key={tag} className="text-[10px] font-mono text-muted-foreground/80 bg-muted/50 px-2 py-0.5 rounded-full">
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Card Footer */}
              <div className="mt-6 pt-4 border-t border-border/40 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{post.author.avatar}</span>
                  <div className="flex flex-col">
                    <span className="text-[11px] font-bold text-foreground leading-tight">{post.author.name}</span>
                    <span className="text-[9.5px] text-muted-foreground font-mono">{post.date}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7 rounded-full text-muted-foreground hover:text-foreground"
                    onClick={(e) => handleCopyLink(post.slug, e)}
                    title="Sao chép đường dẫn bài viết"
                  >
                    {copiedSlug === post.slug ? (
                      <CheckIcon className="size-3.5 text-emerald-500" />
                    ) : (
                      <Share2Icon className="size-3.5" />
                    )}
                  </Button>
                  <Link href={`/blog/${post.slug}`}>
                    <Button variant="ghost" size="sm" className="h-7 px-3 rounded-full text-xs font-bold text-primary group-hover:translate-x-0.5 transition-transform">
                      Đọc bài
                      <ArrowRightIcon className="size-3 ml-1" />
                    </Button>
                  </Link>
                </div>
              </div>
            </motion.article>
          ))}
        </motion.div>
      </AnimatePresence>

      {filteredPosts.length === 0 && (
        <div className="text-center py-16 space-y-3 rounded-3xl border border-border/40 bg-card/40 p-8 backdrop-blur-md">
          <p className="text-sm text-muted-foreground">Không tìm thấy bài viết phù hợp với từ khóa của bạn.</p>
          <Button
            variant="outline"
            size="sm"
            className="rounded-full text-xs"
            onClick={() => { setSelectedCategory("all"); setSearchQuery(""); }}
          >
            Xóa bộ lọc
          </Button>
        </div>
      )}
    </div>
  );
}

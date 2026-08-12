"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BookOpenIcon,
  SparklesIcon,
  SearchIcon,
  ClockIcon,
  ArrowRightIcon,
  TagIcon,
  NewspaperIcon,
  CompassIcon,
  FlameIcon,
  Share2Icon,
  BookmarkIcon,
  CheckIcon,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { BLOG_POSTS, type BlogPostCategory } from "@/lib/blog/posts-data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const CATEGORIES: { id: BlogPostCategory | "all"; label: string }[] = [
  { id: "all", label: "Tất cả bài viết" },
  { id: "game-philosophy", label: "Triết học & Game" },
  { id: "trading-psychology", label: "Tâm lý Giao dịch" },
  { id: "market-structure", label: "Cấu trúc Thị trường" },
];

export function BlogHubPage() {
  const [selectedCategory, setSelectedCategory] = useState<BlogPostCategory | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const featuredPost = BLOG_POSTS.find((p) => p.featured) || BLOG_POSTS[0];

  const filteredPosts = BLOG_POSTS.filter((post) => {
    const matchesCategory = selectedCategory === "all" || post.category === selectedCategory;
    const matchesSearch =
      post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.subtitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.tags.some((tag) => tag.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const handleCopyLink = (slug: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const url = `${globalThis.location.origin}/blog/${slug}`;
    navigator.clipboard.writeText(url);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  };

  return (
    <div className="relative min-h-full space-y-8 pb-12">
      {/* Background Decorative Radial Lighting */}
      <div className="pointer-events-none absolute -top-12 left-1/2 -z-10 h-96 w-full -translate-x-1/2 max-w-7xl overflow-hidden blur-3xl opacity-30">
        <div className="aspect-[1155/678] w-[72.1875rem] bg-gradient-to-tr from-rose-500/40 via-amber-500/30 to-emerald-500/40" />
      </div>

      {/* Intro Header & Banner */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-card/90 via-card/50 to-primary/5 p-6 sm:p-8 md:p-10 shadow-2xl backdrop-blur-xl"
      >
        <div className="absolute top-0 right-0 -mt-10 -mr-10 size-64 rounded-full bg-primary/10 blur-3xl" />
        
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3.5 py-1 text-xs font-bold text-primary shadow-xs">
            <NewspaperIcon className="size-3.5 animate-pulse text-primary" />
            <span className="tracking-wide uppercase">Không gian Bài viết & Bàn luận (Blog Space)</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-foreground text-pretty">
            Visualized Insights & Deep Philosophical Discourses
          </h1>

          <p className="text-sm sm:text-base leading-relaxed text-muted-foreground text-pretty">
            Nơi chuyển hóa các bài nghiên cứu, ẩn dụ nghệ thuật, tâm lý giao dịch và cấu trúc thị trường thành một giao diện trực quan sinh động, dễ đọc và truyền cảm hứng.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <SparklesIcon className="size-4 text-amber-500" />
              <span>Cập nhật liên tục</span>
            </div>
            <div className="size-1 rounded-full bg-border" />
            <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <CompassIcon className="size-4 text-emerald-500" />
              <span>Giao diện Tạp chí Tương tác</span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Featured Article Section */}
      {featuredPost && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
          className="group relative"
        >
          <div className="absolute -inset-0.5 rounded-3xl bg-gradient-to-r from-red-500/30 via-rose-500/20 to-primary/30 opacity-75 blur-md group-hover:opacity-100 transition duration-500" />
          <div className="relative overflow-hidden rounded-3xl border border-red-500/30 bg-card/90 p-6 sm:p-8 shadow-xl backdrop-blur-xl">
            <div className="flex flex-col lg:flex-row gap-6 lg:items-center justify-between">
              <div className="space-y-3 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="default" className="bg-red-500/15 text-red-500 border-red-500/30 hover:bg-red-500/20 font-bold">
                    <FlameIcon className="size-3 mr-1 animate-bounce" />
                    Bài viết Tiêu điểm
                  </Badge>
                  <Badge variant="outline" className="border-border/60 text-muted-foreground">
                    {featuredPost.categoryName}
                  </Badge>
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <ClockIcon className="size-3" />
                    {featuredPost.readTime}
                  </span>
                </div>

                <Link href={`/blog/${featuredPost.slug}`} className="block group-hover:text-primary transition-colors">
                  <h2 className="text-xl sm:text-3xl font-bold tracking-tight text-foreground">
                    {featuredPost.title}
                  </h2>
                </Link>

                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed line-clamp-2">
                  {featuredPost.subtitle} — {featuredPost.excerpt}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {featuredPost.tags.map((tag) => (
                    <span key={tag} className="text-[11px] font-mono text-muted-foreground/80 bg-muted/50 px-2 py-0.5 rounded-md">
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="shrink-0 flex flex-col sm:flex-row lg:flex-col gap-3 justify-center items-stretch sm:items-center lg:items-end">
                <Link href={`/blog/${featuredPost.slug}`}>
                  <Button className="w-full sm:w-auto gap-2 rounded-xl font-bold shadow-md bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 text-white border-none">
                    <span>Đọc bài viết tiêu điểm</span>
                    <ArrowRightIcon className="size-4" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Filter Tabs & Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={cn(
                  "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap select-none",
                  active
                    ? "bg-primary text-primary-foreground shadow-md shadow-primary/25"
                    : "bg-card/70 hover:bg-muted text-muted-foreground hover:text-foreground border border-border/40"
                )}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="relative w-full md:w-72 shrink-0">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Tìm kiếm bài viết, thẻ..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-border/50 bg-card/70 pl-9 pr-4 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all"
          />
        </div>
      </div>

      {/* Articles Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <AnimatePresence mode="popLayout">
          {filteredPosts.map((post, idx) => (
            <motion.article
              key={post.slug}
              layout
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.4, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-border/50 bg-card/70 p-5 shadow-sm transition-all duration-300 hover:border-primary/40 hover:shadow-xl hover:shadow-primary/5 hover:-translate-y-1"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="secondary" className="text-[10px] font-semibold bg-primary/10 text-primary border-primary/20">
                    {post.categoryName}
                  </Badge>
                  <span className="text-[11px] font-mono text-muted-foreground flex items-center gap-1">
                    <ClockIcon className="size-3" />
                    {post.readTime}
                  </span>
                </div>

                <Link href={`/blog/${post.slug}`} className="block">
                  <h3 className="text-base font-bold text-foreground group-hover:text-primary transition-colors line-clamp-2">
                    {post.title}
                  </h3>
                </Link>

                <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                  {post.excerpt}
                </p>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {post.tags.slice(0, 3).map((tag) => (
                    <span key={tag} className="text-[10px] font-mono text-muted-foreground/70 bg-muted/40 px-2 py-0.5 rounded">
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-border/30 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-base">{post.author.avatar}</span>
                  <div className="flex flex-col">
                    <span className="text-[11px] font-bold text-foreground leading-tight">{post.author.name}</span>
                    <span className="text-[9.5px] text-muted-foreground">{post.date}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7 rounded-lg text-muted-foreground hover:text-foreground"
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
                    <Button variant="ghost" size="sm" className="h-7 px-2 text-xs font-bold text-primary group-hover:translate-x-0.5 transition-transform">
                      Đọc bài
                      <ArrowRightIcon className="size-3 ml-1" />
                    </Button>
                  </Link>
                </div>
              </div>
            </motion.article>
          ))}
        </AnimatePresence>
      </div>

      {filteredPosts.length === 0 && (
        <div className="text-center py-12 space-y-3">
          <p className="text-sm text-muted-foreground">Không tìm thấy bài viết phù hợp với từ khóa của bạn.</p>
          <Button variant="outline" size="sm" onClick={() => { setSelectedCategory("all"); setSearchQuery(""); }}>
            Xóa bộ lọc
          </Button>
        </div>
      )}
    </div>
  );
}

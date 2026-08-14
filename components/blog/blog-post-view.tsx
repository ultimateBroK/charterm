"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  ClockIcon,
  Share2Icon,
  CheckIcon,
  SparklesIcon,
  BookOpenIcon,
  BookmarkIcon,
} from "lucide-react";
import { motion, useScroll, useSpring } from "motion/react";
import { BLOG_POSTS, type BlogPost } from "@/lib/blog/posts-data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MirrorsEdgePage } from "@/components/desk/mirrors-edge-page";
import { ZenPsychologyArticle } from "./articles/zen-psychology-article";
import { MarketStructureArticle } from "./articles/market-structure-article";
import { NguyenSyCuongArticle } from "./articles/nguyen-sy-cuong-article";

type BlogPostViewProps = {
  slug: string;
};

export function BlogPostView({ slug }: BlogPostViewProps) {
  const post = BLOG_POSTS.find((p) => p.slug === slug);
  const [copied, setCopied] = useState(false);
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 100, damping: 30, restDelta: 0.001 });

  const handleCopy = () => {
    navigator.clipboard.writeText(globalThis.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!post) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
        <h2 className="text-xl font-bold text-foreground">Không tìm thấy bài viết</h2>
        <p className="text-sm text-muted-foreground">Bài viết bạn tìm kiếm không tồn tại hoặc đã được di chuyển.</p>
        <Link
          href="/blog"
          onClick={() => {
            try {
              sessionStorage.setItem("skip_next_blog_intro", "true");
            } catch {}
          }}
        >
          <Button variant="default">
            <ArrowLeftIcon className="size-4 mr-2" />
            Trở về Blog Space
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="relative min-h-full space-y-4 sm:space-y-5 pb-6 sm:pb-8">
      {/* Hero Header for Article */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden space-y-3.5 sm:space-y-4 rounded-2xl sm:rounded-3xl border-2 border-border dark:border-white/20 ring-1 ring-black/5 dark:ring-white/10 bg-card dark:bg-card/70 p-5 sm:p-7 backdrop-blur-md shadow-md dark:shadow-xl dark:shadow-black/30"
      >
        {/* Specular Ambient Rim Light */}
        <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-primary/60 dark:via-primary/40 to-transparent pointer-events-none" />

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20 font-bold rounded-full px-3 shadow-2xs">
              {post.categoryName}
            </Badge>
            <span className="text-xs text-muted-foreground flex items-center gap-1 font-mono">
              <ClockIcon className="size-3" />
              {post.readTime}
            </span>
            <span className="text-xs text-muted-foreground font-mono">• {post.date}</span>
          </div>

          {/* Share button in hero header */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopy}
            className="h-7 sm:h-8 gap-1.5 rounded-full px-3 sm:px-4 text-xs font-semibold shrink-0 shadow-2xs cursor-pointer border-border/80 dark:border-white/20 hover:bg-accent"
          >
            {copied ? (
              <>
                <CheckIcon className="size-3.5 text-emerald-500" />
                <span className="text-emerald-500">Đã chép link</span>
              </>
            ) : (
              <>
                <Share2Icon className="size-3.5" />
                <span>Chia sẻ</span>
              </>
            )}
          </Button>
        </div>

        <h1 className="text-xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-foreground leading-tight">
          {post.title}
        </h1>

        <p className="text-xs sm:text-sm md:text-base text-muted-foreground leading-relaxed">
          {post.subtitle}
        </p>

        <div className="flex items-center gap-3 pt-3 border-t border-border dark:border-white/15">
          <span className="text-lg sm:text-xl">{post.author.avatar}</span>
          <div>
            <div className="text-xs font-bold text-foreground">{post.author.name}</div>
            <div className="text-[10px] text-muted-foreground">{post.author.role}</div>
          </div>
        </div>
      </motion.div>

      {/* Render Article Content dynamically based on slug */}
      <div>
        {slug === "mirrors-edge" && <MirrorsEdgePage />}
        {slug === "zen-psychology" && <ZenPsychologyArticle />}
        {slug === "market-structure" && <MarketStructureArticle />}
        {slug === "nguyen-sy-cuong-case-study" && <NguyenSyCuongArticle />}
      </div>
    </div>
  );
}

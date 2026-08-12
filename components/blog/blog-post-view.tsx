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
        <Link href="/blog">
          <Button variant="default">
            <ArrowLeftIcon className="size-4 mr-2" />
            Trở về Blog Space
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="relative min-h-full space-y-6 pb-16">
      {/* Navigation Header Bar */}
      <div className="flex items-center justify-between gap-4 border-b border-border/40 pb-4">
        <Link href="/blog">
          <Button variant="ghost" size="sm" className="gap-2 rounded-xl text-xs font-bold text-muted-foreground hover:text-foreground">
            <ArrowLeftIcon className="size-4" />
            <span>Trở về Blog Space</span>
          </Button>
        </Link>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopy}
            className="h-8 gap-1.5 rounded-xl text-xs font-semibold"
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
      </div>

      {/* Hero Header for Article */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="space-y-4 rounded-3xl border border-border/50 bg-card/60 p-6 sm:p-8 backdrop-blur-md shadow-sm"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20 font-bold">
            {post.categoryName}
          </Badge>
          <span className="text-xs text-muted-foreground flex items-center gap-1 font-mono">
            <ClockIcon className="size-3" />
            {post.readTime}
          </span>
          <span className="text-xs text-muted-foreground font-mono">• {post.date}</span>
        </div>

        <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-foreground leading-tight">
          {post.title}
        </h1>

        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
          {post.subtitle}
        </p>

        <div className="flex items-center gap-3 pt-2 border-t border-border/30">
          <span className="text-xl">{post.author.avatar}</span>
          <div>
            <div className="text-xs font-bold text-foreground">{post.author.name}</div>
            <div className="text-[10px] text-muted-foreground">{post.author.role}</div>
          </div>
        </div>
      </motion.div>

      {/* Render Article Content dynamically based on slug */}
      <div className="pt-2">
        {slug === "mirrors-edge" && <MirrorsEdgePage />}
        {slug === "zen-psychology" && <ZenPsychologyArticle />}
        {slug === "market-structure" && <MarketStructureArticle />}
      </div>
    </div>
  );
}

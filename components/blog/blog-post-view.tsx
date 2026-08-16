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
  ExternalLinkIcon,
} from "lucide-react";
import { motion, useScroll, useSpring } from "motion/react";
import { BLOG_POSTS, type BlogPost } from "@/lib/blog/posts-data";
import { getBlogTheme } from "./blog-theme-config";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { MirrorsEdgePage } from "@/components/desk/mirrors-edge-page";
import { ZenPsychologyArticle } from "./articles/zen-psychology-article";
import { MarketStructureArticle } from "./articles/market-structure-article";
import { NguyenSyCuongArticle } from "./articles/nguyen-sy-cuong-article";
import { ChuHeoChanCuuArticle } from "./articles/chu-heo-chan-cuu-article";
import { CtqEducationArticle } from "./articles/ctq-education-article";
import { ConNguoiKhongThucSuThemKhatArticle } from "./articles/con-nguoi-khong-thuc-su-them-khat-article";
import { CuocDaiPhauCoMayQuocGiaArticle } from "./articles/cuoc-dai-phau-co-may-quoc-gia-article";
import { KhiBaoChuaSinhRaTuNenDanChuArticle } from "./articles/khi-bao-chua-sinh-ra-tu-nen-dan-chu-article";
import { BiKichTanTheGioiArticle } from "./articles/bi-kich-tan-the-gioi-article";
import { ManKichBatCocThuDoArticle } from "./articles/man-kich-bat-coc-thu-o-e-cuu-mot-article";
import { WallStreetCoMaySanXuatKhungArticle } from "./articles/wall-street-co-may-san-xuat-khung-article";

type BlogPostViewProps = {
  slug: string;
};

export function BlogPostView({ slug }: BlogPostViewProps) {
  const post = BLOG_POSTS.find((p) => p.slug === slug);
  const theme = getBlogTheme(post?.themeColor || "blue");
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
    <div className="relative min-h-full space-y-4 sm:space-y-5 pb-6 sm:pb-8">
      {/* Hero Header for Article */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden space-y-3.5 sm:space-y-4 rounded-2xl sm:rounded-3xl border border-border/70 dark:border-white/10 bg-card dark:bg-card/70 p-5 sm:p-7 backdrop-blur-md shadow-sm dark:shadow-xl dark:shadow-black/30"
      >
        {/* Specular Ambient Rim Light */}
        <div className={cn("absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent to-transparent pointer-events-none", theme.gradientLine)} />

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant="secondary" className={cn("font-bold rounded-full px-3 shadow-2xs border", theme.badgeBg, theme.badgeBorder)}>
              {post.categoryName}
            </Badge>
            <span className="text-xs text-muted-foreground flex items-center gap-1 font-mono">
              <ClockIcon className="size-3" />
              {post.readTime}
            </span>
            <span className="text-xs text-muted-foreground font-mono">• {post.date}</span>
          </div>

          {/* Action buttons in hero header */}
          <div className="flex items-center gap-2">
            {post.sourceUrl && (
              <Button
                variant="outline"
                size="sm"
                asChild
                className="h-7 sm:h-8 gap-1.5 rounded-full px-3 sm:px-4 text-xs font-semibold shrink-0 shadow-2xs border-border/80 dark:border-white/20 hover:bg-accent"
              >
                <Link href={post.sourceUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLinkIcon className="size-3.5 text-primary" />
                  <span>Bài gốc</span>
                </Link>
              </Button>
            )}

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
        </div>

        <h1 className="text-lg sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-foreground leading-tight">
          {post.title}
        </h1>

        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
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
        {slug === "wall-street-co-may-san-xuat-khung" && <WallStreetCoMaySanXuatKhungArticle />}
        {slug === "man-kich-bat-coc-thu-o-e-cuu-mot" && <ManKichBatCocThuDoArticle />}
        {slug === "bi-kich-tan-the-gioi" && <BiKichTanTheGioiArticle />}
        {slug === "con-nguoi-khong-thuc-su-them-khat" && <ConNguoiKhongThucSuThemKhatArticle />}
        {slug === "cuoc-ai-phau-co-may-quoc-gia-172025" && <CuocDaiPhauCoMayQuocGiaArticle />}
        {slug === "khi-bao-chua-sinh-ra-tu-nen-dan-chu" && <KhiBaoChuaSinhRaTuNenDanChuArticle />}
        {slug === "nen-giao-duc-chuyen-tuyen-quang-ctq" && <CtqEducationArticle />}
        {slug === "chu-heo-chan-cuu" && <ChuHeoChanCuuArticle />}
        {slug === "mirrors-edge" && <MirrorsEdgePage />}
        {slug === "zen-psychology" && <ZenPsychologyArticle />}
        {slug === "market-structure" && <MarketStructureArticle />}
        {slug === "nguyen-sy-cuong-case-study" && <NguyenSyCuongArticle />}
      </div>
    </div>
  );
}

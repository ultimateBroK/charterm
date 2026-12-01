"use client";

import { lazy, Suspense, useEffect, useMemo, useState, type ComponentType } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeftIcon,
  CheckIcon,
  ClockIcon,
  ExternalLinkIcon,
  ImageIcon,
  Maximize2Icon,
  Share2Icon,
  XIcon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { getBlogPostBySlug } from "@/lib/blog/posts-data";
import { getBlogTheme } from "./blog-theme-config";
import { Button } from "@/components/panelui/button";
import { Badge } from "@/components/panelui/badge";
import { cn } from "@/lib/utils";

export const ARTICLE_LOADERS: Record<string, () => Promise<{ default: ComponentType }>> = {
  "coding-agents-keep-shipping-silent-failures-here-is-how-to-catch-them": () =>
    import("./articles/coding-agents-silent-failures-article").then((m) => ({
      default: m.CodingAgentsSilentFailuresArticle,
    })),
  "the-big-con-of-agentic-ai": () =>
    import("./articles/the-big-con-of-agentic-ai-article").then((m) => ({
      default: m.TheBigConOfAgenticAiArticle,
    })),
  "understanding-anti-ai-public-opinion": () =>
    import("./articles/understanding-anti-ai-public-opinion-article").then((m) => ({
      default: m.UnderstandingAntiAiPublicOpinionArticle,
    })),
  "a-beginners-guide-to-world-models": () =>
    import("./articles/a-beginners-guide-to-world-models-article").then((m) => ({
      default: m.BeginnersGuideToWorldModelsArticle,
    })),
  "a-new-kind-of-model-for-ai-decision-making": () =>
    import("./articles/a-new-kind-of-model-for-ai-decision-making-article").then((m) => ({
      default: m.NewKindOfModelArticle,
    })),
  "ai-made-me-5x-faster-it-also-made-me-5x-worse-at-my-job": () =>
    import("./articles/ai-made-me-5x-faster-article").then((m) => ({
      default: m.AiMadeMe5xFasterArticle,
    })),
  "viet-nam-trung-quoc-mini-kiem-duyet": () =>
    import("./articles/viet-nam-trung-quoc-mini-kiem-duyet-article").then((m) => ({
      default: m.VietNamTrungQuocMiniKiemDuyetArticle,
    })),
  "tham-hoa-cong-ly-vu-an-nguyen-sy": () =>
    import("./articles/tham-hoa-cong-ly-vu-an-nguyen-sy-article").then((m) => ({
      default: m.ThamHoaCongLyVuAnNguyenSyArticle,
    })),
  "trai-suc-vat-ky-thuat-so-digital": () =>
    import("./articles/trai-suc-vat-ky-thuat-so-digital-article").then((m) => ({
      default: m.TraiSucVatKyThuatSoDigitalArticle,
    })),
  "wall-street-co-may-san-xuat-khung": () =>
    import("./articles/wall-street-co-may-san-xuat-khung-article").then((m) => ({
      default: m.WallStreetCoMaySanXuatKhungArticle,
    })),
  "man-kich-bat-coc-thu-o-e-cuu-mot": () =>
    import("./articles/man-kich-bat-coc-thu-o-e-cuu-mot-article").then((m) => ({
      default: m.ManKichBatCocThuDoArticle,
    })),
  "bi-kich-tan-the-gioi": () =>
    import("./articles/bi-kich-tan-the-gioi-article").then((m) => ({
      default: m.BiKichTanTheGioiArticle,
    })),
  "con-nguoi-khong-thuc-su-them-khat": () =>
    import("./articles/con-nguoi-khong-thuc-su-them-khat-article").then((m) => ({
      default: m.ConNguoiKhongThucSuThemKhatArticle,
    })),
  "cuoc-ai-phau-co-may-quoc-gia-172025": () =>
    import("./articles/cuoc-dai-phau-co-may-quoc-gia-article").then((m) => ({
      default: m.CuocDaiPhauCoMayQuocGiaArticle,
    })),
  "khi-bao-chua-sinh-ra-tu-nen-dan-chu": () =>
    import("./articles/khi-bao-chua-sinh-ra-tu-nen-dan-chu-article").then((m) => ({
      default: m.KhiBaoChuaSinhRaTuNenDanChuArticle,
    })),
  "nen-giao-duc-chuyen-tuyen-quang-ctq": () =>
    import("./articles/ctq-education-article").then((m) => ({
      default: m.CtqEducationArticle,
    })),
  "chu-heo-chan-cuu": () =>
    import("./articles/chu-heo-chan-cuu-article").then((m) => ({
      default: m.ChuHeoChanCuuArticle,
    })),
  "zen-psychology": () =>
    import("./articles/zen-psychology-article").then((m) => ({
      default: m.ZenPsychologyArticle,
    })),
  "market-structure": () =>
    import("./articles/market-structure-article").then((m) => ({
      default: m.MarketStructureArticle,
    })),
  "nguyen-sy-cuong-case-study": () =>
    import("./articles/nguyen-sy-cuong-article").then((m) => ({
      default: m.NguyenSyCuongArticle,
    })),
};

const LAZY_ARTICLES: Record<string, React.LazyExoticComponent<ComponentType>> =
  Object.fromEntries(
    Object.entries(ARTICLE_LOADERS).map(([slug, loader]) => [slug, lazy(loader)]),
  );

function ArticleSkeleton() {
  return (
    <div className="space-y-3 py-10 max-w-4xl mx-auto">
      <div className="h-6 w-2/3 rounded-md bg-muted/50 animate-pulse" />
      <div className="h-4 w-full rounded-md bg-muted/35 animate-pulse" />
      <div className="h-4 w-5/6 rounded-md bg-muted/35 animate-pulse" />
    </div>
  );
}

export function BlogPostView({ slug }: { slug: string }) {
  const post = getBlogPostBySlug(slug);
  const theme = getBlogTheme(post?.themeColor || "blue");
  const [copied, setCopied] = useState(false);
  const [isImageOpen, setIsImageOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setIsImageOpen(false);
  }, [slug]);

  useEffect(() => {
    if (!isImageOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsImageOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isImageOpen]);

  const ArticleComponent = useMemo(() => LAZY_ARTICLES[slug], [slug]);

  const handleCopy = () => {
    navigator.clipboard.writeText(globalThis.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!post || !ArticleComponent) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
        <h2 className="text-xl font-bold text-foreground">Không tìm thấy bài viết</h2>
        <p className="text-sm text-muted-foreground">
          Bài viết bạn tìm kiếm không tồn tại hoặc đã được di chuyển.
        </p>
        <Button render={<Link to="/blog" />}>
          <ArrowLeftIcon className="size-4" />
          <span>Trở về Khảo Cứu & Blog</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="relative min-h-full max-w-6xl mx-auto w-full space-y-5 pb-12">
      {/* Compact back breadcrumb bar */}
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="xs"
          render={<Link to="/blog" />}
          className="text-muted-foreground hover:text-foreground -ml-2"
        >
          <ArrowLeftIcon className="size-3.5" />
          <span>Khảo Cứu & Blog</span>
        </Button>
        <div className="flex items-center gap-1.5">
          {post.sourceUrl && (
            <Button
              variant="outline"
              size="xs"
              render={
                <a href={post.sourceUrl} target="_blank" rel="noopener noreferrer" />
              }
            >
              <ExternalLinkIcon className="size-3 text-primary" />
              <span>Bài gốc</span>
            </Button>
          )}
          <Button variant="outline" size="xs" onClick={handleCopy}>
            {copied ? (
              <>
                <CheckIcon className="size-3 text-bull" />
                <span className="text-bull">Đã chép link</span>
              </>
            ) : (
              <>
                <Share2Icon className="size-3" />
                <span>Chia sẻ</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {/* AMOLED Editorial Hero */}
      <div className="relative overflow-hidden rounded-xl border border-border bg-card p-5 sm:p-7">
        <div
          className={cn(
            "absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent to-transparent pointer-events-none",
            theme.gradientLine,
          )}
        />

        <div
          className={cn(
            "grid gap-6 items-center",
            post.coverImage ? "lg:grid-cols-12" : "grid-cols-1",
          )}
        >
          <div
            className={cn(
              "space-y-4 flex flex-col justify-between",
              post.coverImage ? "lg:col-span-7" : "col-span-1",
            )}
          >
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                size="sm"
                className={cn("font-mono", theme.badgeBg, theme.badgeBorder)}
              >
                {post.categoryName}
              </Badge>
              <span className="text-caption text-muted-foreground flex items-center gap-1 font-mono tabular-nums">
                <ClockIcon className="size-3" />
                {post.readTime}
              </span>
              <span className="text-caption text-muted-foreground font-mono tabular-nums">
                · {post.date}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-[32px] font-bold tracking-tight text-foreground leading-[1.22]">
              {post.title}
            </h1>

            {post.subtitle && (
              <div className="pl-3.5 border-l-2 border-primary/50">
                <p className="text-sm sm:text-[15px] text-muted-foreground leading-relaxed font-serif italic">
                  {post.subtitle}
                </p>
              </div>
            )}

            {post.stats && post.stats.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {post.stats.slice(0, 3).map((s, idx) => (
                  <div
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-muted/50 border border-border-subtle text-micro font-mono tabular-nums"
                  >
                    <span className="text-muted-foreground">{s.label}:</span>
                    <span className="font-semibold text-foreground">{s.value}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center gap-3 pt-3 border-t border-border-subtle">
              <div className="size-9 rounded-full bg-muted flex items-center justify-center text-base border border-border-subtle shrink-0">
                {post.author.avatar}
              </div>
              <div className="min-w-0">
                <div className="text-caption font-semibold text-foreground truncate">
                  {post.author.name}
                </div>
                <div className="text-micro text-muted-foreground truncate">
                  {post.author.role}
                </div>
              </div>
            </div>
          </div>

          {post.coverImage && (
            <div className="lg:col-span-5">
              <button
                type="button"
                onClick={() => setIsImageOpen(true)}
                className="group relative block w-full cursor-pointer overflow-hidden rounded-lg border border-border bg-muted/30 aspect-[16/10] sm:aspect-[16/9] lg:aspect-[16/11] text-left"
              >
                <img
                  src={post.coverImage}
                  alt={post.title}
                  decoding="async"
                  className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/10" />
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2 py-0.5 rounded bg-black/75 border border-border-strong text-white text-micro font-mono">
                  <ImageIcon className="size-3 text-primary" />
                  <span>Ảnh bìa</span>
                </div>
                <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 px-2 py-0.5 rounded bg-black/75 border border-border-strong text-white/90 text-micro opacity-0 group-hover:opacity-100 transition-opacity">
                  <Maximize2Icon className="size-3" />
                  <span>Phóng to</span>
                </div>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Lightbox Portal */}
      {mounted &&
        typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {isImageOpen && post.coverImage && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsImageOpen(false)}
                className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/90 cursor-zoom-out"
              >
                <motion.div
                  initial={{ scale: 0.95, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.95, opacity: 0 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  className="relative max-w-4xl w-full max-h-[85vh] overflow-hidden rounded-xl border border-border-strong bg-card"
                >
                  <button
                    type="button"
                    onClick={() => setIsImageOpen(false)}
                    className="absolute top-3 right-3 z-10 p-2 rounded-lg bg-black/80 hover:bg-black text-white border border-border-strong cursor-pointer"
                    aria-label="Đóng ảnh"
                  >
                    <XIcon className="size-4" />
                  </button>
                  <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] bg-black">
                    <img
                      src={post.coverImage}
                      alt={post.title}
                      className="size-full object-contain"
                    />
                  </div>
                  <div className="p-3.5 bg-card border-t border-border-subtle flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-caption font-semibold text-foreground truncate">
                        {post.title}
                      </div>
                      <div className="text-micro text-muted-foreground truncate font-mono">
                        {post.author.name} · {post.date}
                      </div>
                    </div>
                    <Button variant="outline" size="xs" onClick={() => setIsImageOpen(false)}>
                      Đóng
                    </Button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}

      {/* Lazy-Loaded Bespoke Article Content (client-mounted to avoid SSR dynamic suspension) */}
      <Suspense fallback={<ArticleSkeleton />}>
        {mounted ? <ArticleComponent /> : <ArticleSkeleton />}
      </Suspense>
    </div>
  );
}

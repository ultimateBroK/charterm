"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeftIcon,
  ClockIcon,
  Share2Icon,
  CheckIcon,
  BookOpenIcon,
  BookmarkIcon,
  ExternalLinkIcon,
  Maximize2Icon,
  XIcon,
  ImageIcon,
} from "lucide-react";
import { motion, AnimatePresence, useScroll, useSpring } from "motion/react";
import { BLOG_POSTS } from "@/lib/blog/posts-data";
import { getBlogTheme } from "./blog-theme-config";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// Each bespoke article is its own chunk — a post page only loads its own
// component instead of bundling every custom article together.
const ArticleLoading = (
  <div className="space-y-3 py-10">
    <div className="h-6 w-2/3 rounded-lg bg-muted/40 animate-pulse" />
    <div className="h-4 w-full rounded-lg bg-muted/30 animate-pulse" />
    <div className="h-4 w-5/6 rounded-lg bg-muted/30 animate-pulse" />
  </div>
);

const CodingAgentsSilentFailuresArticle = dynamic(
  () => import("./articles/coding-agents-silent-failures-article").then((m) => m.CodingAgentsSilentFailuresArticle),
  { loading: () => ArticleLoading },
);
const TheBigConOfAgenticAiArticle = dynamic(
  () => import("./articles/the-big-con-of-agentic-ai-article").then((m) => m.TheBigConOfAgenticAiArticle),
  { loading: () => ArticleLoading },
);
const UnderstandingAntiAiPublicOpinionArticle = dynamic(
  () => import("./articles/understanding-anti-ai-public-opinion-article").then((m) => m.UnderstandingAntiAiPublicOpinionArticle),
  { loading: () => ArticleLoading },
);
const BeginnersGuideToWorldModelsArticle = dynamic(
  () => import("./articles/a-beginners-guide-to-world-models-article").then((m) => m.BeginnersGuideToWorldModelsArticle),
  { loading: () => ArticleLoading },
);
const NewKindOfModelArticle = dynamic(
  () => import("./articles/a-new-kind-of-model-for-ai-decision-making-article").then((m) => m.NewKindOfModelArticle),
  { loading: () => ArticleLoading },
);
const AiMadeMe5xFasterArticle = dynamic(
  () => import("./articles/ai-made-me-5x-faster-article").then((m) => m.AiMadeMe5xFasterArticle),
  { loading: () => ArticleLoading },
);
const VietNamTrungQuocMiniKiemDuyetArticle = dynamic(
  () => import("./articles/viet-nam-trung-quoc-mini-kiem-duyet-article").then((m) => m.VietNamTrungQuocMiniKiemDuyetArticle),
  { loading: () => ArticleLoading },
);
const ThamHoaCongLyVuAnNguyenSyArticle = dynamic(
  () => import("./articles/tham-hoa-cong-ly-vu-an-nguyen-sy-article").then((m) => m.ThamHoaCongLyVuAnNguyenSyArticle),
  { loading: () => ArticleLoading },
);
const TraiSucVatKyThuatSoDigitalArticle = dynamic(
  () => import("./articles/trai-suc-vat-ky-thuat-so-digital-article").then((m) => m.TraiSucVatKyThuatSoDigitalArticle),
  { loading: () => ArticleLoading },
);
const WallStreetCoMaySanXuatKhungArticle = dynamic(
  () => import("./articles/wall-street-co-may-san-xuat-khung-article").then((m) => m.WallStreetCoMaySanXuatKhungArticle),
  { loading: () => ArticleLoading },
);
const ManKichBatCocThuDoArticle = dynamic(
  () => import("./articles/man-kich-bat-coc-thu-o-e-cuu-mot-article").then((m) => m.ManKichBatCocThuDoArticle),
  { loading: () => ArticleLoading },
);
const BiKichTanTheGioiArticle = dynamic(
  () => import("./articles/bi-kich-tan-the-gioi-article").then((m) => m.BiKichTanTheGioiArticle),
  { loading: () => ArticleLoading },
);
const ConNguoiKhongThucSuThemKhatArticle = dynamic(
  () => import("./articles/con-nguoi-khong-thuc-su-them-khat-article").then((m) => m.ConNguoiKhongThucSuThemKhatArticle),
  { loading: () => ArticleLoading },
);
const CuocDaiPhauCoMayQuocGiaArticle = dynamic(
  () => import("./articles/cuoc-dai-phau-co-may-quoc-gia-article").then((m) => m.CuocDaiPhauCoMayQuocGiaArticle),
  { loading: () => ArticleLoading },
);
const KhiBaoChuaSinhRaTuNenDanChuArticle = dynamic(
  () => import("./articles/khi-bao-chua-sinh-ra-tu-nen-dan-chu-article").then((m) => m.KhiBaoChuaSinhRaTuNenDanChuArticle),
  { loading: () => ArticleLoading },
);
const CtqEducationArticle = dynamic(
  () => import("./articles/ctq-education-article").then((m) => m.CtqEducationArticle),
  { loading: () => ArticleLoading },
);
const ChuHeoChanCuuArticle = dynamic(
  () => import("./articles/chu-heo-chan-cuu-article").then((m) => m.ChuHeoChanCuuArticle),
  { loading: () => ArticleLoading },
);

const ZenPsychologyArticle = dynamic(
  () => import("./articles/zen-psychology-article").then((m) => m.ZenPsychologyArticle),
  { loading: () => ArticleLoading },
);
const MarketStructureArticle = dynamic(
  () => import("./articles/market-structure-article").then((m) => m.MarketStructureArticle),
  { loading: () => ArticleLoading },
);
const NguyenSyCuongArticle = dynamic(
  () => import("./articles/nguyen-sy-cuong-article").then((m) => m.NguyenSyCuongArticle),
  { loading: () => ArticleLoading },
);

type BlogPostViewProps = {
  slug: string;
};

export function BlogPostView({ slug }: BlogPostViewProps) {
  const post = BLOG_POSTS.find((p) => p.slug === slug);
  const theme = getBlogTheme(post?.themeColor || "blue");
  const [copied, setCopied] = useState(false);
  const [isImageOpen, setIsImageOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 100, damping: 30, restDelta: 0.001 });

  useEffect(() => {
    setMounted(true);
  }, []);

  // Lock scroll and handle ESC key when cover image modal is open
  useEffect(() => {
    if (!isImageOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsImageOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isImageOpen]);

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
        <Link href="/knowledge">
          <Button variant="default">
            <ArrowLeftIcon className="size-4 mr-2" />
            Trở về Khảo Cứu & Blog
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="relative min-h-full space-y-4 sm:space-y-5 pb-6 sm:pb-8">
      {/* Hero Header for Article with Featured Cover Preview */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-border/70 dark:border-white/12 bg-card/90 dark:bg-gradient-to-br dark:from-black dark:via-zinc-950/90 dark:to-black backdrop-blur-xl shadow-sm dark:shadow-[0_14px_44px_rgba(0,0,0,0.95)] p-5 sm:p-7"
      >
        {/* Ambient Top Glow Line */}
        <div className={cn("absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent to-transparent pointer-events-none", theme.gradientLine)} />

        {/* Ambient Blurred Background Aura if cover image is present */}
        {post.coverImage && (
          <div className="absolute -top-24 -right-24 size-96 rounded-full bg-primary/10 dark:bg-primary/15 blur-3xl pointer-events-none -z-10" />
        )}

        <div className={cn("grid gap-6 items-center", post.coverImage ? "lg:grid-cols-12" : "grid-cols-1")}>
          {/* Left Column: Metadata, Title, Subtitle, Author, Stats */}
          <div className={cn("space-y-4 flex flex-col justify-between", post.coverImage ? "lg:col-span-7 xl:col-span-7" : "col-span-1")}>
            {/* Meta row & Action buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary" className={cn("font-bold rounded-full px-3 shadow-2xs border text-[11px]", theme.badgeBg, theme.badgeBorder)}>
                  {post.categoryName}
                </Badge>
                <span className="text-xs text-muted-foreground flex items-center gap-1 font-mono">
                  <ClockIcon className="size-3" />
                  {post.readTime}
                </span>
                <span className="text-xs text-muted-foreground font-mono">• {post.date}</span>
              </div>

              {/* Action buttons */}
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

            {/* Main Article Title */}
            <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-extrabold tracking-tight text-foreground leading-[1.25]">
              {post.title}
            </h1>

            {/* Subtitle / Pull-quote */}
            {post.subtitle && (
              <div className="relative pl-3.5 border-l-2 border-primary/50 dark:border-primary/40">
                <p className="text-sm sm:text-[15px] text-muted-foreground leading-relaxed italic">
                  {post.subtitle}
                </p>
              </div>
            )}

            {/* Stats Pills (if available) */}
            {post.stats && post.stats.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {post.stats.slice(0, 3).map((s, idx) => (
                  <div
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-muted/60 dark:bg-white/5 border border-border/60 dark:border-white/10 text-[11px]"
                  >
                    <span className="text-muted-foreground font-mono">{s.label}:</span>
                    <span className="font-bold text-foreground font-mono">{s.value}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Author Footer */}
            <div className="flex items-center gap-3 pt-3 border-t border-border dark:border-white/10">
              <div className="size-9 rounded-full bg-muted/80 dark:bg-white/10 flex items-center justify-center text-lg border border-border/60 dark:border-white/15 shrink-0 shadow-xs">
                {post.author.avatar}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground truncate">{post.author.name}</div>
                <div className="text-[10px] text-muted-foreground truncate">{post.author.role}</div>
              </div>
            </div>
          </div>

          {/* Right Column: Featured Cover Image Preview */}
          {post.coverImage && (
            <div className="lg:col-span-5 xl:col-span-5">
              <div
                onClick={() => setIsImageOpen(true)}
                className="group relative cursor-pointer overflow-hidden rounded-xl sm:rounded-2xl border border-border/80 dark:border-white/15 bg-muted/30 shadow-md hover:shadow-xl transition-all duration-300 aspect-[16/10] sm:aspect-[16/9] lg:aspect-[16/11]"
              >
                {/* Image */}
                <Image
                  src={post.coverImage}
                  alt={post.title}
                  fill
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 40vw"
                  className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  priority
                />

                {/* Subtle vignette gradient & specular overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10 opacity-70 group-hover:opacity-50 transition-opacity duration-300" />

                {/* Top badge */}
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2 py-1 rounded-md bg-black/60 backdrop-blur-md border border-white/20 text-white text-[10px] font-semibold tracking-wide shadow-xs">
                  <ImageIcon className="size-3 text-primary" />
                  <span>Ảnh bài viết</span>
                </div>

                {/* Bottom Zoom hint on hover */}
                <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 px-2 py-1 rounded-md bg-black/70 backdrop-blur-md border border-white/20 text-white/90 text-[10px] font-medium opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                  <Maximize2Icon className="size-3" />
                  <span>Phóng to</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* Fullscreen Lightbox Modal for Cover Image (Portaled to document.body to prevent containing block traps) */}
      {mounted && typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {isImageOpen && post.coverImage && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsImageOpen(false)}
              className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md cursor-zoom-out"
            >
              <motion.div
                initial={{ scale: 0.92, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.92, opacity: 0 }}
                transition={{ type: "spring", damping: 25, stiffness: 300 }}
                onClick={(e) => e.stopPropagation()}
                className="relative max-w-4xl w-full max-h-[85vh] overflow-hidden rounded-2xl border border-white/20 bg-card shadow-2xl"
              >
                <button
                  type="button"
                  onClick={() => setIsImageOpen(false)}
                  className="absolute top-3 right-3 z-10 p-2 rounded-full bg-black/70 hover:bg-black text-white backdrop-blur-md border border-white/20 transition-colors cursor-pointer"
                  aria-label="Đóng ảnh"
                >
                  <XIcon className="size-4" />
                </button>

                <div className="relative w-full aspect-[16/10] sm:aspect-[16/9]">
                  <Image
                    src={post.coverImage}
                    alt={post.title}
                    fill
                    sizes="100vw"
                    className="object-contain bg-black/90"
                  />
                </div>

                <div className="p-4 bg-card/95 border-t border-border flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-foreground truncate">{post.title}</div>
                    <div className="text-[11px] text-muted-foreground truncate">{post.author.name} • {post.date}</div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsImageOpen(false)}
                    className="shrink-0 text-xs"
                  >
                    Đóng
                  </Button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* Render Article Content dynamically based on slug */}
      <div>
        {slug === "a-beginners-guide-to-world-models" && <BeginnersGuideToWorldModelsArticle />}
        {slug === "understanding-anti-ai-public-opinion" && <UnderstandingAntiAiPublicOpinionArticle />}
        {slug === "the-big-con-of-agentic-ai" && <TheBigConOfAgenticAiArticle />}
        {slug === "coding-agents-keep-shipping-silent-failures-here-is-how-to-catch-them" && <CodingAgentsSilentFailuresArticle />}
        {slug === "a-new-kind-of-model-for-ai-decision-making" && <NewKindOfModelArticle />}
        {slug === "ai-made-me-5x-faster-it-also-made-me-5x-worse-at-my-job" && <AiMadeMe5xFasterArticle />}
        {slug === "viet-nam-trung-quoc-mini-kiem-duyet" && <VietNamTrungQuocMiniKiemDuyetArticle />}
        {slug === "tham-hoa-cong-ly-vu-an-nguyen-sy" && <ThamHoaCongLyVuAnNguyenSyArticle />}
        {slug === "trai-suc-vat-ky-thuat-so-digital" && <TraiSucVatKyThuatSoDigitalArticle />}
        {slug === "wall-street-co-may-san-xuat-khung" && <WallStreetCoMaySanXuatKhungArticle />}
        {slug === "man-kich-bat-coc-thu-o-e-cuu-mot" && <ManKichBatCocThuDoArticle />}
        {slug === "bi-kich-tan-the-gioi" && <BiKichTanTheGioiArticle />}
        {slug === "con-nguoi-khong-thuc-su-them-khat" && <ConNguoiKhongThucSuThemKhatArticle />}
        {slug === "cuoc-ai-phau-co-may-quoc-gia-172025" && <CuocDaiPhauCoMayQuocGiaArticle />}
        {slug === "khi-bao-chua-sinh-ra-tu-nen-dan-chu" && <KhiBaoChuaSinhRaTuNenDanChuArticle />}
        {slug === "nen-giao-duc-chuyen-tuyen-quang-ctq" && <CtqEducationArticle />}
        {slug === "chu-heo-chan-cuu" && <ChuHeoChanCuuArticle />}
        {slug === "zen-psychology" && <ZenPsychologyArticle />}
        {slug === "market-structure" && <MarketStructureArticle />}
        {slug === "nguyen-sy-cuong-case-study" && <NguyenSyCuongArticle />}
      </div>
    </div>
  );
}

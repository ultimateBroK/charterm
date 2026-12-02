"use client";

import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties, type ReactNode, type RefObject } from "react";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeftIcon,
  BookOpenIcon,
  CheckIcon,
  ClockIcon,
  ExternalLinkIcon,
  Minimize2Icon,
  Share2Icon,
} from "lucide-react";
import { getBlogPostBySlug } from "@/lib/blog/posts-data";
import {
  extractCoverPaletteFromUrl,
  getCachedCoverPalette,
  getFallbackCoverPalette,
  type CoverPalette,
} from "@/lib/blog/cover-palette";
import { cn } from "@/lib/utils";
import { deskToast } from "@/lib/ui/toaster";
import { BlogPostMetaContext, BlogReaderPrefsProvider, useBlogReaderPrefs } from "./blog-reader-context";
import { Avatar } from "@/components/panelui/avatar";
import { Breadcrumb } from "@/components/panelui/breadcrumb";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Card } from "@/components/panelui/card";
import { ImageViewer } from "@/components/panelui/image-viewer";
import { NotFound } from "@/components/panelui/not-found";
import { ScrollHeader } from "@/components/panelui/scroll-header";
import { Spinner } from "@/components/panelui/spinner";

export const ARTICLE_LOADERS: Record<string, () => Promise<{ default: ComponentType }>> = {
  "propr-hyperliquid-prop-firm-luat-va-so-lieu": () =>
    import("./articles/propr-hyperliquid-prop-firm-article").then((m) => ({
      default: m.ProprHyperliquidPropFirmArticle,
    })),
  "ba-tang-mien-tru-bo-luat-hinh-su-2026": () =>
    import("./articles/ba-tang-mien-tru-blhs-2026-article").then((m) => ({
      default: m.BaTangMienTruBlhs2026Article,
    })),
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
    <Card className="p-6 space-y-4">
      <div className="flex items-center gap-2 text-caption font-mono text-muted-foreground">
        <Spinner size="sm" />
        <span>Đang tải nội dung nghiên cứu...</span>
      </div>
      <div className="space-y-3">
        <div className="h-6 w-2/3 rounded-md bg-muted/50 animate-pulse" />
        <div className="h-4 w-full rounded-md bg-muted/35 animate-pulse" />
        <div className="h-4 w-5/6 rounded-md bg-muted/35 animate-pulse" />
      </div>
    </Card>
  );
}

const EDITORIAL_EASE = [0.22, 1, 0.36, 1] as const;

function BlogPostSurface({
  rootRef,
  coverVars,
  children,
}: {
  rootRef: RefObject<HTMLDivElement | null>;
  coverVars: CSSProperties;
  children: ReactNode;
}) {
  const { prefs } = useBlogReaderPrefs();
  const reduce = useReducedMotion();
  return (
    <div
      ref={rootRef}
      style={coverVars}
      data-reader-size={prefs.fontSize}
      data-reader-font={prefs.fontFamily}
      data-reader-surface={prefs.surface}
      data-reader-focus-paragraphs={prefs.paragraphFocus ? "true" : "false"}
      data-reader-focus-mode={prefs.focusMode ? "true" : "false"}
      className="blog-typography blog-cover-theme blog-reader-surface relative flex-1 shrink-0 min-h-full w-full transition-colors duration-300"
    >
      <AnimatePresence>
        {prefs.focusMode && (
          <motion.div
            key="reading-focus-vignette"
            aria-hidden="true"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduce ? undefined : { opacity: 0 }}
            transition={{ duration: 0.45, ease: EDITORIAL_EASE }}
            className="blog-focus-vignette pointer-events-none fixed inset-0 z-10"
          />
        )}
      </AnimatePresence>
      {children}
    </div>
  );
}

function FocusModeBarButton() {
  const { prefs, toggleFocusMode } = useBlogReaderPrefs();
  return (
    <Button
      variant="outline"
      size="xs"
      onClick={toggleFocusMode}
      aria-pressed={prefs.focusMode}
      aria-label={prefs.focusMode ? "Hiện mục lục" : "Bật chế độ đọc"}
      className="bg-background/55 hover:bg-background/85 border-border/60"
    >
      {prefs.focusMode ? (
        <>
          <Minimize2Icon className="size-3 text-primary" />
          <span className="hidden sm:inline">Hiện mục lục</span>
        </>
      ) : (
        <>
          <BookOpenIcon className="size-3 text-primary" />
          <span className="hidden sm:inline">Chế độ đọc</span>
        </>
      )}
    </Button>
  );
}

export function BlogPostView({ slug }: { slug: string }) {
  const post = getBlogPostBySlug(slug);
  const reduce = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const [isImageOpen, setIsImageOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [headerCollapsed, setHeaderCollapsed] = useState(false);
  const [scrollerEl, setScrollerEl] = useState<HTMLElement | null>(null);
  const [palette, setPalette] = useState<CoverPalette>(() =>
    getFallbackCoverPalette(post?.themeColor),
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    const root = rootRef.current;
    if (!root) return;
    const found = root.closest("main") as HTMLElement | null;
    if (found) {
      setScrollerEl(found);
    }
  }, []);

  useEffect(() => {
    setIsImageOpen(false);
    setHeaderCollapsed(false);
  }, [slug]);

  useEffect(() => {
    const cached = getCachedCoverPalette(post?.coverImage);
    if (cached) {
      setPalette(cached);
      return;
    }

    setPalette(getFallbackCoverPalette(post?.themeColor));

    if (!post?.coverImage) return;
    let cancelled = false;
    extractCoverPaletteFromUrl(post.coverImage).then((extracted) => {
      if (!cancelled && extracted) {
        setPalette(extracted);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [post?.coverImage, post?.themeColor]);

  const ArticleComponent = useMemo(() => LAZY_ARTICLES[slug], [slug]);

  const handleCopy = () => {
    navigator.clipboard.writeText(globalThis.location.href);
    setCopied(true);
    if (post) {
      deskToast.success("Đã sao chép liên kết bài viết", {
        description: post.title,
        duration: 2400,
      });
    }
    setTimeout(() => setCopied(false), 2000);
  };

  if (!post || !ArticleComponent) {
    return (
      <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-12">
        <NotFound backdrop className="py-12">
          <NotFound.Code code="404" color="primary" effect="scatter" />
          <NotFound.Title as="h2">Không tìm thấy bài viết</NotFound.Title>
          <NotFound.Description>
            Bài viết bạn tìm kiếm không tồn tại hoặc đã được di chuyển.
          </NotFound.Description>
          <NotFound.Actions>
            <Button render={<Link to="/blog" />}>
              <ArrowLeftIcon className="size-4" />
              <span>Trở về Khảo Cứu &amp; Blog</span>
            </Button>
          </NotFound.Actions>
        </NotFound>
      </div>
    );
  }

  const coverVars = {
    "--cover-dominant": palette.dominant,
    "--cover-secondary": palette.secondary,
    "--cover-accent": palette.accent,
  } as CSSProperties;

  return (
    <BlogReaderPrefsProvider>
      <BlogPostMetaContext.Provider value={{ post, scrollerEl, progressBarRef }}>
        <BlogPostSurface rootRef={rootRef} coverVars={coverVars}>
          <ImageViewer
            open={isImageOpen}
            onOpenChange={setIsImageOpen}
            closeLabel="Đóng trình xem ảnh"
          >
            <ScrollHeader
              scrollRef={scrollerEl ?? undefined}
              barHeight={52}
              threshold={0.82}
              onCollapsedChange={setHeaderCollapsed}
            >
              <ScrollHeader.Cover scrim={false} className="border-b border-border-subtle/80">
                <div aria-hidden="true" className="absolute inset-0 bg-[var(--md-surface,var(--background))]" />
                <div
                  aria-hidden="true"
                  data-cover-palette-source={palette.source}
                  className="blog-cover-atmosphere absolute inset-0"
                />
                <div aria-hidden="true" className="blog-cover-grain absolute inset-0" />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[var(--md-surface,var(--background))]"
                />
              </ScrollHeader.Cover>

              <ScrollHeader.Bar surface="blur" divider className="px-5 sm:px-8 lg:px-12 xl:px-16">
                <div className="relative z-10 w-full max-w-[1600px] mx-auto flex items-center gap-3 min-w-0">
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    render={<Link to="/blog" />}
                    aria-label="Quay lại Khảo Cứu & Blog"
                    className="shrink-0 text-muted-foreground hover:text-foreground"
                  >
                    <ArrowLeftIcon className="size-4" />
                  </Button>

                  <span aria-hidden="true" className="h-4 w-px bg-border/60 shrink-0" />

                  <div className="relative flex-1 min-w-0 flex items-center h-8">
                    <ScrollHeader.Title className="font-serif font-semibold tracking-[-0.015em] pointer-events-none">
                      {post.title}
                    </ScrollHeader.Title>

                    <div
                      aria-hidden={headerCollapsed || undefined}
                      className={cn(
                        "absolute inset-0 flex items-center min-w-0 transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-opacity",
                        headerCollapsed
                          ? "opacity-0 -translate-y-1 pointer-events-none"
                          : "opacity-100 translate-y-0 pointer-events-auto",
                      )}
                    >
                      <Breadcrumb size="sm" maxItems={2} className="min-w-0">
                        <Breadcrumb.List className="flex-nowrap">
                          <Breadcrumb.Item className="shrink-0">
                            <Breadcrumb.Link render={<Link to="/blog" />}>
                              Khảo Cứu &amp; Blog
                            </Breadcrumb.Link>
                          </Breadcrumb.Item>
                          <Breadcrumb.Item className="min-w-0">
                            <Breadcrumb.Link
                              className="truncate"
                              render={
                                <Link
                                  to="/blog"
                                  search={{ category: post.category } as never}
                                />
                              }
                            >
                              {post.categoryName}
                            </Breadcrumb.Link>
                          </Breadcrumb.Item>
                        </Breadcrumb.List>
                      </Breadcrumb>
                    </div>
                  </div>

                  <ScrollHeader.Actions className="gap-2.5">
                    <div className="hidden md:inline-flex items-center gap-2 font-mono text-micro tabular-nums text-muted-foreground mr-1 shrink-0">
                      <span>{post.date}</span>
                      <span aria-hidden="true" className="text-border-strong">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ClockIcon className="size-3" />
                        <span>{post.readTime}</span>
                      </span>
                    </div>

                    <span
                      aria-hidden="true"
                      className="hidden md:block h-4 w-px bg-border/60 mr-0.5 shrink-0"
                    />

                    <ButtonGroup aria-label="Tác vụ bài viết">
                      {post.sourceUrl && (
                        <Button
                          variant="outline"
                          size="xs"
                          className="bg-background/55 hover:bg-background/85 border-border/60"
                          render={
                            <a href={post.sourceUrl} target="_blank" rel="noopener noreferrer" />
                          }
                        >
                          <ExternalLinkIcon className="size-3 text-primary" />
                          <span className="hidden sm:inline">Bài gốc</span>
                        </Button>
                      )}
                      <FocusModeBarButton />
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={handleCopy}
                        className="bg-background/55 hover:bg-background/85 border-border/60"
                      >
                        {copied ? (
                          <>
                            <CheckIcon className="size-3 text-bull" />
                            <span className="text-bull">Đã chép</span>
                          </>
                        ) : (
                          <>
                            <Share2Icon className="size-3" />
                            <span className="hidden sm:inline">Chia sẻ</span>
                          </>
                        )}
                      </Button>
                    </ButtonGroup>
                  </ScrollHeader.Actions>
                </div>

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-transparent overflow-hidden"
                >
                  <div
                    ref={progressBarRef}
                    className="h-full w-full origin-left will-change-transform"
                    style={{ transform: "scaleX(0)", backgroundColor: "var(--cover-accent)" }}
                  />
                </div>
              </ScrollHeader.Bar>

              <ScrollHeader.Large className="px-0 pt-4 sm:pt-5 pb-5 sm:pb-6">
                <div className="w-full max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16">
                  {/* Edge-Pushed Editorial Split: Title Left Edge <-> Cover Plate Right Edge */}
                  <div
                    className={cn(
                      "flex flex-col gap-6 lg:gap-10 xl:gap-14",
                      post.coverImage
                        ? "lg:flex-row lg:items-center lg:justify-between"
                        : "items-start text-left max-w-3xl",
                    )}
                  >
                    <motion.div
                      key={`hero-text-${slug}`}
                      initial={reduce ? false : "hidden"}
                      animate="visible"
                      variants={{
                        hidden: {},
                        visible: {
                          transition: { staggerChildren: 0.065, delayChildren: 0.04 },
                        },
                      }}
                      className={cn(
                        "w-full space-y-2.5 sm:space-y-3.5 text-left",
                        post.coverImage && "lg:max-w-[52%] xl:max-w-[660px]",
                      )}
                    >
                      <motion.div
                        variants={{
                          hidden: { opacity: 0, y: 12 },
                          visible: {
                            opacity: 1,
                            y: 0,
                            transition: { duration: 0.42, ease: EDITORIAL_EASE },
                          },
                        }}
                      >
                        <ScrollHeader.Description className="inline-flex flex-wrap items-center gap-2 text-micro font-mono font-medium uppercase tracking-[0.16em] text-muted-foreground">
                          <span
                            aria-hidden="true"
                            className="size-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: "var(--cover-accent)" }}
                          />
                          <span>{post.categoryName}</span>
                          <span className="md:hidden inline-flex items-center gap-1.5 text-muted-foreground/80">
                            <span aria-hidden="true">·</span>
                            <span>{post.readTime}</span>
                          </span>
                        </ScrollHeader.Description>
                      </motion.div>

                      <motion.div
                        variants={{
                          hidden: { opacity: 0, y: 18 },
                          visible: {
                            opacity: 1,
                            y: 0,
                            transition: { duration: 0.54, ease: EDITORIAL_EASE },
                          },
                        }}
                      >
                        <ScrollHeader.Title
                          render={<h1 />}
                          className="font-serif font-semibold text-[26px] sm:text-[32px] lg:text-[36px] xl:text-[40px] tracking-[-0.025em] leading-[1.14] text-foreground text-balance pb-0.5"
                        >
                          {post.title}
                        </ScrollHeader.Title>
                      </motion.div>

                      {post.subtitle && (
                        <motion.p
                          variants={{
                            hidden: { opacity: 0, y: 14 },
                            visible: {
                              opacity: 1,
                              y: 0,
                              transition: { duration: 0.48, ease: EDITORIAL_EASE },
                            },
                          }}
                          className="font-sans text-[14.5px] sm:text-[15.5px] text-foreground/78 leading-[1.55] tracking-[-0.01em] max-w-2xl font-normal text-pretty"
                        >
                          {post.subtitle}
                        </motion.p>
                      )}

                      <motion.div
                        variants={{
                          hidden: { opacity: 0, y: 10 },
                          visible: {
                            opacity: 1,
                            y: 0,
                            transition: { duration: 0.44, ease: EDITORIAL_EASE },
                          },
                        }}
                        className="pt-1.5 flex flex-wrap items-center gap-3"
                      >
                        <Avatar
                          size="md"
                          name={post.author.name}
                        />
                        <div className="min-w-0 text-left">
                          <div className="text-sm font-semibold text-foreground truncate">
                            {post.author.name}
                          </div>
                          <div className="text-xs text-muted-foreground truncate">
                            {post.author.role}
                          </div>
                        </div>
                      </motion.div>
                    </motion.div>

                    {post.coverImage && (
                      <motion.figure
                        key={`hero-cover-${slug}`}
                        initial={reduce ? false : { opacity: 0, x: 26, scale: 0.965 }}
                        animate={{ opacity: 1, x: 0, scale: 1 }}
                        transition={{ duration: 0.64, delay: 0.1, ease: EDITORIAL_EASE }}
                        className="group/plate relative w-full lg:w-[44%] xl:w-[540px] xl:max-w-[44%] lg:ml-auto shrink-0 space-y-2.5"
                      >
                        <div
                          aria-hidden="true"
                          className="blog-cover-halo pointer-events-none absolute -inset-8 -z-10 transition-opacity duration-500 opacity-75 dark:opacity-90 group-hover/plate:opacity-100"
                        />
                        <motion.div
                          whileHover={reduce ? undefined : { y: -3 }}
                          transition={{ type: "spring", stiffness: 260, damping: 24 }}
                        >
                          <ImageViewer.Trigger
                            src={post.coverImage}
                            alt={post.title}
                            caption={`${post.title} — ${post.author.name} · ${post.date}`}
                            radius={16}
                            className="blog-cover-plate-shadow group relative block w-full cursor-zoom-in overflow-hidden rounded-2xl border border-border/70 bg-card/50 aspect-[16/10] lg:aspect-[4/3] text-left"
                          >
                            <img
                              src={post.coverImage}
                              alt={post.title}
                              decoding="async"
                              className="size-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.035]"
                            />
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-foreground/10"
                            />
                          </ImageViewer.Trigger>
                        </motion.div>
                        <figcaption className="flex items-center justify-between gap-2 text-[10.5px] font-mono uppercase tracking-[0.14em] text-muted-foreground/85 px-0.5">
                          <span>FIG. 00 · COVER PLATE</span>
                          <span className="hidden sm:inline">Nhấn để phóng to</span>
                        </figcaption>
                      </motion.figure>
                    )}
                  </div>

                  {/* Integrated Dossier Strip */}
                  {post.stats && post.stats.length > 0 && (
                    <motion.div
                      key={`hero-dossier-${slug}`}
                      initial={reduce ? false : { opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.48, delay: 0.22, ease: EDITORIAL_EASE }}
                      className="mt-5 sm:mt-6 pt-3.5 border-t border-border/50 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-0 sm:divide-x sm:divide-border/50"
                    >
                      {post.stats.slice(0, 3).map((s, idx) => (
                        <div key={idx} className="sm:px-5 first:sm:pl-0 last:sm:pr-0 text-left">
                          <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                            {s.label}
                          </div>
                          <div className="mt-1 text-[13.5px] font-medium text-foreground tabular-nums">
                            {s.value}
                          </div>
                        </div>
                      ))}
                    </motion.div>
                  )}
                </div>
              </ScrollHeader.Large>

              {/* Body Content */}
              <div className="w-full max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 pt-5 sm:pt-6 pb-12">
                <Suspense fallback={<ArticleSkeleton />}>
                  {mounted ? (
                    <motion.div
                      key={`body-${slug}`}
                      initial={reduce ? false : { opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.46, delay: 0.14, ease: EDITORIAL_EASE }}
                    >
                      <ArticleComponent />
                    </motion.div>
                  ) : (
                    <ArticleSkeleton />
                  )}
                </Suspense>
              </div>
            </ScrollHeader>
          </ImageViewer>
        </BlogPostSurface>
      </BlogPostMetaContext.Provider>
    </BlogReaderPrefsProvider>
  );
}

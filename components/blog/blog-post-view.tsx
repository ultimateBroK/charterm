"use client";

import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties, type ReactNode, type RefObject } from "react";
import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowLeftIcon,
  BookOpenIcon,
  CheckIcon,
  ClockIcon,
  ExternalLinkIcon,
  Minimize2Icon,
  Share2Icon,
} from "lucide-react";
import { BLOG_POSTS, getBlogPostBySlug } from "@/lib/blog/posts-data";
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
import { Card } from "@/components/panelui/card";
import { ImageViewer } from "@/components/panelui/image-viewer";
import { NotFound } from "@/components/panelui/not-found";
import { ScrollHeader } from "@/components/panelui/scroll-header";
import { Spinner } from "@/components/panelui/spinner";

export const ARTICLE_LOADERS: Record<string, () => Promise<{ default: ComponentType }>> = {
  "charterm-di-chuyen-sang-rust-so-sanh-toc-do-2026": () =>
    import("./articles/charterm-rust-migration-benchmark-2026-article").then((m) => ({
      default: m.ChartermRustMigrationBenchmark2026Article,
    })),
  "fibonacci-pivot-point-logic-thuc-nghiem-va-chien-thuat-2026": () =>
    import("./articles/fibonacci-pivot-point-logic-2026-article").then((m) => ({
      default: m.FibonacciPivotPointLogic2026Article,
    })),
  "volume-profile-tpo-va-delta-giao-dich-dau-gia-thi-truong-2026": () =>
    import("./articles/volume-profile-tpo-delta-2026-article").then((m) => ({
      default: m.VolumeProfileTpoDelta2026Article,
    })),
  "chien-thuat-orderflow-ny-orb-fvg-vang-va-chi-so-my-2026": () =>
    import("./articles/ny-orb-fvg-orderflow-2026-article").then((m) => ({
      default: m.NyOrbFvgOrderflow2026Article,
    })),
  "chien-thuat-intraday-xauusd-va-us500-pass-quy-10k-2026": () =>
    import("./articles/intraday-xauusd-us500-prop-2026-article").then((m) => ({
      default: m.IntradayXauusdUs500Prop2026Article,
    })),
  "chien-thuat-khong-chi-bao-va-tuong-quan-phien-2026": () =>
    import("./articles/indicator-free-strategies-session-correlation-2026-article").then((m) => ({
      default: m.IndicatorFreeStrategiesSessionCorrelation2026Article,
    })),
  "nghien-cuu-chien-thuat-support-resistance-price-action-smc-2026": () =>
    import("./articles/sr-price-action-smc-research-2026-article").then((m) => ({
      default: m.SrPriceActionSmcResearch2026Article,
    })),
  "tinh-gian-chi-bao-don-gian-hoa-doc-thi-truong-2026": () =>
    import("./articles/tinh-gian-chi-bao-don-gian-hoa-doc-thi-truong-2026-article").then((m) => ({
      default: m.TinhGianChiBaoDonGianHoaDocThiTruong2026Article,
    })),
  "hypernova-onchain-prop-firm-luat-so-lieu-va-co-che-2026": () =>
    import("./articles/hypernova-prop-firm-article").then((m) => ({
      default: m.HypernovaPropFirmArticle,
    })),
  "equity-edge-prop-firm-luat-so-lieu-va-co-che-2026": () =>
    import("./articles/equity-edge-prop-firm-article").then((m) => ({
      default: m.EquityEdgePropFirmArticle,
    })),
  "chon-quy-prop-firm-vua-tui-tien-kiem-rau-dua-2026": () =>
    import("./articles/chon-quy-prop-firm-vua-tui-tien-kiem-rau-dua-article").then((m) => ({
      default: m.ChonQuyPropFirmVuaTuiTienKiemRauDuaArticle,
    })),
  "e8-markets-prop-firm-luat-so-lieu-va-co-che-2026": () =>
    import("./articles/e8-markets-prop-firm-article").then((m) => ({
      default: m.E8MarketsPropFirmArticle,
    })),
  "ban-do-4-quy-prop-firm-2026-gft-ftmo-the5ers-e8-markets": () =>
    import("./articles/prop-firm-4-way-2026-article").then((m) => ({
      default: m.PropFirm4Way2026Article,
    })),
  "hoc-lai-can-ban-giao-dich-vang-xauusd-tren-chart-thuc-te": () =>
    import("./articles/xauusd-fundamentals-real-chart-guide-article").then((m) => ({
      default: m.XauusdFundamentalsRealChartGuideArticle,
    })),
  "huong-dan-giao-dich-futures-tu-cfd-xauusd-sang-tradersyard-25k": () =>
    import("./articles/futures-cfd-xauusd-guide-article").then((m) => ({
      default: m.FuturesCfdXauusdGuideArticle,
    })),
  "iq-capital-prop-firm-luat-so-lieu-va-co-che-2026": () =>
    import("./articles/iq-capital-prop-firm-article").then((m) => ({
      default: m.IqCapitalPropFirmArticle,
    })),
  "so-sanh-gft-goat-funded-trader-va-tradersyard-tai-khoan-25k": () =>
    import("./articles/gft-vs-tradersyard-25k-article").then((m) => ({
      default: m.GftVsTradersyard25kArticle,
    })),
  "tradersyard-futures-prop-firm-luat-so-lieu-va-so-sanh-cfd": () =>
    import("./articles/tradersyard-futures-prop-firm-article").then((m) => ({
      default: m.TradersyardFuturesPropFirmArticle,
    })),
  "huong-dan-su-dung-va-ket-hop-chi-bao-charterm": () =>
    import("./articles/indicator-confluence-guide-article").then((m) => ({
      default: m.IndicatorConfluenceGuideArticle,
    })),
  "giai-phau-111-lenh-mt5-xauusd-hanh-trinh-giao-dich-quy": () =>
    import("./articles/mt5-prop-journey-audit-article").then((m) => ({
      default: m.Mt5PropJourneyAuditArticle,
    })),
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
        <div className="h-6 w-2/3 rounded-md bg-muted/50 dark:bg-foreground/[0.06] animate-pulse" />
        <div className="h-4 w-full rounded-md bg-muted/35 dark:bg-foreground/[0.045] animate-pulse" />
        <div className="h-4 w-5/6 rounded-md bg-muted/35 dark:bg-foreground/[0.045] animate-pulse" />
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
  return (
    <div
      ref={rootRef}
      style={coverVars}
      data-amoled-cards={prefs.surface === "obsidian" ? "true" : undefined}
      data-reader-size={prefs.fontSize}
      data-reader-font={prefs.fontFamily}
      data-reader-surface={prefs.surface}
      data-reader-focus-paragraphs={prefs.paragraphFocus ? "true" : "false"}
      data-reader-focus-mode={prefs.focusMode ? "true" : "false"}
      className="blog-typography blog-cover-theme blog-reader-surface relative flex-1 shrink-0 min-h-full w-full transition-colors duration-300"
    >
      <div
        aria-hidden="true"
        className={cn(
          "blog-focus-vignette pointer-events-none fixed inset-0 z-10 transition-opacity duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          prefs.focusMode ? "opacity-100" : "opacity-0",
        )}
      />
      {children}
    </div>
  );
}

const TOPBAR_PILL_CLASS =
  "size-8 p-0 justify-center sm:size-auto sm:h-7 sm:gap-1.5 sm:px-2.5 text-xs font-medium border-border/80 bg-card/72 dark:bg-[rgb(8_8_8/0.78)] backdrop-blur-md shadow-[var(--btn-frosted-shadow)] text-foreground/85 hover:not-disabled:bg-accent/75 dark:hover:not-disabled:bg-[rgb(20_20_20/0.88)] hover:not-disabled:border-border-strong hover:not-disabled:text-foreground";

function FocusModeBarButton() {
  const { prefs, toggleFocusMode } = useBlogReaderPrefs();
  return (
    <Button
      variant="outline"
      size="xs"
      shape="pill"
      onClick={toggleFocusMode}
      aria-pressed={prefs.focusMode}
      aria-label={prefs.focusMode ? "Hiện mục lục" : "Bật chế độ đọc"}
      className={cn(
        "hidden lg:inline-flex",
        TOPBAR_PILL_CLASS,
        prefs.focusMode &&
          "border-foreground/30 bg-foreground/[0.12] dark:bg-foreground/[0.14] text-foreground hover:not-disabled:bg-foreground/[0.18]",
      )}
    >
      {prefs.focusMode ? (
        <>
          <Minimize2Icon className="size-3.5 text-foreground" />
          <span className="hidden sm:inline">Hiện mục lục</span>
        </>
      ) : (
        <>
          <BookOpenIcon className="size-3.5 text-muted-foreground" />
          <span className="hidden sm:inline">Chế độ đọc</span>
        </>
      )}
    </Button>
  );
}

export function BlogPostView({ slug }: { slug: string }) {
  const post = getBlogPostBySlug(slug);
  const postIndex = BLOG_POSTS.findIndex((p) => p.slug === slug);
  const issueNumber = String(
    postIndex >= 0 ? BLOG_POSTS.length - postIndex : 1,
  ).padStart(2, "0");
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

              <ScrollHeader.Bar surface="blur" divider className="px-4 sm:px-6 lg:px-12 xl:px-16">
                <div className="relative z-10 w-full max-w-[1600px] mx-auto flex items-center gap-2 sm:gap-3 min-w-0">
                  <Button
                    variant="outline"
                    size="icon-xs"
                    shape="pill"
                    render={<Link to="/blog" />}
                    aria-label="Quay lại Khảo Cứu & Blog"
                    data-blog-pill=""
                    className="shrink-0 size-8 sm:size-7 border-border/80 bg-card/72 dark:bg-[rgb(8_8_8/0.78)] backdrop-blur-md shadow-[var(--btn-frosted-shadow)] text-muted-foreground hover:not-disabled:bg-accent/75 dark:hover:not-disabled:bg-[rgb(20_20_20/0.88)] hover:not-disabled:border-border-strong hover:not-disabled:text-foreground"
                  >
                    <ArrowLeftIcon className="size-3.5" />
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
                      <Breadcrumb size="sm" maxItems={2} className="min-w-0 text-muted-foreground/80">
                        <Breadcrumb.List className="flex-nowrap">
                          <Breadcrumb.Item className="shrink-0">
                            <Breadcrumb.Link render={<Link to="/blog" />}>
                              <span className="sm:hidden">Blog</span>
                              <span className="hidden sm:inline">Khảo Cứu &amp; Blog</span>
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

                    <div role="group" aria-label="Tác vụ bài viết" className="inline-flex items-center gap-1.5 shrink-0">
                      {post.sourceUrl && (
                        <Button
                          variant="outline"
                          size="xs"
                          shape="pill"
                          data-blog-pill=""
                          className={TOPBAR_PILL_CLASS}
                          render={
                            <a href={post.sourceUrl} target="_blank" rel="noopener noreferrer" />
                          }
                        >
                          <ExternalLinkIcon className="size-3.5 text-muted-foreground" />
                          <span className="hidden sm:inline">Bài gốc</span>
                        </Button>
                      )}
                      <FocusModeBarButton />
                      <Button
                        variant="outline"
                        size="xs"
                        shape="pill"
                        data-blog-pill=""
                        onClick={handleCopy}
                        aria-label={copied ? "Đã sao chép liên kết" : "Chia sẻ bài viết"}
                        className={cn(
                          TOPBAR_PILL_CLASS,
                          copied && "border-bull/45 bg-bull/12 text-bull hover:not-disabled:bg-bull/18 hover:not-disabled:text-bull",
                        )}
                      >
                        {copied ? (
                          <>
                            <CheckIcon className="size-3.5 text-bull" />
                            <span className="hidden sm:inline text-bull">Đã chép</span>
                          </>
                        ) : (
                          <>
                            <Share2Icon className="size-3.5 text-muted-foreground" />
                            <span className="hidden sm:inline">Chia sẻ</span>
                          </>
                        )}
                      </Button>
                    </div>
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

              <ScrollHeader.Large className="px-0 pt-3 sm:pt-5 pb-4 sm:pb-6">
                <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-12 xl:px-16">
                  {/* Edge-Pushed Editorial Split: Title Left Edge <-> Cover Plate Right Edge */}
                  <div
                    className={cn(
                      "flex flex-col gap-4 sm:gap-6 lg:gap-10 xl:gap-14",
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
                        <ScrollHeader.Description
                          render={<div />}
                          className="space-y-2.5 text-muted-foreground"
                        >
                          {/* Row 1: Archival Monograph Issue Stamp + Category */}
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="inline-flex items-baseline gap-1 rounded-full border px-2.5 py-0.5 backdrop-blur-sm shrink-0"
                              style={{
                                borderColor: "color-mix(in oklab, var(--cover-accent) 32%, var(--border))",
                                backgroundColor: "color-mix(in oklab, var(--cover-accent) 11%, transparent)",
                              }}
                            >
                              <span
                                className="font-serif italic text-[12px] font-semibold leading-none"
                                style={{ color: "var(--cover-accent)" }}
                              >
                                No.
                              </span>
                              <span className="font-mono text-[10.5px] font-semibold tracking-[0.06em] tabular-nums text-foreground">
                                {issueNumber}
                              </span>
                            </span>
                            <span className="text-[10.5px] sm:text-[11px] font-mono font-medium uppercase tracking-[0.16em] text-foreground/85 truncate">
                              {post.categoryName}
                            </span>
                          </div>

                          {/* Chromatic Accent Lead Rule */}
                          <div aria-hidden="true" className="flex items-center">
                            <span
                              className="h-[2px] w-9 rounded-full shrink-0"
                              style={{ backgroundColor: "var(--cover-accent)" }}
                            />
                            <span className="h-px flex-1 bg-gradient-to-r from-border-strong/75 via-border/45 to-transparent" />
                          </div>

                          {/* Row 2 (Mobile): Edge-to-Edge Date & Read-Time Ledger */}
                          <div className="md:hidden flex items-center justify-between gap-3 font-mono text-[10.5px] uppercase tracking-[0.12em] tabular-nums text-muted-foreground">
                            <span>{post.date}</span>
                            <span className="inline-flex items-center gap-1.5 shrink-0 text-foreground/80">
                              <ClockIcon
                                className="size-3 shrink-0"
                                style={{ color: "var(--cover-accent)" }}
                              />
                              <span>{post.readTime}</span>
                            </span>
                          </div>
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
                          className="font-serif font-semibold text-[25px] sm:text-[32px] lg:text-[36px] xl:text-[40px] tracking-[-0.028em] leading-[1.16] sm:leading-[1.14] text-foreground text-balance pb-0.5"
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
                          className="font-sans text-[14px] sm:text-[15.5px] text-foreground/78 leading-[1.52] sm:leading-[1.55] tracking-[-0.01em] max-w-2xl font-normal text-pretty"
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
                        className="group/plate relative w-full lg:w-[44%] xl:w-[540px] xl:max-w-[44%] lg:ml-auto shrink-0"
                      >
                        <div
                          aria-hidden="true"
                          className="blog-cover-halo pointer-events-none absolute -inset-6 sm:-inset-10 -z-10 transition-opacity duration-500 opacity-75 dark:opacity-90 group-hover/plate:opacity-100"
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
                            className="blog-cover-plate-shadow group relative block w-full cursor-zoom-in overflow-hidden rounded-2xl border border-border/70 bg-card/50 dark:bg-black/65 aspect-[16/9] sm:aspect-[16/10] lg:aspect-[4/3] text-left"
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
                      </motion.figure>
                    )}
                  </div>

                  {/* Integrated Dossier Strip */}
                  {post.stats && post.stats.length > 0 && (() => {
                    const stats = post.stats.slice(0, 3);
                    return (
                      <motion.div
                        key={`hero-dossier-${slug}`}
                        initial={reduce ? false : { opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.48, delay: 0.22, ease: EDITORIAL_EASE }}
                        className="mt-4 sm:mt-6 pt-3 sm:pt-3.5 border-t border-border/50 grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-0 sm:divide-x sm:divide-border/50"
                      >
                        {stats.map((s, idx) => (
                          <div
                            key={idx}
                            className={cn(
                              "rounded-xl border border-border/60 bg-card/55 dark:bg-[rgb(8_8_8/0.76)] px-3 py-2.5 sm:rounded-none sm:border-0 sm:bg-transparent dark:sm:bg-transparent sm:py-0 sm:px-5 first:sm:pl-0 last:sm:pr-0 text-left",
                              stats.length === 3 && idx === 2 && "col-span-2 sm:col-span-1",
                            )}
                          >
                            <div className="text-micro font-mono uppercase tracking-[0.12em] sm:tracking-[0.14em] text-muted-foreground">
                              {s.label}
                            </div>
                            <div className="mt-0.5 sm:mt-1 text-[13px] sm:text-[13.5px] font-medium text-foreground tabular-nums leading-snug">
                              {s.value}
                            </div>
                          </div>
                        ))}
                      </motion.div>
                    );
                  })()}
                </div>
              </ScrollHeader.Large>

              {/* Body Content */}
              <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-12 xl:px-16 pt-4 sm:pt-6 pb-24 lg:pb-12">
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

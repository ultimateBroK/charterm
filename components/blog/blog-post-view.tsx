"use client";

import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeftIcon,
  CheckIcon,
  ClockIcon,
  ExternalLinkIcon,
  Share2Icon,
} from "lucide-react";
import { getBlogPostBySlug } from "@/lib/blog/posts-data";
import { deskToast } from "@/lib/ui/toaster";
import { getBlogCategoryBadgeVariant } from "./hub/blog-categories";
import { BlogPostMetaContext, BlogReaderPrefsProvider } from "./blog-reader-context";
import { Avatar } from "@/components/panelui/avatar";
import { Badge } from "@/components/panelui/badge";
import { Breadcrumb } from "@/components/panelui/breadcrumb";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Card } from "@/components/panelui/card";
import { ImageViewer } from "@/components/panelui/image-viewer";
import { NotFound } from "@/components/panelui/not-found";
import { ScrollHeader } from "@/components/panelui/scroll-header";
import { Spinner } from "@/components/panelui/spinner";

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

export function BlogPostView({ slug }: { slug: string }) {
  const post = getBlogPostBySlug(slug);
  const [copied, setCopied] = useState(false);
  const [isImageOpen, setIsImageOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [scrollerEl, setScrollerEl] = useState<HTMLElement | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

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
  }, [slug]);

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

  return (
    <BlogReaderPrefsProvider>
      <BlogPostMetaContext.Provider value={{ post, scrollerEl }}>
        <div ref={rootRef} className="relative min-h-full w-full">
          <ImageViewer
            open={isImageOpen}
            onOpenChange={setIsImageOpen}
            closeLabel="Đóng trình xem ảnh"
          >
            <ScrollHeader scrollRef={scrollerEl ?? undefined} barHeight={48} threshold={0.85}>
            <ScrollHeader.Cover src={post.coverImage} alt="" scrim={false}>
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-b from-background/82 via-background/92 to-background backdrop-blur-xl"
              />
            </ScrollHeader.Cover>

            <ScrollHeader.Bar surface="blur" divider>
              <Button
                variant="ghost"
                size="icon-xs"
                render={<Link to="/blog" />}
                aria-label="Quay lại Khảo Cứu & Blog"
              >
                <ArrowLeftIcon className="size-4" />
              </Button>
              <ScrollHeader.Title>{post.title}</ScrollHeader.Title>
              <ScrollHeader.Actions>
                <ButtonGroup aria-label="Tác vụ bài viết">
                  {post.sourceUrl && (
                    <Button
                      variant="outline"
                      size="xs"
                      render={
                        <a href={post.sourceUrl} target="_blank" rel="noopener noreferrer" />
                      }
                    >
                      <ExternalLinkIcon className="size-3 text-primary" />
                      <span className="hidden sm:inline">Bài gốc</span>
                    </Button>
                  )}
                  <Button variant="outline" size="xs" onClick={handleCopy}>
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
            </ScrollHeader.Bar>

            <ScrollHeader.Large className="px-0 pb-7 pt-2">
              <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 space-y-5">
                <Breadcrumb size="sm" maxItems={3}>
                  <Breadcrumb.List>
                    <Breadcrumb.Item>
                      <Breadcrumb.Link render={<Link to="/blog" />}>
                        Khảo Cứu &amp; Blog
                      </Breadcrumb.Link>
                    </Breadcrumb.Item>
                    <Breadcrumb.Item>
                      <Breadcrumb.Link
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
                    <Breadcrumb.Item>
                      <Breadcrumb.Page>{post.title}</Breadcrumb.Page>
                    </Breadcrumb.Item>
                  </Breadcrumb.List>
                </Breadcrumb>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
                  <div className={post.coverImage ? "lg:col-span-8 space-y-4" : "lg:col-span-12 space-y-4"}>
                    <ScrollHeader.Description className="flex flex-wrap items-center gap-2">
                      <Badge variant={getBlogCategoryBadgeVariant(post.category)} size="sm" className="font-mono">
                        {post.categoryName}
                      </Badge>
                      <span className="inline-flex items-center gap-1 font-mono text-caption tabular-nums text-muted-foreground">
                        <ClockIcon className="size-3 text-primary" />
                        {post.readTime}
                      </span>
                      <span className="font-mono text-caption tabular-nums text-muted-foreground">
                        · {post.date}
                      </span>
                    </ScrollHeader.Description>

                    <ScrollHeader.Title
                      render={<h1 />}
                      className="text-2xl sm:text-3xl lg:text-[36px] font-bold tracking-tight leading-[1.16] text-balance"
                    >
                      {post.title}
                    </ScrollHeader.Title>

                    {post.subtitle && (
                      <p className="pl-3.5 border-l-2 border-primary/60 text-sm sm:text-base text-muted-foreground leading-relaxed font-serif italic max-w-3xl text-pretty">
                        {post.subtitle}
                      </p>
                    )}

                    {post.stats && post.stats.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {post.stats.slice(0, 3).map((s, idx) => (
                          <Badge
                            key={idx}
                            variant="outline"
                            size="sm"
                            className="font-mono tabular-nums bg-card/85 gap-1.5 backdrop-blur-sm"
                          >
                            <span className="text-muted-foreground font-normal">{s.label}:</span>
                            <span className="font-semibold text-foreground">{s.value}</span>
                          </Badge>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar
                          size="md"
                          name={post.author.name}
                          fallback={<span aria-hidden="true">{post.author.avatar}</span>}
                        />
                        <div className="min-w-0">
                          <div className="text-caption font-semibold text-foreground truncate">
                            {post.author.name}
                          </div>
                          <div className="text-micro text-muted-foreground truncate">
                            {post.author.role}
                          </div>
                        </div>
                      </div>

                      {post.tags.length > 0 && (
                        <div className="hidden sm:flex flex-wrap items-center gap-1.5">
                          {post.tags.slice(0, 3).map((tag) => (
                            <Badge key={tag} variant="outline" size="sm" className="font-mono bg-card/75">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {post.coverImage && (
                    <div className="lg:col-span-4">
                      <ImageViewer.Trigger
                        src={post.coverImage}
                        alt={post.title}
                        caption={`${post.title} — ${post.author.name} · ${post.date}`}
                        radius={12}
                        className="group relative block w-full cursor-zoom-in overflow-hidden rounded-xl border border-border bg-card/90 aspect-[16/10] text-left"
                      >
                        <img
                          src={post.coverImage}
                          alt={post.title}
                          decoding="async"
                          className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                        />
                      </ImageViewer.Trigger>
                    </div>
                  )}
                </div>
              </div>
            </ScrollHeader.Large>

            {/* Body Content */}
            <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-6 pb-16">
              <Suspense fallback={<ArticleSkeleton />}>
                {mounted ? <ArticleComponent /> : <ArticleSkeleton />}
              </Suspense>
            </div>
          </ScrollHeader>
          </ImageViewer>
        </div>
      </BlogPostMetaContext.Provider>
    </BlogReaderPrefsProvider>
  );
}

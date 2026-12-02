"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import {
  CheckIcon,
  LayoutGridIcon,
  ListIcon,
  NewspaperIcon,
  SearchIcon,
  Share2Icon,
  XIcon,
} from "lucide-react";
import {
  BLOG_POSTS,
  filterBlogPosts,
  getPopularBlogTags,
  parseReadMinutes,
  sortBlogPosts,
  type BlogPost,
  type BlogPostCategory,
  type BlogSortOption,
} from "@/lib/blog/posts-data";
import { cn } from "@/lib/utils";
import { deskToast } from "@/lib/ui/toaster";
import {
  BLOG_CATEGORIES,
  getBlogCategoryTextClass,
  VALID_BLOG_CATEGORIES,
} from "./hub/blog-categories";
import { BlogMasthead } from "./hub/blog-masthead";
import { BlogSpotlight } from "./hub/blog-spotlight";
import { BlogCommandSearch } from "./hub/blog-command-search";
import { Alert } from "@/components/panelui/alert";
import { Button } from "@/components/panelui/button";
import { Chip } from "@/components/panelui/chip";
import { Frame } from "@/components/panelui/frame";
import { Input } from "@/components/panelui/input";
import { Pagination } from "@/components/panelui/pagination";
import { Select } from "@/components/panelui/select";
import { Tabs } from "@/components/panelui/tabs";
import { Tooltip } from "@/components/panelui/tooltip";

type HubViewMode = "editorial" | "grid" | "index";

const PAGE_SIZE = 9;
const HUB_EASE = [0.22, 1, 0.36, 1] as const;

const SORT_OPTIONS: { value: BlogSortOption; label: string; description: string }[] = [
  { value: "featured", label: "Tiêu điểm", description: "Ưu tiên bài nổi bật" },
  { value: "newest", label: "Mới nhất", description: "Theo ngày xuất bản" },
  { value: "shortest", label: "Đọc nhanh", description: "Thời lượng ngắn trước" },
  { value: "deepest", label: "Chuyên sâu", description: "Bài nghiên cứu dài trước" },
];

export function BlogHubPage() {
  const location = useLocation();
  const reduce = useReducedMotion();

  const initialCategory = useMemo<BlogPostCategory | "all">(() => {
    const param = new URLSearchParams(location.searchStr || "").get("category");
    if (param && VALID_BLOG_CATEGORIES.has(param as BlogPostCategory)) {
      return param as BlogPostCategory;
    }
    return "all";
  }, [location.searchStr]);

  const [selectedCategory, setSelectedCategory] = useState<BlogPostCategory | "all">(
    initialCategory,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<BlogSortOption>("featured");
  const [viewMode, setViewMode] = useState<HubViewMode>("editorial");
  const [page, setPage] = useState(1);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const articlesSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelectedCategory(initialCategory);
    setPage(1);
  }, [initialCategory]);

  // Global "/" shortcut opens the split-preview Blog Command dialog when not typing in an input
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      setCommandOpen(true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: BLOG_POSTS.length };
    for (const post of BLOG_POSTS) {
      counts[post.category] = (counts[post.category] ?? 0) + 1;
    }
    return counts;
  }, []);

  const totalReadMinutes = useMemo(
    () => BLOG_POSTS.reduce((acc, post) => acc + parseReadMinutes(post.readTime), 0),
    [],
  );

  const popularTags = useMemo(() => getPopularBlogTags(BLOG_POSTS, 8), []);

  const bannerPosts = useMemo(() => {
    const featured = BLOG_POSTS.filter((p) => p.featured);
    return featured.length > 0 ? featured : BLOG_POSTS.slice(0, 5);
  }, []);

  const filteredPosts = useMemo(() => {
    const base = filterBlogPosts(BLOG_POSTS, selectedCategory, searchQuery);
    const tagged = activeTag
      ? base.filter((p) => p.tags.some((t) => t.toLowerCase() === activeTag.toLowerCase()))
      : base;
    return sortBlogPosts(tagged, sortBy);
  }, [selectedCategory, searchQuery, activeTag, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredPosts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pagedPosts = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredPosts.slice(start, start + PAGE_SIZE);
  }, [filteredPosts, safePage]);

  const scrollToCollection = useCallback(() => {
    if (!articlesSectionRef.current || typeof document === "undefined") return;
    const mainEl = document.querySelector("main");
    if (mainEl && mainEl.scrollHeight > mainEl.clientHeight) {
      const mainRect = mainEl.getBoundingClientRect();
      const targetRect = articlesSectionRef.current.getBoundingClientRect();
      const top = mainEl.scrollTop + (targetRect.top - mainRect.top) - 8;
      mainEl.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
  }, []);

  const handleSelectCategory = (catId: BlogPostCategory | "all") => {
    setSelectedCategory(catId);
    setPage(1);
    scrollToCollection();
  };

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    scrollToCollection();
  };

  const handleResetFilters = () => {
    setSelectedCategory("all");
    setSearchQuery("");
    setActiveTag(null);
    setSortBy("featured");
    setPage(1);
  };

  const handleCopyLink = (post: BlogPost, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const url = `${globalThis.location.origin}/blog/${post.slug}`;
    navigator.clipboard.writeText(url);
    setCopiedSlug(post.slug);
    deskToast.success("Đã sao chép liên kết bài viết", {
      description: post.title,
      duration: 2400,
    });
    setTimeout(() => setCopiedSlug(null), 2000);
  };

  const showSpotlight =
    selectedCategory === "all" && searchQuery.trim() === "" && activeTag === null;

  const renderCopyAction = (post: BlogPost) => {
    const isCopied = copiedSlug === post.slug;
    return (
      <Tooltip>
        <Tooltip.Trigger
          render={
            <button
              type="button"
              onClick={(e) => handleCopyLink(post, e)}
              aria-label={`Sao chép liên kết ${post.title}`}
              className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground/75 opacity-80 group-hover:opacity-100 hover:text-foreground hover:bg-muted/50 transition-colors cursor-pointer shrink-0"
            />
          }
        >
          {isCopied ? (
            <CheckIcon className="size-3.5 text-bull" />
          ) : (
            <Share2Icon className="size-3.5" />
          )}
        </Tooltip.Trigger>
        <Tooltip.Content>Sao chép liên kết</Tooltip.Content>
      </Tooltip>
    );
  };

  const renderStandardCard = (post: BlogPost, idx = 0) => {
    return (
      <motion.article
        key={post.slug}
        initial={reduce ? false : { opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: "some" }}
        transition={{
          duration: 0.38,
          delay: Math.min((idx % 3) * 0.045, 0.14),
          ease: HUB_EASE,
        }}
        className="group flex flex-col justify-between gap-2.5 pb-4 border-b border-border-subtle"
      >
        <Link
          to="/blog/$slug"
          params={{ slug: post.slug }}
          className="flex flex-col gap-2.5 flex-1"
        >
          {post.coverImage && (
            <div className="aspect-[16/9] w-full overflow-hidden rounded-xl border border-border-subtle bg-muted/20">
              <img
                src={post.coverImage}
                alt={post.title}
                loading="lazy"
                decoding="async"
                className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.025]"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-micro font-mono tabular-nums text-muted-foreground">
              <span className={cn("truncate", getBlogCategoryTextClass(post.category))}>
                {post.categoryName}
              </span>
              <span className="shrink-0">{post.readTime}</span>
            </div>

            <h3 className="font-serif font-medium text-[17.5px] sm:text-[18.5px] leading-[1.26] py-0.5 tracking-[-0.015em] text-foreground group-hover:text-primary transition-colors line-clamp-2">
              {post.title}
            </h3>

            <p className="text-[13px] text-muted-foreground leading-[1.56] line-clamp-2">
              {post.excerpt}
            </p>
          </div>
        </Link>

        <div className="flex items-center justify-between gap-2 pt-0.5 text-micro font-mono tabular-nums text-muted-foreground">
          <span className="truncate">
            {post.author.name} · {post.date}
          </span>
          {renderCopyAction(post)}
        </div>
      </motion.article>
    );
  };

  const renderLeadEditorialCard = (post: BlogPost) => {
    return (
      <motion.article
        key={post.slug}
        initial={reduce ? false : { opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: "some" }}
        transition={{ duration: 0.4, ease: HUB_EASE }}
        className="group md:col-span-2 lg:col-span-3 grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-6 pb-4 border-b border-border items-center"
      >
        {post.coverImage && (
          <Link
            to="/blog/$slug"
            params={{ slug: post.slug }}
            className="md:col-span-4 aspect-[16/9] max-h-[192px] w-full overflow-hidden rounded-xl border border-border-subtle bg-muted/20"
          >
            <img
              src={post.coverImage}
              alt={post.title}
              loading="lazy"
              decoding="async"
              className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
            />
          </Link>
        )}

        <div
          className={cn(
            "flex flex-col justify-between gap-3",
            post.coverImage ? "md:col-span-8" : "md:col-span-12",
          )}
        >
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-micro font-mono tabular-nums text-muted-foreground">
              <span
                className={cn(
                  "uppercase tracking-[0.12em] font-medium",
                  getBlogCategoryTextClass(post.category),
                )}
              >
                {post.categoryName}
              </span>
              <span aria-hidden="true">·</span>
              <span>{post.readTime}</span>
              <span aria-hidden="true">·</span>
              <span>{post.date}</span>
            </div>

            <Link to="/blog/$slug" params={{ slug: post.slug }} className="block">
              <h3 className="font-serif font-medium text-xl sm:text-[22px] tracking-[-0.02em] leading-[1.24] py-0.5 text-foreground group-hover:text-primary transition-colors line-clamp-2">
                {post.title}
              </h3>
            </Link>

            <p className="text-[13.5px] text-muted-foreground leading-[1.58] line-clamp-2 max-w-[66ch]">
              {post.excerpt}
            </p>

            {post.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {post.tags.slice(0, 3).map((tag) => {
                  const isTagSelected = activeTag?.toLowerCase() === tag.toLowerCase();
                  return (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={isTagSelected}
                      onClick={() => {
                        setActiveTag(isTagSelected ? null : tag);
                        setPage(1);
                      }}
                      className={cn(
                        "rounded-lg border px-2 py-0.5 font-mono text-[10.5px] transition-colors cursor-pointer",
                        isTagSelected
                          ? "border-primary text-primary bg-primary/10"
                          : "border-border-subtle text-muted-foreground hover:text-foreground hover:border-border-strong",
                      )}
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-border-subtle text-micro font-mono tabular-nums text-muted-foreground">
            <span className="truncate">
              {post.author.name} · {post.date}
            </span>
            {renderCopyAction(post)}
          </div>
        </div>
      </motion.article>
    );
  };

  return (
    <div className="blog-typography relative min-h-full w-full bg-background pb-16">
      <BlogMasthead
        totalPosts={BLOG_POSTS.length}
        filteredCount={filteredPosts.length}
        totalReadMinutes={totalReadMinutes}
        categoryCounts={categoryCounts}
        onOpenCommand={() => setCommandOpen(true)}
        featuredPost={bannerPosts[0]}
        onSelectCategory={handleSelectCategory}
      >
        {showSpotlight && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-5 sm:pt-7 pb-5 sm:pb-7">
            <BlogSpotlight posts={bannerPosts} />
          </div>
        )}
      </BlogMasthead>

      {/* Slim Sticky Editorial Filter Bar */}
      <div
        ref={articlesSectionRef}
        className={cn(
          "sticky top-0 z-20 bg-background/92 backdrop-blur-md border-y border-border-subtle",
          !showSpotlight && "mt-1.5",
        )}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2 py-1.5">
            <div className="flex items-center gap-4 overflow-x-auto scrollbar-none">
              {BLOG_CATEGORIES.map((cat) => {
                const count = categoryCounts[cat.id] ?? 0;
                if (cat.id !== "all" && count === 0) return null;
                const isSelected = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectCategory(cat.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 py-2 text-caption whitespace-nowrap border-b-2 -mb-px transition-colors cursor-pointer shrink-0",
                      isSelected
                        ? "border-foreground text-foreground font-medium"
                        : "border-transparent text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span>{cat.label}</span>
                    <span className="font-mono text-micro tabular-nums opacity-65">{count}</span>
                  </button>
                );
              })}

              {activeTag && (
                <div className="shrink-0 py-1">
                  <Chip
                    size="sm"
                    color="primary"
                    onRemove={() => {
                      setActiveTag(null);
                      setPage(1);
                    }}
                  >
                    #{activeTag}
                  </Chip>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between xl:justify-end gap-2 shrink-0">
              <div className="w-full sm:w-48 xl:w-52">
                <Input.Group size="sm">
                  <Input.Addon>
                    <SearchIcon className="size-3.5" />
                  </Input.Addon>
                  <Input
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Lọc tiêu đề, thẻ, tác giả..."
                    aria-label="Tìm kiếm bài viết"
                  />
                  {searchQuery && (
                    <Input.Addon align="end">
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          setPage(1);
                        }}
                        aria-label="Xóa tìm kiếm"
                        className="text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <XIcon className="size-3.5" />
                      </button>
                    </Input.Addon>
                  )}
                </Input.Group>
              </div>

              <div className="w-32 sm:w-36 shrink-0">
                <Select
                  items={SORT_OPTIONS}
                  value={sortBy}
                  onValueChange={(next) => {
                    if (next) {
                      setSortBy(next as BlogSortOption);
                      setPage(1);
                    }
                  }}
                >
                  <Select.Trigger size="sm" aria-label="Sắp xếp bài viết">
                    <Select.Value placeholder="Sắp xếp" />
                  </Select.Trigger>
                  <Select.Content>
                    {SORT_OPTIONS.map((opt) => (
                      <Select.Item
                        key={opt.value}
                        value={opt.value}
                        description={opt.description}
                      >
                        {opt.label}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>

              <Tabs
                variant="segmented"
                value={viewMode}
                onValueChange={(next) => {
                  if (next) setViewMode(next as HubViewMode);
                }}
              >
                <Tabs.List aria-label="Chế độ hiển thị bài viết">
                  <Tabs.Trigger value="editorial">
                    <NewspaperIcon className="size-3.5" />
                    <span>Tạp chí</span>
                  </Tabs.Trigger>
                  <Tabs.Trigger value="grid">
                    <LayoutGridIcon className="size-3.5" />
                    <span>Lưới</span>
                  </Tabs.Trigger>
                  <Tabs.Trigger value="index">
                    <ListIcon className="size-3.5" />
                    <span>Danh mục</span>
                    <Tabs.Badge>{filteredPosts.length}</Tabs.Badge>
                  </Tabs.Trigger>
                </Tabs.List>
              </Tabs>
            </div>
          </div>
        </div>
      </div>

      {/* Main Article Archive */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-3.5 space-y-4 pb-10">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 pb-2.5 border-b border-border-subtle">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-micro font-mono font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Lưu trữ chuyên khảo
            </h2>
            <span className="text-micro font-mono tabular-nums text-muted-foreground/80">
              {filteredPosts.length} bài viết
            </span>
          </div>

          {popularTags.length > 0 && (
            <div className="hidden lg:flex items-center gap-1.5 flex-wrap">
              {popularTags.map(({ tag }) => {
                const isSelected = activeTag?.toLowerCase() === tag.toLowerCase();
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setActiveTag(isSelected ? null : tag);
                      setPage(1);
                    }}
                    className={cn(
                      "rounded-lg border px-2 py-0.5 font-mono text-[11px] transition-colors cursor-pointer",
                      isSelected
                        ? "border-primary text-primary bg-primary/10"
                        : "border-border-subtle text-muted-foreground hover:text-foreground hover:border-border-strong",
                    )}
                  >
                    #{tag}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {pagedPosts.length > 0 ? (
          <>
            <motion.div
              key={`${viewMode}-${selectedCategory}-${safePage}`}
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: HUB_EASE }}
            >
              {viewMode === "editorial" && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5">
                  {pagedPosts.map((post, idx) =>
                    !showSpotlight && safePage === 1 && idx === 0 && pagedPosts.length >= 3
                      ? renderLeadEditorialCard(post)
                      : renderStandardCard(post, idx),
                  )}
                </div>
              )}

              {viewMode === "grid" && (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-5">
                  {pagedPosts.map((post, idx) => renderStandardCard(post, idx))}
                </div>
              )}

              {viewMode === "index" && (
                <Frame>
                  <Frame.Header>
                    <Frame.Title className="font-mono text-xs uppercase tracking-wider">
                      Danh mục khảo cứu
                    </Frame.Title>
                    <Frame.Action className="font-mono text-xs tabular-nums">
                      {filteredPosts.length} bài viết
                    </Frame.Action>
                  </Frame.Header>
                  <Frame.Panel>
                    {pagedPosts.map((post, idx) => {
                      const rowNumber = String((safePage - 1) * PAGE_SIZE + idx + 1).padStart(2, "0");
                      return (
                        <Frame.Row
                          key={post.slug}
                          chevron
                          render={<Link to="/blog/$slug" params={{ slug: post.slug }} />}
                        >
                          <Frame.Content>
                            <Frame.Title className="font-serif font-medium text-[15.5px] tracking-[-0.012em]">
                              <span className="mr-2.5 font-mono text-micro tabular-nums text-muted-foreground">
                                {rowNumber}
                              </span>
                              <span>{post.title}</span>
                            </Frame.Title>
                            <Frame.Description className="leading-[1.55]">
                              {post.excerpt}
                            </Frame.Description>
                          </Frame.Content>
                          <Frame.Actions className="hidden sm:flex">
                            <span
                              className={cn(
                                "text-micro font-mono",
                                getBlogCategoryTextClass(post.category),
                              )}
                            >
                              {post.categoryName}
                            </span>
                            <span className="text-micro font-mono tabular-nums text-muted-foreground">
                              {post.date}
                            </span>
                            <span className="text-micro font-mono tabular-nums text-muted-foreground">
                              · {post.readTime}
                            </span>
                          </Frame.Actions>
                        </Frame.Row>
                      );
                    })}
                  </Frame.Panel>
                </Frame>
              )}
            </motion.div>

            {totalPages > 1 && (
              <div className="pt-4 border-t border-border-subtle">
                <Pagination
                  count={totalPages}
                  page={safePage}
                  onPageChange={handlePageChange}
                  aria-label="Phân trang bài viết"
                >
                  <Pagination.Status
                    page={safePage}
                    pageSize={PAGE_SIZE}
                    total={filteredPosts.length}
                  />
                </Pagination>
              </div>
            )}
          </>
        ) : (
          <Alert tone="neutral">
            <Alert.Icon />
            <Alert.Title>Không tìm thấy bài viết phù hợp</Alert.Title>
            <Alert.Description>
              Không có bài viết nào khớp với bộ lọc hoặc từ khóa hiện tại.
            </Alert.Description>
            <Alert.Actions>
              <Button variant="outline" size="sm" onClick={handleResetFilters}>
                Đặt lại bộ lọc
              </Button>
            </Alert.Actions>
          </Alert>
        )}
      </div>

      <BlogCommandSearch open={commandOpen} onOpenChange={setCommandOpen} />
    </div>
  );
}

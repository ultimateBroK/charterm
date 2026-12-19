"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import {
  CheckIcon,
  LayoutGridIcon,
  ListIcon,
  RotateCcwIcon,
  SearchIcon,
  Share2Icon,
  XIcon,
} from "lucide-react";
import {
  BLOG_POSTS,
  filterBlogPosts,
  getPopularBlogTags,
  parseReadMinutes,
  resolveBlogCategory,
  sortBlogPosts,
  type BlogPost,
  type BlogPostCategory,
  type BlogSortOption,
} from "@/lib/blog/posts-data";
import { cn } from "@/lib/utils";
import { useActiveScrollIntoView } from "@/hooks/use-active-scroll-into-view";
import { deskToast } from "@/lib/ui/toaster";
import {
  BLOG_CATEGORIES,
  getBlogCategoryTextClass,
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

type HubViewMode = "grid" | "index";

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
    return resolveBlogCategory(param);
  }, [location.searchStr]);

  const [selectedCategory, setSelectedCategory] = useState<BlogPostCategory | "all">(
    initialCategory,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<BlogSortOption>("featured");
  const [viewMode, setViewMode] = useState<HubViewMode>("grid");
  const [page, setPage] = useState(1);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const articlesSectionRef = useRef<HTMLDivElement>(null);
  const categoryStripRef = useRef<HTMLDivElement>(null);
  const tagStripRef = useRef<HTMLDivElement>(null);

  useActiveScrollIntoView(categoryStripRef, {
    activeSelector: '[aria-pressed="true"]',
    axis: "horizontal",
    align: "center",
  });
  useActiveScrollIntoView(tagStripRef, {
    activeSelector: '[aria-pressed="true"]',
    axis: "horizontal",
    align: "center",
  });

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

  const categoryPosts = useMemo(
    () =>
      selectedCategory === "all"
        ? BLOG_POSTS
        : BLOG_POSTS.filter((p) => p.category === selectedCategory),
    [selectedCategory],
  );

  const popularTags = useMemo(() => getPopularBlogTags(categoryPosts, 5), [categoryPosts]);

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

  const scrollToCollection = useCallback((options?: { onlyIfOutOfView?: boolean }) => {
    if (typeof document === "undefined" || typeof requestAnimationFrame === "undefined") return;
    requestAnimationFrame(() => {
      if (!articlesSectionRef.current) return;
      const mainEl = document.querySelector("main");
      if (mainEl && mainEl.scrollHeight > mainEl.clientHeight) {
        const mainRect = mainEl.getBoundingClientRect();
        const targetRect = articlesSectionRef.current.getBoundingClientRect();
        if (options?.onlyIfOutOfView) {
          const isInComfortZone =
            targetRect.top >= mainRect.top - 4 &&
            targetRect.top <= mainRect.top + mainEl.clientHeight * 0.55;
          if (isInComfortZone) return;
        }
        const top = mainEl.scrollTop + (targetRect.top - mainRect.top) - 8;
        mainEl.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      }
    });
  }, []);

  const handleSelectCategory = (catId: BlogPostCategory | "all") => {
    setSelectedCategory(catId);
    if (activeTag) {
      const targetPool =
        catId === "all" ? BLOG_POSTS : BLOG_POSTS.filter((p) => p.category === catId);
      const tagExistsInTarget = targetPool.some((p) =>
        p.tags.some((t) => t.toLowerCase() === activeTag.toLowerCase()),
      );
      if (!tagExistsInTarget) {
        setActiveTag(null);
      }
    }
    setPage(1);
    scrollToCollection({ onlyIfOutOfView: true });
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

  const hasActiveFilters =
    selectedCategory !== "all" ||
    searchQuery.trim() !== "" ||
    activeTag !== null ||
    sortBy !== "featured";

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
              className="inline-flex size-8 sm:size-7 items-center justify-center rounded-md text-muted-foreground/75 opacity-80 group-hover:opacity-100 hover:text-foreground hover:bg-muted/50 transition-colors cursor-pointer shrink-0"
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
        data-slot="blog-card"
        initial={reduce ? false : { opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: "some" }}
        transition={{
          duration: 0.38,
          delay: Math.min((idx % 3) * 0.045, 0.14),
          ease: HUB_EASE,
        }}
        className="group flex flex-col justify-between gap-2.5 rounded-2xl border border-border-subtle bg-card/70 p-3 sm:p-3.5 transition-colors hover:border-border-strong"
      >
        <Link
          to="/blog/$slug"
          params={{ slug: post.slug }}
          className="flex flex-col gap-2.5 flex-1"
        >
          {post.coverImage && (
            <div className="aspect-[16/9] w-full overflow-hidden rounded-xl border border-border-subtle bg-muted/20 dark:bg-black/65">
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

  return (
    <div
      data-amoled-cards="true"
      className="blog-typography relative min-h-full w-full bg-background pb-16"
    >
      <BlogMasthead
        totalPosts={BLOG_POSTS.length}
        filteredCount={filteredPosts.length}
        totalReadMinutes={totalReadMinutes}
        categoryCounts={categoryCounts}
        onOpenCommand={() => setCommandOpen(true)}
        featuredPost={bannerPosts[0]}
        onSelectCategory={handleSelectCategory}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-2 sm:pt-5 lg:pt-7 pb-4 sm:pb-7">
          <BlogSpotlight posts={bannerPosts} />
        </div>
      </BlogMasthead>

      {/* Slim Sticky Editorial Filter Bar */}
      <div
        ref={articlesSectionRef}
        data-slot="blog-filter-bar"
        className="md:sticky md:top-0 z-20 bg-background/84 backdrop-blur-xl backdrop-saturate-150 border-y border-border-subtle"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2 py-1.5">
            <div
              ref={categoryStripRef}
              className="-mx-4 px-4 sm:mx-0 sm:px-0 flex items-center gap-4 overflow-x-auto scrollbar-none"
            >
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
                      "inline-flex items-center gap-1.5 py-2.5 sm:py-2 text-caption whitespace-nowrap border-b-2 -mb-px transition-colors cursor-pointer shrink-0",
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
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between xl:justify-end gap-2 shrink-0 pb-1 sm:pb-0">
              <div className="w-full sm:w-52 lg:w-56">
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
                    placeholder="Tìm tiêu đề, tác giả, thẻ..."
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

              <div className="flex items-center justify-between gap-2 w-full sm:w-auto">
                <div className="flex-1 sm:flex-initial sm:w-36 shrink-0">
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
                    <Tabs.Trigger value="grid">
                      <LayoutGridIcon className="size-3.5" />
                      <span>Lưới</span>
                    </Tabs.Trigger>
                    <Tabs.Trigger value="index">
                      <ListIcon className="size-3.5" />
                      <span>Danh mục</span>
                    </Tabs.Trigger>
                  </Tabs.List>
                </Tabs>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Article Archive */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-3.5 space-y-4 pb-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-border-subtle">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-micro font-mono tabular-nums text-muted-foreground">
              {hasActiveFilters
                ? `${filteredPosts.length} / ${BLOG_POSTS.length} chuyên khảo`
                : `${BLOG_POSTS.length} chuyên khảo`}
            </span>

            {activeTag && (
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
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-micro font-mono text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
              >
                <RotateCcwIcon className="size-3" />
                <span>Đặt lại</span>
              </button>
            )}
          </div>

          {popularTags.length > 0 && (
            <div
              ref={tagStripRef}
              className="flex items-center gap-1.5 overflow-x-auto scrollbar-none max-w-full py-0.5"
            >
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
                      "shrink-0 rounded-full border px-3 py-1 sm:px-2.5 sm:py-0.5 font-mono text-[11px] shadow-[var(--btn-frosted-shadow)] transition-colors cursor-pointer",
                      isSelected
                        ? "border-primary/60 text-primary bg-primary/12"
                        : "border-border bg-card/75 dark:bg-[rgb(8_8_8/0.86)] text-muted-foreground hover:text-foreground hover:bg-accent/75 dark:hover:bg-[rgb(20_20_20/0.92)] hover:border-border-strong",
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
              key={`${viewMode}-${selectedCategory}-${activeTag ?? ""}-${sortBy}-${safePage}`}
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: HUB_EASE }}
            >
              {viewMode === "grid" && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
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
                            <div className="flex sm:hidden flex-wrap items-center gap-x-1.5 gap-y-0.5 pt-1 text-micro font-mono tabular-nums text-muted-foreground">
                              <span className={getBlogCategoryTextClass(post.category)}>
                                {post.categoryName}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{post.date}</span>
                              <span aria-hidden="true">·</span>
                              <span>{post.readTime}</span>
                            </div>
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

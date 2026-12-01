"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import {
  ArrowRightIcon,
  CheckIcon,
  ClockIcon,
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
import { deskToast } from "@/lib/ui/toaster";
import {
  BLOG_CATEGORIES,
  getBlogCategoryBadgeVariant,
  VALID_BLOG_CATEGORIES,
} from "./hub/blog-categories";
import { BlogMasthead } from "./hub/blog-masthead";
import { BlogSpotlight } from "./hub/blog-spotlight";
import { BlogCommandSearch } from "./hub/blog-command-search";
import { Alert } from "@/components/panelui/alert";
import { Avatar } from "@/components/panelui/avatar";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { Chip } from "@/components/panelui/chip";
import { Frame } from "@/components/panelui/frame";
import { Input } from "@/components/panelui/input";
import { Pagination } from "@/components/panelui/pagination";
import { Select } from "@/components/panelui/select";
import { Tabs } from "@/components/panelui/tabs";
import { Tooltip } from "@/components/panelui/tooltip";

type HubViewMode = "editorial" | "grid" | "index";

const PAGE_SIZE = 9;

const SORT_OPTIONS: { value: BlogSortOption; label: string; description: string }[] = [
  { value: "featured", label: "Tiêu điểm", description: "Ưu tiên bài nổi bật" },
  { value: "newest", label: "Mới nhất", description: "Theo ngày xuất bản" },
  { value: "shortest", label: "Đọc nhanh", description: "Thời lượng ngắn trước" },
  { value: "deepest", label: "Chuyên sâu", description: "Bài nghiên cứu dài trước" },
];

export function BlogHubPage() {
  const location = useLocation();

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

  const renderStandardCard = (post: BlogPost) => {
    const isCopied = copiedSlug === post.slug;
    return (
      <Card
        key={post.slug}
        as="article"
        className="overflow-hidden border-border hover:border-border-strong transition-colors flex flex-col"
      >
        <Link to="/blog/$slug" params={{ slug: post.slug }} className="group flex flex-col flex-1">
          {post.coverImage && (
            <div className="relative h-44 w-full overflow-hidden bg-muted/30 border-b border-border-subtle">
              <img
                src={post.coverImage}
                alt={post.title}
                loading="lazy"
                decoding="async"
                className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
              <div className="absolute top-2.5 left-2.5">
                <Badge
                  variant={getBlogCategoryBadgeVariant(post.category)}
                  size="sm"
                  className="font-mono backdrop-blur-sm"
                >
                  {post.categoryName}
                </Badge>
              </div>
            </div>
          )}

          <Card.Content className="pt-4 flex-1 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-micro font-mono tabular-nums text-muted-foreground">
                <ClockIcon className="size-3" />
                <span>{post.readTime}</span>
                <span>·</span>
                <span>{post.date}</span>
              </div>
              <h3 className="text-base font-semibold tracking-tight text-foreground group-hover:text-primary transition-colors line-clamp-2 leading-snug">
                {post.title}
              </h3>
              <p className="text-caption text-muted-foreground line-clamp-3 leading-relaxed">
                {post.excerpt}
              </p>
            </div>

            {post.tags.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {post.tags.slice(0, 2).map((tag) => (
                  <Badge key={tag} variant="outline" size="sm" className="font-mono text-[10px]">
                    {tag}
                  </Badge>
                ))}
              </div>
            )}
          </Card.Content>
        </Link>

        <Card.Footer variant="panel" className="justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <Avatar
              size="xs"
              name={post.author.name}
              fallback={<span aria-hidden="true">{post.author.avatar}</span>}
            />
            <span className="text-micro font-medium text-muted-foreground truncate">
              {post.author.name}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Tooltip>
              <Tooltip.Trigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onClick={(e) => handleCopyLink(post, e)}
                    aria-label={`Sao chép liên kết ${post.title}`}
                  />
                }
              >
                {isCopied ? (
                  <CheckIcon className="size-3.5 text-bull" />
                ) : (
                  <Share2Icon className="size-3.5 text-muted-foreground" />
                )}
              </Tooltip.Trigger>
              <Tooltip.Content>Sao chép liên kết</Tooltip.Content>
            </Tooltip>

            <Button
              variant="ghost"
              size="xs"
              render={<Link to="/blog/$slug" params={{ slug: post.slug }} />}
              className="text-muted-foreground hover:text-foreground"
            >
              <span>Đọc</span>
              <ArrowRightIcon className="size-3" />
            </Button>
          </div>
        </Card.Footer>
      </Card>
    );
  };

  const renderLeadEditorialCard = (post: BlogPost) => {
    const isCopied = copiedSlug === post.slug;
    return (
      <Card
        key={post.slug}
        as="article"
        className="md:col-span-2 overflow-hidden border-border hover:border-border-strong transition-colors"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 h-full">
          {post.coverImage && (
            <Link
              to="/blog/$slug"
              params={{ slug: post.slug }}
              className="md:col-span-6 relative min-h-[220px] overflow-hidden bg-muted/30 border-b md:border-b-0 md:border-r border-border-subtle group"
            >
              <img
                src={post.coverImage}
                alt={post.title}
                loading="lazy"
                decoding="async"
                className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
              />
              <div className="absolute top-3 left-3">
                <Badge
                  variant={getBlogCategoryBadgeVariant(post.category)}
                  size="sm"
                  className="font-mono backdrop-blur-sm"
                >
                  {post.categoryName}
                </Badge>
              </div>
            </Link>
          )}

          <div className={post.coverImage ? "md:col-span-6 flex flex-col justify-between" : "md:col-span-12 flex flex-col justify-between"}>
            <Card.Content className="pt-5 space-y-3">
              <div className="flex items-center gap-2 text-micro font-mono tabular-nums text-muted-foreground">
                <ClockIcon className="size-3 text-primary" />
                <span>{post.readTime}</span>
                <span>·</span>
                <span>{post.date}</span>
              </div>

              <Link to="/blog/$slug" params={{ slug: post.slug }} className="block group">
                <h3 className="text-xl font-bold tracking-tight text-foreground group-hover:text-primary transition-colors leading-snug line-clamp-2">
                  {post.title}
                </h3>
              </Link>

              {post.subtitle && (
                <p className="text-xs font-serif italic text-muted-foreground line-clamp-2">
                  {post.subtitle}
                </p>
              )}

              <p className="text-caption text-muted-foreground leading-relaxed line-clamp-3">
                {post.excerpt}
              </p>

              {post.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {post.tags.slice(0, 3).map((tag) => (
                    <Chip
                      key={tag}
                      size="sm"
                      color="primary"
                      pressed={activeTag?.toLowerCase() === tag.toLowerCase()}
                      onPressedChange={(pressed) => {
                        setActiveTag(pressed ? tag : null);
                        setPage(1);
                      }}
                      className="font-mono text-[10px]"
                    >
                      #{tag}
                    </Chip>
                  ))}
                </div>
              )}
            </Card.Content>

            <Card.Footer variant="panel" className="justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <Avatar
                  size="xs"
                  name={post.author.name}
                  fallback={<span aria-hidden="true">{post.author.avatar}</span>}
                />
                <span className="text-micro font-medium text-muted-foreground truncate">
                  {post.author.name}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={(e) => handleCopyLink(post, e)}
                  aria-label={`Sao chép liên kết ${post.title}`}
                >
                  {isCopied ? (
                    <CheckIcon className="size-3.5 text-bull" />
                  ) : (
                    <Share2Icon className="size-3.5 text-muted-foreground" />
                  )}
                </Button>
                <Button
                  size="xs"
                  render={<Link to="/blog/$slug" params={{ slug: post.slug }} />}
                >
                  <span>Đọc bài</span>
                  <ArrowRightIcon className="size-3" />
                </Button>
              </div>
            </Card.Footer>
          </div>
        </div>
      </Card>
    );
  };

  return (
    <div className="relative min-h-full w-full pb-16">
      <BlogMasthead
        totalPosts={BLOG_POSTS.length}
        filteredCount={filteredPosts.length}
        totalReadMinutes={totalReadMinutes}
        categoryCounts={categoryCounts}
        onOpenCommand={() => setCommandOpen(true)}
      />

      {showSpotlight && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-1">
          <BlogSpotlight posts={bannerPosts} />
        </div>
      )}

      {/* Sticky Editorial Control Dock */}
      <div
        ref={articlesSectionRef}
        className="sticky top-0 z-20 mt-3 bg-background/90 backdrop-blur-md border-y border-border-subtle"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 space-y-2">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            <Chip.Group
              multiple={false}
              value={[selectedCategory]}
              onValueChange={(values) => {
                const next = (values[0] as BlogPostCategory | "all") ?? "all";
                handleSelectCategory(next);
              }}
              aria-label="Lọc theo chuyên mục"
              className="flex-nowrap"
            >
              {BLOG_CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const count = categoryCounts[cat.id] ?? 0;
                if (cat.id !== "all" && count === 0) return null;
                return (
                  <Chip key={cat.id} value={cat.id} size="md" color={cat.color}>
                    <Icon className="size-3.5 me-1.5" />
                    <span>{cat.label}</span>
                    <span className="ms-1.5 font-mono text-micro tabular-nums opacity-75">
                      {count}
                    </span>
                  </Chip>
                );
              })}
            </Chip.Group>

            {activeTag && (
              <Chip
                size="md"
                color="primary"
                onRemove={() => {
                  setActiveTag(null);
                  setPage(1);
                }}
              >
                #{activeTag}
              </Chip>
            )}
          </div>

          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="flex-1 min-w-[200px] sm:max-w-xs">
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

              <div className="w-40 shrink-0">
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
            </div>

            <div className="flex items-center justify-between md:justify-end gap-3 shrink-0">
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

          {/* Popular Topic Pills */}
          {popularTags.length > 0 && (
            <div className="hidden lg:flex items-center gap-1.5 flex-wrap pt-0.5">
              <span className="text-micro font-mono uppercase tracking-wider text-muted-foreground mr-1">
                Chủ đề nổi:
              </span>
              {popularTags.map(({ tag }) => {
                const isSelected = activeTag?.toLowerCase() === tag.toLowerCase();
                return (
                  <Chip
                    key={tag}
                    size="sm"
                    color="primary"
                    pressed={isSelected}
                    onPressedChange={(pressed) => {
                      setActiveTag(pressed ? tag : null);
                      setPage(1);
                    }}
                    className="font-mono text-[11px]"
                  >
                    #{tag}
                  </Chip>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Main Article Collection */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {pagedPosts.length > 0 ? (
          <>
            {viewMode === "editorial" && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {pagedPosts.map((post, idx) =>
                  safePage === 1 && idx === 0 && pagedPosts.length >= 3
                    ? renderLeadEditorialCard(post)
                    : renderStandardCard(post),
                )}
              </div>
            )}

            {viewMode === "grid" && (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {pagedPosts.map((post) => renderStandardCard(post))}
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
                  {pagedPosts.map((post) => {
                    return (
                      <Frame.Row
                        key={post.slug}
                        chevron
                        render={<Link to="/blog/$slug" params={{ slug: post.slug }} />}
                      >
                        <Frame.Media>
                          <Avatar
                            size="sm"
                            name={post.author.name}
                            fallback={<span aria-hidden="true">{post.author.avatar}</span>}
                          />
                        </Frame.Media>
                        <Frame.Content>
                          <Frame.Title>{post.title}</Frame.Title>
                          <Frame.Description>{post.excerpt}</Frame.Description>
                        </Frame.Content>
                        <Frame.Actions className="hidden sm:flex">
                          <Badge
                            variant={getBlogCategoryBadgeVariant(post.category)}
                            size="sm"
                            className="font-mono"
                          >
                            {post.categoryName}
                          </Badge>
                          <span className="text-micro font-mono tabular-nums text-muted-foreground">
                            {post.readTime}
                          </span>
                        </Frame.Actions>
                      </Frame.Row>
                    );
                  })}
                </Frame.Panel>
              </Frame>
            )}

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

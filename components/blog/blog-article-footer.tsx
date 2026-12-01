"use client";

import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  CheckCircle2Icon,
  ClockIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getAdjacentBlogPosts, getRelatedBlogPosts } from "@/lib/blog/posts-data";
import { getBlogTheme, type BlogArticleTheme } from "./blog-theme-config";
import { getBlogCategoryBadgeVariant } from "./hub/blog-categories";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Card } from "@/components/panelui/card";
import { Frame } from "@/components/panelui/frame";

type BlogArticleFooterProps = {
  themeColor?: BlogArticleTheme;
  currentSlug?: string;
  className?: string;
};

export function BlogArticleFooter({
  themeColor = "blue",
  currentSlug,
  className,
}: BlogArticleFooterProps) {
  const navigate = useNavigate();
  const { pathname = "" } = useLocation();
  const activeSlug =
    currentSlug || pathname.replace(/^\/blog\/?/, "").split("/")[0] || "";
  const theme = getBlogTheme(themeColor);
  const { prev, next } = getAdjacentBlogPosts(activeSlug);
  const otherPosts = getRelatedBlogPosts(activeSlug, 3);

  const handleScrollToTop = () => {
    const mainEl = document.querySelector("main");
    if (mainEl && mainEl.scrollHeight > mainEl.clientHeight) {
      mainEl.scrollTo({ top: 0, behavior: "smooth" });
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className={cn("pt-8 mt-10 border-t border-border-subtle space-y-5", className)}>
      {(prev || next) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {prev ? (
            <Card
              as="article"
              className="hover:border-border-strong transition-colors overflow-hidden"
            >
              <Link
                to="/blog/$slug"
                params={{ slug: prev.slug }}
                className="group flex flex-col justify-between h-full p-4 gap-2"
              >
                <div className="flex items-center justify-between gap-2 text-micro font-mono uppercase tracking-wider text-muted-foreground">
                  <span className="inline-flex items-center gap-1 group-hover:text-primary transition-colors">
                    <ArrowLeftIcon className="size-3" />
                    <span>Bài trước</span>
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <ClockIcon className="size-3" />
                    {prev.readTime}
                  </span>
                </div>
                <p className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-2 leading-snug">
                  {prev.title}
                </p>
              </Link>
            </Card>
          ) : (
            <div className="hidden sm:block" />
          )}

          {next && (
            <Card
              as="article"
              className="hover:border-border-strong transition-colors overflow-hidden"
            >
              <Link
                to="/blog/$slug"
                params={{ slug: next.slug }}
                className="group flex flex-col justify-between h-full p-4 gap-2 text-right"
              >
                <div className="flex items-center justify-between gap-2 text-micro font-mono uppercase tracking-wider text-muted-foreground">
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <ClockIcon className="size-3" />
                    {next.readTime}
                  </span>
                  <span className="inline-flex items-center gap-1 group-hover:text-primary transition-colors">
                    <span>Bài tiếp theo</span>
                    <ArrowRightIcon className="size-3" />
                  </span>
                </div>
                <p className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-2 leading-snug">
                  {next.title}
                </p>
              </Link>
            </Card>
          )}
        </div>
      )}

      <Frame>
        <Frame.Header>
          <Frame.Title className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider">
            <CheckCircle2Icon className={cn("size-3.5", theme.text)} />
            <span>Bài đọc hoàn tất</span>
          </Frame.Title>
          <Frame.Action>
            <Badge variant="success" dot size="sm" className="font-mono tabular-nums">
              100%
            </Badge>
          </Frame.Action>
        </Frame.Header>

        <Frame.Panel>
          <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h4 className="text-base font-semibold text-foreground tracking-tight">
                Cảm ơn bạn đã theo dõi bài nghiên cứu này
              </h4>
              <p className="text-caption text-muted-foreground">
                Khám phá thêm các chuyên đề liên quan hoặc quay lại thư mục Khảo Cứu.
              </p>
            </div>

            <ButtonGroup aria-label="Điều hướng cuối bài" className="shrink-0">
              <Button variant="outline" size="sm" onClick={handleScrollToTop}>
                <ArrowUpIcon className="size-3.5" />
                <span>Đầu trang</span>
              </Button>
              <Button size="sm" onClick={() => navigate({ to: "/blog" })}>
                <ArrowLeftIcon className="size-3.5" />
                <span>Trở về Blog</span>
              </Button>
            </ButtonGroup>
          </div>

          {otherPosts.length > 0 && (
            <Frame.Section title="Gợi ý bài đọc cùng chuyên đề">
              {otherPosts.map((post) => {
                return (
                  <Frame.Row
                    key={post.slug}
                    chevron
                    render={<Link to="/blog/$slug" params={{ slug: post.slug }} />}
                  >
                    <Frame.Content className="min-w-0 flex-1">
                      <Frame.Title className="line-clamp-1">{post.title}</Frame.Title>
                      <Frame.Description className="line-clamp-1 sm:line-clamp-2 text-xs text-muted-foreground">
                        {post.excerpt}
                      </Frame.Description>
                    </Frame.Content>
                    <Frame.Actions className="hidden sm:flex shrink-0 items-center gap-2">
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
            </Frame.Section>
          )}
        </Frame.Panel>

        <Frame.Footer className="justify-end">
          <Button variant="ghost" size="xs" render={<Link to="/blog" />}>
            <span>Xem tất cả bài viết</span>
            <ArrowRightIcon className="size-3" />
          </Button>
        </Frame.Footer>
      </Frame>
    </div>
  );
}

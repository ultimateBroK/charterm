"use client";

import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  CheckCircle2Icon,
  SparklesIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getRelatedBlogPosts } from "@/lib/blog/posts-data";
import { getBlogTheme, type BlogArticleTheme } from "./blog-theme-config";
import { Button } from "@/components/panelui/button";
import { Badge } from "@/components/panelui/badge";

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
  const otherPosts = getRelatedBlogPosts(activeSlug, 2);

  const handleScrollToTop = () => {
    const mainEl = document.querySelector("main");
    if (mainEl && mainEl.scrollHeight > mainEl.clientHeight) {
      mainEl.scrollTo({ top: 0, behavior: "smooth" });
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div
      className={cn(
        "relative space-y-6 pt-8 mt-10 border-t border-border-subtle",
        className,
      )}
    >
      <div className="relative overflow-hidden rounded-xl border border-border bg-card p-5 sm:p-6 space-y-5">
        <div
          className={cn(
            "absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent to-transparent pointer-events-none",
            theme.gradientLine,
          )}
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "size-10 rounded-xl flex items-center justify-center shrink-0 border",
                theme.activeBg,
                theme.border,
              )}
            >
              <CheckCircle2Icon className={cn("size-5", theme.text)} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-micro font-semibold font-mono uppercase tracking-wider text-muted-foreground">
                  Bài đọc hoàn tất
                </span>
                <Badge variant="outline" size="sm" className={cn("font-mono", theme.badgeBg, theme.badgeBorder)}>
                  100%
                </Badge>
              </div>
              <h4 className="text-base font-semibold text-foreground tracking-tight mt-0.5">
                Cảm ơn bạn đã theo dõi bài nghiên cứu này
              </h4>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button variant="outline" size="sm" onClick={handleScrollToTop}>
              <ArrowUpIcon className="size-3.5" />
              <span>Đầu trang</span>
            </Button>
            <Button
              size="sm"
              onClick={() => navigate({ to: "/blog" })}
              className={cn(theme.btn)}
            >
              <ArrowLeftIcon className="size-3.5" />
              <span>Trở về Blog</span>
            </Button>
          </div>
        </div>

        {otherPosts.length > 0 && (
          <div className="pt-4 border-t border-border-subtle space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-micro font-semibold uppercase tracking-wider font-mono text-muted-foreground flex items-center gap-1.5">
                <SparklesIcon className="size-3 text-primary" />
                Gợi ý bài đọc tiếp theo
              </span>
              <Link
                to="/blog"
                className="text-caption font-medium text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
              >
                <span>Xem tất cả</span>
                <ArrowRightIcon className="size-3" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {otherPosts.map((post) => {
                const postTheme = getBlogTheme(post.themeColor);
                return (
                  <Link
                    key={post.slug}
                    to="/blog/$slug"
                    params={{ slug: post.slug }}
                    className="group flex flex-col justify-between p-3.5 rounded-lg border border-border-subtle bg-background hover:bg-muted/35 hover:border-border-strong transition-colors"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant="outline"
                          size="sm"
                          className={cn("font-mono", postTheme.badgeBg, postTheme.badgeBorder)}
                        >
                          {post.categoryName}
                        </Badge>
                        <span className="text-micro text-muted-foreground font-mono tabular-nums">
                          {post.readTime}
                        </span>
                      </div>
                      <h5 className="text-body font-semibold text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                        {post.title}
                      </h5>
                      <p className="text-caption text-muted-foreground line-clamp-2 leading-relaxed">
                        {post.excerpt}
                      </p>
                    </div>
                    <div className="flex items-center justify-end gap-1 text-micro font-semibold text-muted-foreground group-hover:text-foreground mt-2">
                      <span>Đọc ngay</span>
                      <ArrowRightIcon className="size-3 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

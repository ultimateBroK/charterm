"use client";

import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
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
import { useBlogPostMeta } from "./blog-reader-context";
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
  const reduce = useReducedMotion();
  const { post } = useBlogPostMeta();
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
    <motion.footer
      initial={reduce ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className={cn("pt-8 mt-10 sm:pt-10 sm:mt-14 border-t border-border-subtle space-y-6 sm:space-y-8", className)}
    >
      <div className="flex items-center justify-center">
        <span
          aria-hidden="true"
          className={cn("font-mono text-xs tracking-[0.4em] select-none opacity-65", theme.text)}
        >
          ◆ ◆ ◆
        </span>
      </div>

      {/* End-of-Essay Colophon Bar */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-micro font-mono uppercase tracking-[0.16em] text-muted-foreground">
              <CheckCircle2Icon className={cn("size-3.5", theme.text)} />
              <span>Bài đọc hoàn tất</span>
            </div>
            <h4 className="font-serif text-lg sm:text-xl font-semibold text-foreground tracking-[-0.015em]">
              Cảm ơn bạn đã theo dõi bài nghiên cứu này
            </h4>
            <p className="text-caption text-muted-foreground">
              Khám phá thêm các chuyên đề liên quan hoặc quay lại thư mục Khảo Cứu.
            </p>
          </div>

          <ButtonGroup aria-label="Điều hướng cuối bài" className="w-full sm:w-auto shrink-0">
            <Button variant="outline" size="sm" onClick={handleScrollToTop} className="flex-1 sm:flex-initial justify-center">
              <ArrowUpIcon className="size-3.5" />
              <span>Đầu trang</span>
            </Button>
            <Button size="sm" onClick={() => navigate({ to: "/blog" })} className="flex-1 sm:flex-initial justify-center">
              <ArrowLeftIcon className="size-3.5" />
              <span>Trở về Blog</span>
            </Button>
          </ButtonGroup>
        </div>

        {post?.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2">
            <span className="text-micro font-mono uppercase tracking-[0.14em] text-muted-foreground mr-1">
              Chủ đề:
            </span>
            {post.tags.slice(0, 5).map((tag) => (
              <Badge key={tag} variant="outline" size="sm" className="font-mono text-[11px]">
                {tag}
              </Badge>
            ))}
          </div>
        )}
      </div>

      {/* Prev / Next Monograph Navigation */}
      {(prev || next) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {prev ? (
            <Card
              as="article"
              className="hover:border-border-strong hover:-translate-y-0.5 transition-[border-color,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] overflow-hidden"
            >
              <Link
                to="/blog/$slug"
                params={{ slug: prev.slug }}
                className="group flex flex-col justify-between h-full p-4 sm:p-5 gap-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-micro font-mono uppercase tracking-wider text-muted-foreground">
                  <span className="inline-flex items-center gap-1 group-hover:text-primary transition-colors">
                    <ArrowLeftIcon className="size-3 transition-transform group-hover:-translate-x-0.5" />
                    <span>Bài trước</span>
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <ClockIcon className="size-3" />
                    {prev.readTime}
                  </span>
                </div>
                <p className="font-serif text-[16px] sm:text-[17px] font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-2 leading-snug py-0.5">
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
              className="hover:border-border-strong hover:-translate-y-0.5 transition-[border-color,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] overflow-hidden"
            >
              <Link
                to="/blog/$slug"
                params={{ slug: next.slug }}
                className="group flex flex-col justify-between h-full p-4 sm:p-5 gap-2.5 sm:text-right"
              >
                <div className="flex items-center justify-between gap-2 text-micro font-mono uppercase tracking-wider text-muted-foreground">
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <ClockIcon className="size-3" />
                    {next.readTime}
                  </span>
                  <span className="inline-flex items-center gap-1 group-hover:text-primary transition-colors">
                    <span>Bài tiếp theo</span>
                    <ArrowRightIcon className="size-3 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
                <p className="font-serif text-[16px] sm:text-[17px] font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-2 leading-snug py-0.5">
                  {next.title}
                </p>
              </Link>
            </Card>
          )}
        </div>
      )}

      {otherPosts.length > 0 && (
        <Frame>
          <Frame.Header>
            <Frame.Title className="font-mono text-xs uppercase tracking-wider">
              Gợi ý bài đọc cùng chuyên đề
            </Frame.Title>
            <Frame.Action className="font-mono text-micro tabular-nums">
              {otherPosts.length} bài viết
            </Frame.Action>
          </Frame.Header>

          <Frame.Panel>
            {otherPosts.map((related) => (
              <Frame.Row
                key={related.slug}
                chevron
                render={<Link to="/blog/$slug" params={{ slug: related.slug }} />}
              >
                <Frame.Content className="min-w-0 flex-1">
                  <Frame.Title className="font-serif font-semibold leading-[1.35] py-0.5 line-clamp-2 sm:line-clamp-1">
                    {related.title}
                  </Frame.Title>
                  <Frame.Description className="line-clamp-1 sm:line-clamp-2 text-xs text-muted-foreground">
                    {related.excerpt}
                  </Frame.Description>
                  <div className="flex sm:hidden items-center gap-1.5 pt-1 text-micro font-mono tabular-nums text-muted-foreground">
                    <span className="truncate">{related.categoryName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="shrink-0">{related.readTime}</span>
                  </div>
                </Frame.Content>
                <Frame.Actions className="hidden sm:flex shrink-0 items-center gap-2">
                  <Badge
                    variant={getBlogCategoryBadgeVariant(related.category)}
                    size="sm"
                    className="font-mono"
                  >
                    {related.categoryName}
                  </Badge>
                  <span className="text-micro font-mono tabular-nums text-muted-foreground">
                    {related.readTime}
                  </span>
                </Frame.Actions>
              </Frame.Row>
            ))}
          </Frame.Panel>

          <Frame.Footer className="justify-end">
            <Button variant="ghost" size="xs" render={<Link to="/blog" />}>
              <span>Xem tất cả bài viết</span>
              <ArrowRightIcon className="size-3" />
            </Button>
          </Frame.Footer>
        </Frame>
      )}
    </motion.footer>
  );
}

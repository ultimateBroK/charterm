"use client";

import { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowLeftIcon,
  ArrowUpIcon,
  CheckCircle2Icon,
  BookOpenIcon,
  SparklesIcon,
  ArrowRightIcon,
  CompassIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BLOG_POSTS, type BlogPost } from "@/lib/blog/posts-data";
import { getBlogTheme, type BlogArticleTheme } from "./blog-theme-config";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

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
  const router = useRouter();
  const pathname = usePathname() || "";
  const activeSlug = currentSlug || pathname.replace(/^\/blog\/?/, "").split("/")[0] || "";
  const theme = getBlogTheme(themeColor);
  const [isReturning, setIsReturning] = useState(false);

  // Find other posts to recommend (excluding the current one)
  const otherPosts = BLOG_POSTS.filter((p) => p.slug !== activeSlug).slice(0, 2);

  const handleSmoothReturn = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isReturning) return;
    setIsReturning(true);

    // Smooth return transition before navigating
    setTimeout(() => {
      router.push("/knowledge");
    }, 280);
  };

  const handleScrollToTop = () => {
    // Find parent scroll container or window
    const mainEl = document.querySelector("main");
    if (mainEl && mainEl.scrollHeight > mainEl.clientHeight) {
      mainEl.scrollTo({ top: 0, behavior: "smooth" });
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className={cn("relative space-y-6 pt-10 mt-12 border-t border-border/40 dark:border-white/10", className)}>
      {/* Smooth Return Transition Overlay */}
      <AnimatePresence>
        {isReturning && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="fixed inset-0 z-50 bg-background/80 dark:bg-black/80 backdrop-blur-md flex items-center justify-center pointer-events-none"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="flex flex-col items-center gap-3 px-6 py-4 rounded-3xl border border-border/60 bg-card/90 shadow-2xl backdrop-blur-2xl"
            >
              <div className={cn("size-8 rounded-full flex items-center justify-center", theme.ring)}>
                <ArrowLeftIcon className={cn("size-4 animate-pulse", theme.text)} />
              </div>
              <span className="text-xs font-bold text-foreground tracking-wide font-mono">
                Đang quay về Khảo Cứu & Blog...
              </span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Completion & Return Action Box */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-border/70 dark:border-white/10 bg-card/60 dark:bg-zinc-950/70 p-5 sm:p-8 backdrop-blur-xl shadow-xs space-y-5">
        {/* Ambient Top Specular Light */}
        <div className={cn("absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none", theme.gradientLine)} />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={cn("size-10 rounded-2xl flex items-center justify-center shrink-0 shadow-xs border", theme.activeBg, theme.border)}>
              <CheckCircle2Icon className={cn("size-5", theme.text)} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold font-mono uppercase tracking-wider text-muted-foreground">
                  Bài đọc hoàn tất
                </span>
                <Badge variant="outline" className={cn("text-[10px] font-mono px-2 py-0", theme.badgeBg, theme.badgeBorder)}>
                  100% Đã đọc
                </Badge>
              </div>
              <h4 className="text-base sm:text-lg font-extrabold text-foreground tracking-tight mt-0.5">
                Cảm ơn bạn đã theo dõi bài nghiên cứu này
              </h4>
            </div>
          </div>

          {/* Action buttons: Return to Blog + Scroll To Top */}
          <div className="flex items-center gap-2.5 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={handleScrollToTop}
              className="h-9 gap-1.5 rounded-full px-3.5 text-xs font-semibold hover:bg-muted cursor-pointer transition-all"
            >
              <ArrowUpIcon className="size-3.5" />
              <span>Đầu trang</span>
            </Button>

            <Button
              size="sm"
              onClick={handleSmoothReturn}
              className={cn(
                "h-9 gap-2 rounded-full px-4 text-xs font-bold text-white shadow-sm cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98]",
                theme.btn
              )}
            >
              <ArrowLeftIcon className="size-3.5" />
              <span>Trở về Khảo Cứu & Blog</span>
            </Button>
          </div>
        </div>

        {/* Read Next Recommended Articles */}
        {otherPosts.length > 0 && (
          <div className="pt-4 border-t border-border/40 dark:border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider font-mono text-muted-foreground flex items-center gap-1.5">
                <SparklesIcon className="size-3 text-amber-500" />
                Gợi ý bài đọc tiếp theo
              </span>
              <Link
                href="/knowledge"
                onClick={handleSmoothReturn}
                className="text-[11px] font-medium text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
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
                    href={`/blog/${post.slug}`}
                    className="group relative flex flex-col justify-between p-3.5 rounded-xl border border-border/50 bg-background/50 hover:bg-muted/40 hover:border-border transition-all duration-200"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className={cn("text-[9px] font-mono px-1.5 py-0", postTheme.badgeBg, postTheme.badgeBorder)}>
                          {post.categoryName}
                        </Badge>
                        <span className="text-[10px] text-muted-foreground font-mono">{post.readTime}</span>
                      </div>
                      <h5 className="text-xs font-bold text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                        {post.title}
                      </h5>
                      <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                        {post.excerpt}
                      </p>
                    </div>
                    <div className="flex items-center justify-end gap-1 text-[10px] font-semibold text-muted-foreground group-hover:text-foreground mt-2">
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

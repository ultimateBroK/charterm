"use client";

import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRightIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import type { BlogPost } from "@/lib/blog/posts-data";
import { getBlogCategoryTextClass } from "./blog-categories";
import { cn } from "@/lib/utils";

interface BlogSpotlightProps {
  posts: readonly BlogPost[];
}

export function BlogSpotlight({ posts }: BlogSpotlightProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  if (posts.length === 0) return null;

  const safeIndex = activeIndex % posts.length;
  const activePost = posts[safeIndex] ?? posts[0]!;

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + posts.length) % posts.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % posts.length);
  };

  const pageSize = 5;
  const pageStart = Math.floor(safeIndex / pageSize) * pageSize;
  const sidePicks = posts.slice(pageStart, pageStart + pageSize);
  const rangeEnd = Math.min(pageStart + sidePicks.length, posts.length);

  return (
    <section
      aria-label="Tiêu điểm biên tập"
      className="border-b border-border pb-10 sm:pb-12"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-0 items-start">
        {/* Left 7 Cols — Cover Story */}
        <article className="lg:col-span-7 lg:pr-9 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-micro font-mono tabular-nums text-muted-foreground">
              <span
                className={cn(
                  "uppercase tracking-[0.12em] font-medium",
                  getBlogCategoryTextClass(activePost.category),
                )}
              >
                {activePost.categoryName}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activePost.readTime}</span>
              <span aria-hidden="true">·</span>
              <span>{activePost.date}</span>
            </div>

            {posts.length > 1 && (
              <div
                aria-label="Điều hướng tiêu điểm"
                className="flex items-center gap-1.5 shrink-0 font-mono text-micro tabular-nums text-muted-foreground"
              >
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Bài tiêu điểm trước"
                  className="inline-flex size-6 items-center justify-center rounded-sm border border-border-subtle hover:border-border-strong hover:text-foreground transition-colors cursor-pointer"
                >
                  <ChevronLeftIcon className="size-3.5" />
                </button>
                <span className="px-1.5 text-foreground/85">
                  {String(safeIndex + 1).padStart(2, "0")} /{" "}
                  {String(posts.length).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Bài tiêu điểm tiếp theo"
                  className="inline-flex size-6 items-center justify-center rounded-sm border border-border-subtle hover:border-border-strong hover:text-foreground transition-colors cursor-pointer"
                >
                  <ChevronRightIcon className="size-3.5" />
                </button>
              </div>
            )}
          </div>

          {activePost.coverImage && (
            <Link
              to="/blog/$slug"
              params={{ slug: activePost.slug }}
              className="group block aspect-[16/9] w-full overflow-hidden rounded-sm border border-border-subtle bg-muted/20"
            >
              <img
                src={activePost.coverImage}
                alt={activePost.title}
                decoding="async"
                className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.018]"
              />
            </Link>
          )}

          <div className="space-y-3">
            <Link
              to="/blog/$slug"
              params={{ slug: activePost.slug }}
              className="group block"
            >
              <h2 className="font-serif font-medium text-2xl sm:text-[30px] lg:text-[34px] tracking-[-0.022em] leading-[1.15] text-foreground group-hover:text-primary transition-colors text-balance">
                {activePost.title}
              </h2>
            </Link>

            <p className="text-[14.5px] sm:text-[15.5px] text-muted-foreground leading-[1.66] max-w-[62ch] line-clamp-3 text-pretty">
              {activePost.excerpt}
            </p>

            {activePost.stats && activePost.stats.length > 0 && (
              <dl className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-micro font-mono tabular-nums">
                {activePost.stats.slice(0, 2).map((stat, idx) => (
                  <div key={idx} className="inline-flex items-baseline gap-1.5">
                    <dt className="text-muted-foreground">{stat.label}:</dt>
                    <dd className="text-foreground font-medium">{stat.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-border-subtle">
            <div className="min-w-0 text-micro font-mono text-muted-foreground truncate">
              <span className="font-sans font-medium text-caption text-foreground">
                {activePost.author.name}
              </span>
              {activePost.author.role && (
                <span className="hidden sm:inline"> — {activePost.author.role}</span>
              )}
            </div>

            <Link
              to="/blog/$slug"
              params={{ slug: activePost.slug }}
              className="group inline-flex items-center gap-1.5 text-caption font-medium text-foreground hover:text-primary transition-colors shrink-0"
            >
              <span>Đọc chuyên đề</span>
              <ArrowRightIcon className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </article>

        {/* Right 5 Cols — Curated Column */}
        <aside className="lg:col-span-5 lg:pl-9 lg:border-l lg:border-border-subtle">
          <div className="flex items-baseline justify-between gap-3 pb-3 border-b border-border">
            <span className="text-micro font-mono font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Tiêu điểm biên tập
            </span>
            <span className="text-micro font-mono tabular-nums text-muted-foreground">
              {String(pageStart + 1).padStart(2, "0")}–{String(rangeEnd).padStart(2, "0")} /{" "}
              {String(posts.length).padStart(2, "0")}
            </span>
          </div>

          <ol className="divide-y divide-border-subtle">
            {sidePicks.map((pick, idx) => {
              const isCurrent = pick.slug === activePost.slug;
              const numLabel = String(pageStart + idx + 1).padStart(2, "0");
              return (
                <li key={pick.slug}>
                  <Link
                    to="/blog/$slug"
                    params={{ slug: pick.slug }}
                    className={cn(
                      "group flex items-start justify-between gap-4 py-3.5 transition-colors",
                      isCurrent && "pl-3 -ml-3 border-l-2 border-primary",
                    )}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-micro font-mono tabular-nums text-muted-foreground">
                        <span className={cn(isCurrent ? "text-primary font-semibold" : "text-foreground/60")}>
                          {numLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={getBlogCategoryTextClass(pick.category)}>
                          {pick.categoryName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{pick.readTime}</span>
                      </div>

                      <p className="font-serif font-medium text-[16px] sm:text-[17px] leading-[1.3] text-foreground group-hover:text-primary transition-colors line-clamp-2">
                        {pick.title}
                      </p>

                      <div className="text-micro font-mono tabular-nums text-muted-foreground/80 truncate">
                        {pick.author.name} · {pick.date}
                      </div>
                    </div>

                    {pick.coverImage && (
                      <div className="w-20 aspect-[4/3] shrink-0 overflow-hidden rounded-sm border border-border-subtle bg-muted/20 mt-0.5">
                        <img
                          src={pick.coverImage}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
                        />
                      </div>
                    )}
                  </Link>
                </li>
              );
            })}
          </ol>
        </aside>
      </div>
    </section>
  );
}

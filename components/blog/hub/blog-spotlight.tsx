"use client";

import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  SparklesIcon,
} from "lucide-react";
import type { BlogPost } from "@/lib/blog/posts-data";
import { getBlogTheme } from "../blog-theme-config";
import { getBlogCategoryBadgeVariant, getBlogCategoryTextClass } from "./blog-categories";
import { Avatar } from "@/components/panelui/avatar";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Frame } from "@/components/panelui/frame";
import { TiltCard } from "@/components/panelui/tilt-card";
import { cn } from "@/lib/utils";

interface BlogSpotlightProps {
  posts: readonly BlogPost[];
}

export function BlogSpotlight({ posts }: BlogSpotlightProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  if (posts.length === 0) return null;

  const safeIndex = activeIndex % posts.length;
  const activePost = posts[safeIndex] ?? posts[0];
  const theme = getBlogTheme(activePost.themeColor);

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
    <section aria-label="Tiêu điểm biên tập" className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      <div className="lg:col-span-7">
        <TiltCard
          tilt={5}
          color={theme.panelColor}
          className="h-full"
          cardClassName="rounded-2xl border-border h-full min-h-[320px] sm:min-h-[360px] p-0 flex flex-col justify-between bg-card"
        >
          {activePost.coverImage && (
            <img
              src={activePost.coverImage}
              alt={activePost.title}
              decoding="async"
              className="pointer-events-none absolute inset-0 size-full object-cover opacity-50 transition-transform duration-500 ease-out group-data-[tilting]/tilt:scale-[1.03]"
            />
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background via-background/78 to-background/45"
          />

          <TiltCard.Layer
            depth={10}
            className="relative z-10 flex items-center justify-between gap-3 p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={getBlogCategoryBadgeVariant(activePost.category)} size="sm" className="font-mono">
                {activePost.categoryName}
              </Badge>
              <span className="inline-flex items-center gap-1 text-micro font-mono tabular-nums text-foreground/85 bg-card/80 border border-border-subtle rounded-md px-2 py-0.5 backdrop-blur-sm">
                <ClockIcon className="size-3 text-primary" />
                {activePost.readTime}
              </span>
            </div>

            {posts.length > 1 && (
              <ButtonGroup aria-label="Điều hướng tiêu điểm">
                <Button
                  variant="outline"
                  size="icon-xs"
                  onClick={handlePrev}
                  aria-label="Bài tiêu điểm trước"
                  className="bg-card/85 backdrop-blur-sm"
                >
                  <ChevronLeftIcon className="size-3.5" />
                </Button>
                <ButtonGroup.Text
                  size="xs"
                  className="px-2 text-caption font-mono tabular-nums bg-card/85 backdrop-blur-sm"
                >
                  {safeIndex + 1} / {posts.length}
                </ButtonGroup.Text>
                <Button
                  variant="outline"
                  size="icon-xs"
                  onClick={handleNext}
                  aria-label="Bài tiêu điểm tiếp theo"
                  className="bg-card/85 backdrop-blur-sm"
                >
                  <ChevronRightIcon className="size-3.5" />
                </Button>
              </ButtonGroup>
            )}
          </TiltCard.Layer>

          <TiltCard.Layer
            depth={18}
            className="relative z-10 p-5 sm:p-6 pt-12 space-y-4"
          >
            <div className="space-y-2">
              <Link
                to="/blog/$slug"
                params={{ slug: activePost.slug }}
                className="block group"
              >
                <TiltCard.Title
                  as="h2"
                  className="text-xl sm:text-2xl lg:text-[26px] font-bold tracking-tight text-foreground group-hover:text-primary transition-colors leading-snug line-clamp-2"
                >
                  {activePost.title}
                </TiltCard.Title>
              </Link>
              <TiltCard.Description className="text-caption sm:text-sm text-foreground/80 line-clamp-2 leading-relaxed max-w-2xl">
                {activePost.excerpt}
              </TiltCard.Description>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border-subtle">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar
                  size="sm"
                  name={activePost.author.name}
                  fallback={<span aria-hidden="true">{activePost.author.avatar}</span>}
                />
                <div className="min-w-0">
                  <div className="text-caption font-medium text-foreground truncate">
                    {activePost.author.name}
                  </div>
                  <div className="text-micro font-mono tabular-nums text-muted-foreground">
                    {activePost.date}
                  </div>
                </div>
              </div>

              <Button
                size="sm"
                render={<Link to="/blog/$slug" params={{ slug: activePost.slug }} />}
              >
                <span>Đọc chuyên đề</span>
                <ArrowRightIcon className="size-3.5" />
              </Button>
            </div>
          </TiltCard.Layer>
        </TiltCard>
      </div>

      <div className="lg:col-span-5 flex flex-col">
        <Frame className="h-full flex flex-col">
          <Frame.Header>
            <Frame.Title className="flex items-center gap-2 text-micro font-mono font-semibold uppercase tracking-wider text-muted-foreground">
              <SparklesIcon className="size-3.5 text-primary" />
              <span>Tiêu điểm biên tập</span>
            </Frame.Title>
            <Frame.Action>
              <Badge variant="outline" size="sm" className="font-mono tabular-nums">
                {pageStart + 1}–{rangeEnd} / {posts.length} tuyển chọn
              </Badge>
            </Frame.Action>
          </Frame.Header>

          <Frame.Panel className="flex-1">
            {sidePicks.map((pick, idx) => {
              const isCurrent = pick.slug === activePost.slug;
              return (
                <Frame.Row
                  key={pick.slug}
                  chevron
                  render={<Link to="/blog/$slug" params={{ slug: pick.slug }} />}
                  className={cn(isCurrent && "bg-muted/45")}
                >
                  <Frame.Media className="size-11 rounded-lg overflow-hidden border border-border-subtle bg-muted/40 shrink-0">
                    {pick.coverImage ? (
                      <img
                        src={pick.coverImage}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="size-full object-cover"
                      />
                    ) : (
                      <span className="text-micro font-mono text-muted-foreground">
                        {String(pageStart + idx + 1).padStart(2, "0")}
                      </span>
                    )}
                  </Frame.Media>

                  <Frame.Content>
                    <Frame.Title as="p" className="text-caption sm:text-body font-semibold">
                      {pick.title}
                    </Frame.Title>
                    <Frame.Description className="flex items-center gap-2 text-micro font-mono tabular-nums">
                      <span className={getBlogCategoryTextClass(pick.category)}>
                        {pick.categoryName}
                      </span>
                      <span>·</span>
                      <span>{pick.readTime}</span>
                    </Frame.Description>
                  </Frame.Content>
                </Frame.Row>
              );
            })}
          </Frame.Panel>
        </Frame>
      </div>
    </section>
  );
}

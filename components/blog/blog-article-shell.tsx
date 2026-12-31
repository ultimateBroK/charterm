"use client";

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "motion/react";
import {
  AlignLeftIcon,
  ArrowUpIcon,
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  Maximize2Icon,
  Minimize2Icon,
  QuoteIcon,
  Share2Icon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { parseReadMinutes } from "@/lib/blog/posts-data";
import { deskToast } from "@/lib/ui/toaster";
import { Alert, type AlertTone } from "@/components/panelui/alert";
import { Badge, type BadgeVariant } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { Frame } from "@/components/panelui/frame";
import { FROSTED_DOCK_SURFACE } from "@/components/panelui/frosted-surface";
import { ImageViewer, useImageViewerContext } from "@/components/panelui/image-viewer";
import { Menu } from "@/components/panelui/menu";
import { Progress } from "@/components/panelui/progress";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { ScrollArea } from "@/components/panelui/scroll-area";
import { Sheet } from "@/components/panelui/sheet";
import { TableOfContents } from "@/components/panelui/table-of-contents";
import { Toolbar } from "@/components/panelui/toolbar";
import { BlogArticleFooter } from "./blog-article-footer";
import { getBlogTheme } from "./blog-theme-config";
import {
  useBlogPostMeta,
  useBlogReaderPrefs,
  type BlogReaderFont,
  type BlogReaderSize,
  type BlogReaderSurface,
} from "./blog-reader-context";
import {
  BlogSectionNumberContext,
  cleanSectionTitle,
  generateNumberedSections,
  useSectionNumber,
  type NumberingMode,
  type SectionNumberMap,
} from "./blog-autonumber";

export {
  generateNumberedSections,
  cleanSectionTitle,
  BlogSectionNumberContext,
  useSectionNumber,
};
export type { NumberingMode, SectionNumberMap };

export type BlogSectionItem = {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  cat?: string;
  level?: number;
  depth?: 0 | 1 | 2;
  code?: boolean;
  badge?: string;
};

function slugifyId(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export type BlogArticleShellTheme = "blue" | "emerald" | "amber" | "red" | "indigo" | "purple";

interface BlogArticleShellProps {
  sections: readonly BlogSectionItem[] | BlogSectionItem[];
  themeColor?: BlogArticleShellTheme;
  topicLabel?: string;
  readTime?: string;
  showFooter?: boolean;
  autoNumber?: boolean;
  numberingMode?: NumberingMode;
  children: React.ReactNode;
}

const BlogArticleThemeContext = React.createContext<BlogArticleShellTheme>("blue");
const BlogCurrentSectionContext = React.createContext<{ id: string; badge?: string } | undefined>(
  undefined,
);
const EDITORIAL_EASE = [0.22, 1, 0.36, 1] as const;
const REVEAL_VIEWPORT = { once: true, amount: "some" as const, margin: "0px 0px -24px 0px" };

/* PanelUI Editorial Primitives */

export function ArticleSection({
  id,
  badge,
  sectionBadge,
  title,
  subtitle,
  icon: Icon,
  themeColor,
  children,
  className,
}: {
  id: string;
  badge?: string;
  sectionBadge?: string;
  title: string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string }>;
  themeColor?: BlogArticleShellTheme;
  children: React.ReactNode;
  className?: string;
}) {
  const shellTheme = React.useContext(BlogArticleThemeContext);
  const effectiveThemeColor = themeColor || shellTheme || "blue";
  const theme = getBlogTheme(effectiveThemeColor);
  const sectionNumber = useSectionNumber(id);
  const reduce = useReducedMotion();

  const { badge: extractedBadge, cleanTitle: parsedCleanTitle } = cleanSectionTitle(title);
  const displaySectionBadge = sectionBadge || sectionNumber?.badge || extractedBadge;
  const displayCategoryBadge = badge;
  const cleanTitle = parsedCleanTitle || title;
  const isNumericBadge = displaySectionBadge ? /^\d+(?:\.\d+)*$/.test(displaySectionBadge) : false;

  return (
    <section
      id={id}
      className={cn(
        "scroll-mt-20 space-y-5 pt-2",
        className,
      )}
    >
      <motion.header
        initial={reduce ? false : { opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={REVEAL_VIEWPORT}
        transition={{ duration: 0.48, ease: EDITORIAL_EASE }}
        className="space-y-2.5 pb-3 border-b border-border-subtle"
      >
        {(displayCategoryBadge || (displaySectionBadge && !isNumericBadge)) && (
          <div className="flex flex-wrap items-center gap-2 text-caption font-sans font-medium text-muted-foreground">
            {Icon && <Icon className={cn("size-3.5 shrink-0", theme.text)} />}
            {displaySectionBadge && !isNumericBadge && (
              <span className={cn("font-semibold", theme.text)}>{displaySectionBadge}</span>
            )}
            {displaySectionBadge && !isNumericBadge && displayCategoryBadge && (
              <span aria-hidden="true" className="text-border-strong">/</span>
            )}
            {displayCategoryBadge && <span>{displayCategoryBadge}</span>}
          </div>
        )}

        <h2 className="blog-heading font-serif text-[clamp(1.24em,3.1cqi,1.46em)] font-semibold text-foreground tracking-[-0.022em] leading-[1.22]">
          {isNumericBadge && (
            <span className={cn("shrink-0 font-mono text-[0.58em] font-semibold tabular-nums tracking-normal", theme.text)}>
              {displaySectionBadge}.
            </span>
          )}
          <span>{cleanTitle}</span>
        </h2>

        {subtitle && (
          <p className="font-sans text-[0.9em] leading-[1.52] tracking-[-0.004em] text-muted-foreground font-normal text-pretty">
            {subtitle}
          </p>
        )}
      </motion.header>

      <BlogCurrentSectionContext.Provider value={{ id, badge: displaySectionBadge }}>
        <div className="space-y-5">{children}</div>
      </BlogCurrentSectionContext.Provider>
    </section>
  );
}

export function ArticleSubheading({
  id,
  badge,
  title,
  subtitle,
  level = 3,
  includeInToc = level === 3,
  className,
}: {
  id?: string;
  badge?: string;
  title: string;
  subtitle?: string;
  level?: 3 | 4;
  includeInToc?: boolean;
  className?: string;
}) {
  const shellTheme = React.useContext(BlogArticleThemeContext);
  const currentSection = React.useContext(BlogCurrentSectionContext);
  const theme = getBlogTheme(shellTheme || "blue");
  const { badge: extractedBadge, cleanTitle: parsedCleanTitle } = cleanSectionTitle(title);
  const cleanTitle = parsedCleanTitle || title;
  const rawBadge = badge ?? extractedBadge;
  const normBadge = rawBadge?.replace(/\.$/, "");
  const isNumericBadge = normBadge ? /^\d+(?:\.\d+)*$/.test(normBadge) : false;
  const subId =
    id ||
    `sub-${slugifyId(
      normBadge ? `${normBadge}-${cleanTitle}` : currentSection?.id ? `${currentSection.id}-${cleanTitle}` : cleanTitle,
    )}`;
  const HeadingTag = level === 4 ? "h4" : "h3";

  return (
    <div
      id={subId}
      data-toc-sub={includeInToc ? cleanTitle : undefined}
      data-toc-badge={includeInToc ? normBadge : undefined}
      className={cn("editorial-subheading scroll-mt-24 space-y-1 pt-[6px]", className)}
    >
      <HeadingTag
        className={cn(
          "blog-heading font-sans font-medium text-foreground",
          level === 4
            ? "text-[0.98em] sm:text-[1.05em] tracking-[-0.01em] leading-[1.32]"
            : "text-[1.12em] sm:text-[1.2em] tracking-[-0.014em] leading-[1.28]",
        )}
      >
        {normBadge && (
          <span className={cn("shrink-0 font-mono text-[0.72em] font-medium tabular-nums tracking-normal", theme.text)}>
            {isNumericBadge ? `${normBadge}.` : normBadge}
          </span>
        )}
        <span>{cleanTitle}</span>
      </HeadingTag>
      {subtitle && (
        <p className="font-sans text-[0.88em] leading-[1.5] text-muted-foreground text-pretty">
          {subtitle}
        </p>
      )}
    </div>
  );
}

const ARTICLE_CARD_VARIANTS: Record<
  "default" | "blue" | "emerald" | "amber" | "indigo" | "purple" | "red",
  { surface: string; bar?: string }
> = {
  default: { surface: "border-border bg-card" },
  blue: {
    surface: "border-border bg-[color-mix(in_oklab,var(--info)_4%,var(--card))]",
    bar: "bg-info",
  },
  emerald: {
    surface: "border-border bg-[color-mix(in_oklab,var(--primary)_4%,var(--card))]",
    bar: "bg-primary",
  },
  amber: {
    surface: "border-border bg-[color-mix(in_oklab,var(--warning)_4%,var(--card))]",
    bar: "bg-warning",
  },
  indigo: {
    surface: "border-border bg-[color-mix(in_oklab,var(--chart-3)_4%,var(--card))]",
    bar: "bg-[var(--chart-3)]",
  },
  purple: {
    surface: "border-border bg-[color-mix(in_oklab,oklch(0.65_0.15_295)_5%,var(--card))]",
    bar: "bg-[oklch(0.65_0.15_295)]",
  },
  red: {
    surface: "border-border bg-[color-mix(in_oklab,var(--destructive)_4%,var(--card))]",
    bar: "bg-destructive",
  },
};

export function ArticleCard({
  children,
  className,
  variant = "default",
}: {
  children: React.ReactNode;
  className?: string;
  variant?: "default" | "blue" | "emerald" | "amber" | "indigo" | "purple" | "red";
}) {
  const styles = ARTICLE_CARD_VARIANTS[variant];
  return (
    <Card
      data-reading-block=""
      className={cn(
        "relative overflow-hidden rounded-xl p-[12px] sm:p-[16px] gap-[6px] space-y-3 transition-colors text-[0.94em] leading-[var(--md-lh)] text-[var(--md-ink)]",
        styles.surface,
        className,
      )}
    >
      {styles.bar && (
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-x-0 top-0 h-[2px]",
            styles.bar,
          )}
        />
      )}
      {children}
    </Card>
  );
}

export interface ArticleKeyFactItem {
  value: string;
  label: string;
  tone?: "default" | "accent" | "warning" | "danger";
}

export function ArticleKeyFacts({
  items,
  className,
}: {
  items: readonly ArticleKeyFactItem[];
  className?: string;
}): React.ReactElement {
  const shellTheme = React.useContext(BlogArticleThemeContext);
  const theme = getBlogTheme(shellTheme || "blue");

  const gridCols =
    items.length === 4
      ? "grid-cols-2 lg:grid-cols-4"
      : items.length === 3
        ? "grid-cols-2 sm:grid-cols-3"
        : items.length === 2
          ? "grid-cols-2"
          : "grid-cols-2 lg:grid-cols-5";

  return (
    <dl
      data-slot="article-key-facts"
      data-count={items.length}
      data-reading-block=""
      className={cn(
        "grid overflow-hidden rounded-xl border border-border-subtle",
        gridCols,
        className,
      )}
    >
      {items.map((item) => {
        const valueTone =
          item.tone === "accent"
            ? theme.text
            : item.tone === "warning"
              ? "text-warn"
              : item.tone === "danger"
                ? "text-destructive"
                : "text-foreground";

        return (
          <div
            key={`${item.label}-${item.value}`}
            className="flex flex-col-reverse justify-end gap-1.5 min-w-0 px-4 py-3.5"
          >
            <dt className="font-sans text-[0.76em] leading-[1.4] text-muted-foreground text-pretty">
              {item.label}
            </dt>
            <dd
              className={cn(
                "font-mono text-[1.16em] font-semibold tabular-nums tracking-[-0.025em] leading-[1.15] break-words",
                valueTone,
              )}
            >
              {item.value}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/* Reusable Editorial Data & Comparison Primitives */

export interface ArticleSpecItem {
  label: string;
  value: React.ReactNode;
  hint?: string;
  mono?: boolean;
  tone?: "default" | "accent" | "warning" | "danger";
}

export function ArticleSpecGrid({
  title,
  items,
  columns = 2,
  className,
}: {
  title?: string;
  items: readonly ArticleSpecItem[];
  columns?: 1 | 2;
  className?: string;
}): React.ReactElement {
  const shellTheme = React.useContext(BlogArticleThemeContext);
  const theme = getBlogTheme(shellTheme || "blue");

  return (
    <div
      data-slot="article-spec-grid"
      data-reading-block=""
      className={cn(
        "overflow-hidden rounded-xl border border-border-subtle bg-card/60",
        className,
      )}
    >
      {title && (
        <div className="border-b border-border-subtle px-4 py-2.5 text-caption font-sans font-medium text-muted-foreground">
          {title}
        </div>
      )}
      <dl
        className={cn(
          "grid gap-px bg-border-subtle",
          columns === 2 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1",
        )}
      >
        {items.map((item) => {
          const toneClass =
            item.tone === "accent"
              ? theme.text
              : item.tone === "warning"
                ? "text-warn"
                : item.tone === "danger"
                  ? "text-destructive"
                  : "text-foreground";
          return (
            <div
              key={item.label}
              className="flex flex-col justify-between gap-1 bg-card px-4 py-3 min-w-0"
            >
              <dt className="font-sans text-[0.75em] leading-[1.35] text-muted-foreground">
                {item.label}
              </dt>
              <dd
                className={cn(
                  "text-[0.92em] leading-[1.4] font-medium break-words",
                  item.mono && "font-mono tabular-nums tracking-[-0.01em]",
                  toneClass,
                )}
              >
                {item.value}
              </dd>
              {item.hint && (
                <p className="font-sans text-[0.74em] leading-[1.35] text-muted-foreground/85 text-pretty">
                  {item.hint}
                </p>
              )}
            </div>
          );
        })}
      </dl>
    </div>
  );
}

export interface ArticleComparisonSide {
  label: string;
  title: string;
  tone?: "positive" | "negative" | "neutral" | "accent" | "warning";
  items: readonly React.ReactNode[];
  footer?: React.ReactNode;
}

const COMPARISON_BAR_CLASS: Record<
  NonNullable<ArticleComparisonSide["tone"]>,
  string
> = {
  positive: "bg-bull",
  negative: "bg-destructive",
  warning: "bg-warning",
  accent: "bg-primary",
  neutral: "bg-border-strong",
};

const COMPARISON_BADGE_MAP: Record<
  NonNullable<ArticleComparisonSide["tone"]>,
  BadgeVariant
> = {
  positive: "success",
  negative: "destructive",
  warning: "warning",
  accent: "info",
  neutral: "secondary",
};

export function ArticleComparisonSplit({
  left,
  right,
  className,
}: {
  left: ArticleComparisonSide;
  right: ArticleComparisonSide;
  className?: string;
}): React.ReactElement {
  const sides = [left, right];
  return (
    <div
      data-slot="article-comparison-split"
      data-reading-block=""
      className={cn("grid grid-cols-1 sm:grid-cols-2 gap-4", className)}
    >
      {sides.map((side) => {
        const tone = side.tone ?? "neutral";
        const showSemanticTopEdge = tone === "positive" || tone === "negative";
        return (
          <div
            key={side.title}
            className="relative flex flex-col h-full overflow-hidden rounded-xl border border-border-subtle bg-card/60 py-4 gap-3"
          >
            {showSemanticTopEdge && (
              <span
                aria-hidden="true"
                className={cn("pointer-events-none absolute inset-x-0 top-0 h-[2px]", COMPARISON_BAR_CLASS[tone])}
              />
            )}
            <div className="px-4 pt-1 pb-3 border-b border-border-subtle space-y-1.5">
              <Badge variant={COMPARISON_BADGE_MAP[tone]} size="sm" className="font-mono w-fit">
                {side.label}
              </Badge>
              <h4 className="font-sans text-[0.98em] font-semibold text-foreground leading-snug">
                {side.title}
              </h4>
            </div>
            <div className="px-4 py-0 space-y-2.5 flex-1">
              <ul className="space-y-2 font-sans text-[0.88em] leading-[1.52] text-[var(--md-ink)]">
                {side.items.map((entry, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 min-w-0">
                    <span
                      aria-hidden="true"
                      className="mt-[0.72em] h-px w-2 bg-border-strong shrink-0"
                    />
                    <span className="min-w-0 text-pretty">{entry}</span>
                  </li>
                ))}
              </ul>
              {side.footer && (
                <div className="pt-2.5 border-t border-border-subtle text-xs font-mono text-muted-foreground">
                  {side.footer}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export interface ArticleStepItem {
  title: string;
  meta?: string;
  description: React.ReactNode;
}

export function ArticleStepTimeline({
  items,
  title,
  className,
}: {
  items: readonly ArticleStepItem[];
  title?: string;
  className?: string;
}): React.ReactElement {
  const shellTheme = React.useContext(BlogArticleThemeContext);
  const theme = getBlogTheme(shellTheme || "blue");

  return (
    <div
      data-slot="article-step-timeline"
      data-reading-block=""
      className={cn("overflow-hidden rounded-xl border border-border-subtle bg-card/60 p-4 sm:p-5 space-y-4", className)}
    >
      {title && (
        <div className="text-caption font-sans font-medium text-muted-foreground">
          {title}
        </div>
      )}
      <ol className="relative space-y-0">
        {items.map((step, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={step.title} className="relative flex gap-3.5 pb-4 last:pb-0">
              <div className="flex flex-col items-center shrink-0">
                <span
                  className={cn(
                    "inline-flex size-6 items-center justify-center rounded-md border border-border-strong bg-background font-mono text-[11px] font-semibold tabular-nums",
                    theme.text,
                  )}
                >
                  {idx + 1}
                </span>
                {!isLast && (
                  <span aria-hidden="true" className="w-px flex-1 bg-border-subtle mt-1.5" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1 pt-0.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="font-sans text-[0.94em] font-semibold text-foreground leading-snug">
                    {step.title}
                  </h4>
                  {step.meta && (
                    <span className="font-mono text-micro text-muted-foreground tabular-nums shrink-0">
                      {step.meta}
                    </span>
                  )}
                </div>
                <div className="font-sans text-[0.87em] leading-[1.52] text-muted-foreground text-pretty">
                  {step.description}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export interface ArticleMetricBarItem {
  label: string;
  value: number;
  max?: number;
  displayValue: string;
  note?: string;
  color?: React.ComponentProps<typeof Progress>["color"];
}

export function ArticleMetricBars({
  title,
  subtitle,
  items,
  className,
}: {
  title?: string;
  subtitle?: string;
  items: readonly ArticleMetricBarItem[];
  className?: string;
}): React.ReactElement {
  return (
    <div
      data-slot="article-metric-bars"
      data-reading-block=""
      className={cn("overflow-hidden rounded-xl border border-border-subtle bg-card/60 p-4 sm:p-5 space-y-4", className)}
    >
      {(title || subtitle) && (
        <div className="space-y-1">
          {title && (
            <h4 className="font-sans text-[0.96em] font-semibold text-foreground leading-snug">
              {title}
            </h4>
          )}
          {subtitle && (
            <p className="font-sans text-micro text-muted-foreground">
              {subtitle}
            </p>
          )}
        </div>
      )}
      <div className="space-y-3.5">
        {items.map((item) => {
          const denom = item.max && item.max > 0 ? item.max : 100;
          const pct = Math.max(0, Math.min(100, (item.value / denom) * 100));
          return (
            <div key={item.label} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="flex flex-wrap items-baseline gap-x-2 min-w-0">
                  <span className="font-sans font-medium text-foreground text-xs sm:text-sm">
                    {item.label}
                  </span>
                  {item.note && (
                    <span className="text-[11px] font-mono text-muted-foreground">
                      {item.note}
                    </span>
                  )}
                </span>
                <span className="font-mono text-xs font-semibold tabular-nums text-foreground shrink-0">
                  {item.displayValue}
                </span>
              </div>
              <Progress
                value={pct}
                color={item.color ?? "primary"}
                size="sm"
                aria-label={`${item.label}: ${item.displayValue}`}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ArticleParagraph({
  children,
  lead = false,
  className,
}: {
  children: React.ReactNode;
  lead?: boolean;
  className?: string;
}) {
  return (
    <p
      data-reading-block=""
      className={cn(
        "editorial-paragraph font-[family-name:var(--md-font)] text-[length:var(--md-size)] leading-[var(--md-lh)] tracking-[var(--md-tracking)] text-[var(--md-ink)] font-normal text-pretty [&_strong]:font-semibold [&_strong]:text-foreground",
        lead && "text-[1.03em] text-foreground/95 leading-[1.6]",
        className,
      )}
    >
      {children}
    </p>
  );
}

export function ArticleList({
  ordered = false,
  spacing = "normal",
  children,
  className,
}: {
  ordered?: boolean;
  spacing?: "tight" | "normal";
  children: React.ReactNode;
  className?: string;
}) {
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag
      data-reading-block=""
      className={cn(
        "editorial-list font-[family-name:var(--md-font)] text-[length:var(--md-size)] leading-[var(--md-lh)] tracking-[var(--md-tracking)] text-[var(--md-ink)] ps-[1.2em] [&_strong]:font-semibold [&_strong]:text-foreground",
        ordered ? "list-decimal" : "list-disc",
        spacing === "tight" ? "space-y-1.5" : "space-y-2.5",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export function ArticleDivider({ className }: { className?: string }) {
  return <hr data-reading-block="" className={cn("my-[18px] border-border-subtle", className)} />;
}

const CALLOUT_TONE_MAP: Record<
  "info" | "warning" | "success" | "danger" | "purple" | "neutral",
  AlertTone
> = {
  info: "info",
  warning: "warning",
  success: "success",
  danger: "destructive",
  purple: "info",
  neutral: "neutral",
};

export function ArticleCallout({
  variant = "info",
  title,
  icon: Icon,
  children,
  className,
}: {
  variant?: "info" | "warning" | "success" | "danger" | "purple" | "neutral";
  title?: string;
  icon?: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  className?: string;
}) {
  const tone = CALLOUT_TONE_MAP[variant];
  const purpleOverride = variant === "purple" ? "[--pu-tone:oklch(0.65_0.15_295)]" : undefined;

  return (
    <Alert
      tone={tone}
      variant="plain"
      data-reading-block=""
      className={cn("editorial-callout", purpleOverride, className)}
    >
      <Alert.Icon>{Icon ? <Icon /> : undefined}</Alert.Icon>
      {title && (
        <Alert.Title className="text-[0.94em] font-sans font-semibold text-foreground/90">
          {title}
        </Alert.Title>
      )}
      <Alert.Description className="font-[family-name:var(--md-font)] text-[0.94em] leading-[var(--md-lh)] tracking-[var(--md-tracking)] text-[var(--md-ink)] space-y-1.5">
        {children}
      </Alert.Description>
    </Alert>
  );
}

const PILLAR_BADGE_MAP: Record<
  "blue" | "indigo" | "emerald" | "amber" | "red" | "slate" | "purple",
  BadgeVariant
> = {
  blue: "info",
  indigo: "info",
  emerald: "success",
  amber: "warning",
  red: "destructive",
  slate: "secondary",
  purple: "secondary",
};

export function ArticlePillarCard({
  pillarNumber,
  kicker,
  title,
  children,
  badgeColor = "blue",
  className,
}: {
  pillarNumber: number | string;
  kicker?: string;
  title: string;
  children: React.ReactNode;
  badgeColor?: "blue" | "indigo" | "emerald" | "amber" | "red" | "slate" | "purple";
  className?: string;
}) {
  const pillarId = `pillar-${slugifyId(String(pillarNumber))}-${slugifyId(title)}`;
  const badgeText = kicker ?? `Trụ cột ${pillarNumber}`;
  return (
    <Card
      id={pillarId}
      data-toc-sub={title}
      data-toc-badge={`T${pillarNumber}`}
      data-toc-kind="pillar"
      data-reading-block=""
      className={cn("relative scroll-mt-24 h-full overflow-hidden rounded-xl border-border-subtle py-4 gap-3", className)}
    >
      <Card.Header className="px-4 pt-0 pb-3 border-b border-border-subtle">
        <div className="space-y-2">
          <Badge variant={PILLAR_BADGE_MAP[badgeColor]} size="sm" className="font-mono">
            {badgeText}
          </Badge>
          <Card.Title as="h3" className="font-serif text-[1.08em] sm:text-[1.15em] font-semibold tabular-nums tracking-[-0.014em] leading-snug text-foreground">
            {title}
          </Card.Title>
        </div>
      </Card.Header>
      <Card.Content className="px-4 py-0 font-[family-name:var(--md-font)] text-[0.92em] leading-[1.6] tracking-[var(--md-tracking)] text-[var(--md-ink)] space-y-2">
        {children}
      </Card.Content>
    </Card>
  );
}

export function ArticleEpigraph({
  id,
  kicker,
  quote,
  author,
  date,
  sourceUrl,
  sourceLabel = "Bài viết gốc",
  icon: Icon,
  themeColor,
  className,
}: {
  id?: string;
  kicker: string;
  quote: React.ReactNode;
  author?: string;
  date?: string;
  sourceUrl?: string;
  sourceLabel?: string;
  icon?: React.ComponentType<{ className?: string }>;
  themeColor?: BlogArticleShellTheme;
  className?: string;
}) {
  const shellTheme = React.useContext(BlogArticleThemeContext);
  const theme = getBlogTheme(themeColor || shellTheme || "blue");
  const reduce = useReducedMotion();

  return (
    <motion.figure
      id={id}
      data-slot="article-epigraph"
      data-reading-block=""
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.44, ease: EDITORIAL_EASE }}
      className={cn("editorial-epigraph px-5 py-4 sm:px-6 sm:py-5 space-y-3", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-caption font-sans font-medium text-muted-foreground">
        <span className="inline-flex items-center gap-2 min-w-0">
          {Icon && <Icon className={cn("size-3.5 shrink-0", theme.text)} />}
          <span>{kicker}</span>
        </span>
        {sourceUrl && (
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-border-subtle px-2 py-0.5 text-micro font-mono normal-case tracking-normal text-muted-foreground hover:text-foreground hover:border-border-strong transition-colors shrink-0"
          >
            <ExternalLinkIcon className="size-3 shrink-0" />
            <span>{sourceLabel}</span>
          </a>
        )}
      </div>

      <blockquote className="font-serif italic text-[1.04em] sm:text-[1.16em] leading-[1.55] tracking-[-0.008em] text-foreground text-pretty">
        {quote}
      </blockquote>

      {(author || date) && (
        <figcaption className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-2 border-t border-border-subtle text-micro font-mono text-muted-foreground">
          {author && <span className="text-foreground/85">{author}</span>}
          {author && date && <span aria-hidden="true" className="text-border-strong">·</span>}
          {date && <span className="tabular-nums">{date}</span>}
        </figcaption>
      )}
    </motion.figure>
  );
}

export function ArticleQuote({
  quote,
  context,
  onCopy,
  copied = false,
  className,
}: {
  quote: string;
  context?: string;
  onCopy?: () => void;
  copied?: boolean;
  className?: string;
}) {
  const shellTheme = React.useContext(BlogArticleThemeContext);
  const theme = getBlogTheme(shellTheme || "blue");
  const reduce = useReducedMotion();

  const handleCopyClick = () => {
    if (!onCopy) return;
    onCopy();
    deskToast.success("Đã sao chép trích dẫn", { duration: 2000 });
  };

  return (
    <Frame
      variant="plain"
      data-reading-block=""
      className={cn("my-[14px] border-y border-border-subtle py-[12px]", className)}
    >
      <motion.figure
        initial={reduce ? false : { opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={REVEAL_VIEWPORT}
        transition={{ duration: 0.5, ease: EDITORIAL_EASE }}
        className="space-y-2.5"
      >
        <div className="flex items-start gap-2 sm:gap-3">
          <span
            aria-hidden="true"
            className={cn("font-serif text-3xl sm:text-4xl leading-[1.05] select-none opacity-45 shrink-0 pt-0.5", theme.text)}
          >
            “
          </span>
          <blockquote className="font-serif italic text-[1.08em] sm:text-[1.16em] text-foreground leading-[1.48] tracking-[-0.01em] text-pretty pb-1 pr-1">
            {quote}
          </blockquote>
        </div>

        <figcaption className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 text-body font-sans text-muted-foreground">
            <span aria-hidden="true" className="w-4 h-px bg-border-strong" />
            <QuoteIcon className="size-3.5 text-muted-foreground/75 shrink-0" />
            <span>{context || "Trích dẫn"}</span>
          </span>

          {onCopy && (
            <Button variant="ghost" size="xs" onClick={handleCopyClick}>
              {copied ? (
                <>
                  <CheckIcon className="size-3 text-bull" />
                  <span className="text-bull">Đã chép</span>
                </>
              ) : (
                <>
                  <CopyIcon className="size-3" />
                  <span>Trích dẫn</span>
                </>
              )}
            </Button>
          )}
        </figcaption>
      </motion.figure>
    </Frame>
  );
}

export function ArticleImage({
  src,
  alt,
  caption,
  priority = false,
  className,
  containerClassName,
  maxHeight = "max-h-[80svh]",
}: {
  src: string;
  alt: string;
  caption?: string;
  priority?: boolean;
  className?: string;
  containerClassName?: string;
  maxHeight?: string;
}) {
  const viewerCtx = useImageViewerContext();
  const reduce = useReducedMotion();

  const trigger = (
    <div
      data-slot="blog-image-frame"
      className={cn(
        "flex items-center justify-center",
        className,
      )}
    >
      <ImageViewer.Trigger
        src={src}
        alt={alt}
        caption={caption}
        radius={8}
        className="group relative overflow-hidden rounded-lg cursor-zoom-in block w-full min-w-0"
      >
        <img
          src={src}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          className={cn(
            "w-full h-auto object-contain block rounded-lg",
            maxHeight,
          )}
        />
      </ImageViewer.Trigger>
    </div>
  );

  return (
    <motion.figure
      data-reading-block=""
      initial={reduce ? false : { opacity: 0, y: 16, scale: 0.985 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={REVEAL_VIEWPORT}
      transition={{ duration: 0.52, ease: EDITORIAL_EASE }}
      className={cn(
        "my-4 sm:my-5 space-y-1.5 w-full",
        containerClassName,
      )}
    >
      {viewerCtx ? (
        trigger
      ) : (
        <ImageViewer closeLabel="Đóng trình xem ảnh">{trigger}</ImageViewer>
      )}

      {caption && (
        <figcaption className="flex items-baseline gap-2.5 font-sans text-body leading-relaxed text-muted-foreground pt-1">
          <span className="font-mono text-micro text-muted-foreground/75 shrink-0">
            Hình
          </span>
          <span className="text-pretty">{caption}</span>
        </figcaption>
      )}
    </motion.figure>
  );
}

export function ArticleCodeBlock({
  code,
  title,
  language,
  className,
}: {
  code: string;
  title?: string;
  language?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(code);
    }
    setCopied(true);
    deskToast.success("Đã sao chép mã nguồn", { duration: 2000 });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      data-reading-block=""
      className={cn(
        "editorial-code-block rounded-xl border border-border bg-muted/35 dark:bg-card/90 overflow-hidden my-3",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2 border-b border-border-subtle bg-muted/40">
        <span className="font-sans text-body font-medium text-muted-foreground leading-snug">
          {title || language || "CODE"}
        </span>
        <Button variant="ghost" size="xs" onClick={handleCopy} className="shrink-0">
          {copied ? (
            <>
              <CheckIcon className="size-3 text-bull" />
              <span className="text-bull">Đã chép</span>
            </>
          ) : (
            <>
              <CopyIcon className="size-3" />
              <span>Sao chép</span>
            </>
          )}
        </Button>
      </div>
      <pre className="overflow-x-auto whitespace-pre-wrap sm:whitespace-pre p-[12px] text-body sm:text-[15px] leading-[1.65] font-mono text-foreground/90">
        <code>{code}</code>
      </pre>
    </div>
  );
}

/* Blog Article Shell */

interface PreparedTocItem {
  id: string;
  badge?: string;
  title: string;
  parentId?: string;
  rawLabel: string;
  depth: number;
  code?: boolean;
  cat?: string;
}

interface DiscoveredSubItem {
  id: string;
  badge?: string;
  title: string;
}

interface ReadingProgressStore {
  get: () => number;
  subscribe: (listener: () => void) => () => void;
  set: (next: number) => void;
}

function createReadingProgressStore(): ReadingProgressStore {
  let value = 0;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    set: (next) => {
      if (next === value) return;
      value = next;
      listeners.forEach((listener) => listener());
    },
  };
}

function formatRemainingLabel(pct: number, totalReadMins: number): string {
  const remainingMins =
    pct >= 98 ? 0 : Math.max(1, Math.ceil(totalReadMins * (1 - pct / 100)));
  return remainingMins === 0 ? "Đã đọc xong" : `~${remainingMins} phút còn lại`;
}

function useReadingProgressValue(store: ReadingProgressStore): number {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

function ReadingProgressInline({
  store,
  totalReadMins,
  emphasize = false,
}: {
  store: ReadingProgressStore;
  totalReadMins: number;
  emphasize?: boolean;
}) {
  const pct = useReadingProgressValue(store);
  return (
    <span className="inline-flex items-center gap-2 text-micro font-mono tabular-nums text-muted-foreground">
      <span className={cn("inline-flex items-baseline", emphasize && "font-medium text-foreground")}>
        <RollingNumber value={pct} locales="en-US" />
        <span>%</span>
      </span>
      <span>{formatRemainingLabel(pct, totalReadMins)}</span>
    </span>
  );
}

function ReadingProgressRail({
  store,
  totalReadMins,
}: {
  store: ReadingProgressStore;
  totalReadMins: number;
}) {
  const pct = useReadingProgressValue(store);
  return (
    <>
      <div className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums text-muted-foreground">
        <span className="inline-flex items-baseline">
          <RollingNumber value={pct} locales="en-US" />
          <span>%</span>
        </span>
        <span>{formatRemainingLabel(pct, totalReadMins)}</span>
      </div>
      <Progress
        size="xs"
        color="muted"
        className="h-[2px] bg-border/60"
        indicatorClassName="bg-foreground/55"
        value={pct}
        aria-label="Tiến độ đọc bài"
      />
    </>
  );
}

function MobileTocProgress({ store }: { store: ReadingProgressStore }) {
  const pct = useReadingProgressValue(store);
  return (
    <span className="text-micro font-mono tabular-nums text-muted-foreground shrink-0">
      {pct}%
    </span>
  );
}

function MobileTocSheetHeader({
  store,
  sectionsCount,
}: {
  store: ReadingProgressStore;
  sectionsCount: number;
}) {
  const pct = useReadingProgressValue(store);
  return (
    <Sheet.Header
      title="Mục lục bài viết"
      description={`${sectionsCount} phần, ${pct}% đã đọc`}
    />
  );
}

function MobileTocSheetProgress({
  store,
  color,
}: {
  store: ReadingProgressStore;
  color: React.ComponentProps<typeof Progress>["color"];
}) {
  const pct = useReadingProgressValue(store);
  return <Progress size="xs" color={color} value={pct} aria-label="Tiến độ đọc bài" />;
}

function deriveShortTocLabel(title: string, cat?: string): string {
  const cleanCat = cat
    ?.replace(/^(?:phần|chương|bước|mục)\s*\d+(?:\.\d+)*\s*[\u00b7:\u2013\u2014-]\s*/i, "")
    .trim();
  if (cleanCat && cleanCat.length >= 3 && cleanCat.length <= 36) {
    return cleanCat;
  }
  const colonIdx = title.indexOf(":");
  if (colonIdx > 3 && colonIdx <= 34) {
    return title.slice(0, colonIdx).trim();
  }
  return title;
}

export function BlogArticleShell({
  sections: rawSections,
  themeColor = "blue",
  readTime,
  showFooter = true,
  autoNumber = true,
  numberingMode = "auto",
  children,
}: BlogArticleShellProps) {
  const { sections, sectionMap } = useMemo(() => {
    if (!autoNumber) {
      const map: SectionNumberMap = {};
      return { sections: rawSections as BlogSectionItem[], sectionMap: map };
    }
    return generateNumberedSections(rawSections, numberingMode);
  }, [rawSections, autoNumber, numberingMode]);

  const { post, railHost, scrollerEl: contextScrollerEl, progressBarRef } = useBlogPostMeta();
  const effectiveThemeColor = post?.themeColor || themeColor || "blue";
  const {
    prefs,
    setFontSize,
    setFontFamily,
    setSurface,
    setParagraphFocus,
    setFocusMode,
    toggleFocusMode,
  } = useBlogReaderPrefs();

  const [activeSection, setActiveSection] = useState<string>(sections[0]?.id || "");
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [scrollerEl, setScrollerEl] = useState<HTMLElement | null>(contextScrollerEl);
  const [discoveredSubs, setDiscoveredSubs] = useState<Record<string, DiscoveredSubItem[]>>({});

  const pageRef = useRef<HTMLDivElement>(null);
  const articleBodyRef = useRef<HTMLDivElement>(null);
  const tocViewportRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLElement>(null);
  const focusProgressBarRef = useRef<HTMLDivElement>(null);
  const readingRatioRef = useRef(0);
  const progressStore = useMemo(() => createReadingProgressStore(), []);
  const scrollerRef = useRef<HTMLElement | null>(contextScrollerEl);
  const scrollIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reduce = useReducedMotion();
  const theme = getBlogTheme(effectiveThemeColor);

  const totalReadMins = useMemo(
    () => parseReadMinutes(post?.readTime || readTime || "") || 10,
    [post?.readTime, readTime],
  );

  const dockHost = scrollerEl?.closest("[data-shell-middle-row]");

  useEffect(() => {
    if (contextScrollerEl) {
      scrollerRef.current = contextScrollerEl;
      setScrollerEl(contextScrollerEl);
    }
  }, [contextScrollerEl]);

  // Resolve DeskShell <main overflow-y-auto> & track overall reading progress + back-to-top
  useEffect(() => {
    const el = pageRef.current;
    if (!el) return;

    let scroller: HTMLElement | null = contextScrollerEl || el.closest("main");
    if (!scroller) {
      let cur: HTMLElement | null = el.parentElement;
      while (cur && cur !== document.body) {
        const st = getComputedStyle(cur);
        if (/(auto|scroll)/.test(st.overflowY)) {
          scroller = cur;
          break;
        }
        cur = cur.parentElement;
      }
    }
    if (!scroller || scroller === document.body) {
      scroller = document.scrollingElement as HTMLElement;
    }

    scrollerRef.current = scroller;
    setScrollerEl(scroller);

    const row = scroller.closest("[data-shell-middle-row]");
    let lastTop = scroller.scrollTop;
    let raf = 0;
    const update = () => {
      raf = 0;
      const top = scroller.scrollTop;
      if (top < 90 || Math.abs(top - lastTop) > 16) {
        row?.toggleAttribute("data-blog-reading", top >= 90 && top > lastTop);
        lastTop = top;
      }
      const isScrolled = (scroller.scrollTop || 0) > 200 || (window.scrollY || 0) > 200;
      setShowBackToTop((prev) => (prev === isScrolled ? prev : isScrolled));

      let ratio = 0;
      const maxScroll = scroller.scrollHeight - scroller.clientHeight;
      if (maxScroll > 20) {
        ratio = Math.min(1, Math.max(0, scroller.scrollTop / maxScroll));
      } else {
        const docMax = document.documentElement.scrollHeight - window.innerHeight;
        const winScroll = window.scrollY || document.documentElement.scrollTop || 0;
        ratio = docMax > 20 ? Math.min(1, Math.max(0, winScroll / docMax)) : 0;
      }

      readingRatioRef.current = ratio;
      if (progressBarRef?.current) {
        progressBarRef.current.style.transform = `scaleX(${ratio})`;
      }
      if (focusProgressBarRef.current) {
        focusProgressBarRef.current.style.transform = `scaleX(${ratio})`;
      }

      progressStore.set(Math.round(ratio * 100));
    };

    const onScroll = () => {
      railRef.current?.setAttribute("data-reading-scrolling", "true");
      if (scrollIdleTimerRef.current) {
        clearTimeout(scrollIdleTimerRef.current);
      }
      scrollIdleTimerRef.current = setTimeout(() => {
        railRef.current?.removeAttribute("data-reading-scrolling");
      }, 1400);
      if (!raf) raf = requestAnimationFrame(update);
    };

    update();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      row?.removeAttribute("data-blog-reading");
      cancelAnimationFrame(raf);
      if (scrollIdleTimerRef.current) {
        clearTimeout(scrollIdleTimerRef.current);
      }
      scroller?.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [contextScrollerEl, sections, progressBarRef, progressStore]);

  // Escape key exits Reading Focus Mode cleanly
  useEffect(() => {
    if (!prefs.focusMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable ||
          target.closest('[role="dialog"], [role="menu"]'))
      ) {
        return;
      }
      setFocusMode(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [prefs.focusMode, setFocusMode]);

  // Keyboard (j/k) & click navigation for Paragraph Focus Mode
  useEffect(() => {
    const bodyEl = articleBodyRef.current;
    if (!bodyEl) return;

    const clearActive = () => {
      bodyEl
        .querySelectorAll<HTMLElement>('[data-reading-block][data-reading-active="true"]')
        .forEach((node) => node.removeAttribute("data-reading-active"));
    };

    if (!prefs.paragraphFocus) {
      clearActive();
      return;
    }

    const getBlocks = () =>
      Array.from(bodyEl.querySelectorAll<HTMLElement>("[data-reading-block]"));

    const setActiveBlock = (target: HTMLElement | undefined, scrollIntoView: boolean) => {
      if (!target) return;
      clearActive();
      target.setAttribute("data-reading-active", "true");
      if (scrollIntoView) {
        target.scrollIntoView({
          behavior: reduce ? "auto" : "smooth",
          block: "center",
        });
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key !== "j" && e.key !== "k") return;
      const blocks = getBlocks();
      if (blocks.length === 0) return;

      e.preventDefault();
      const currentIdx = blocks.findIndex(
        (b) => b.getAttribute("data-reading-active") === "true",
      );
      let nextIdx = 0;
      if (e.key === "j") {
        nextIdx = currentIdx < 0 ? 0 : Math.min(blocks.length - 1, currentIdx + 1);
      } else {
        nextIdx = currentIdx <= 0 ? 0 : currentIdx - 1;
      }
      setActiveBlock(blocks[nextIdx], true);
    };

    const onClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>(
        "[data-reading-block]",
      );
      if (!target || !bodyEl.contains(target)) return;
      setActiveBlock(target, false);
    };

    window.addEventListener("keydown", onKeyDown);
    bodyEl.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      bodyEl.removeEventListener("click", onClick);
      clearActive();
    };
  }, [prefs.paragraphFocus, reduce]);

  const scrollToSectionDirect = (id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    setActiveSection(id);
    const scroller = scrollerRef.current;
    if (scroller && scroller !== document.body && scroller !== document.documentElement) {
      const scrollerRect = scroller.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const offsetTop = targetRect.top - scrollerRect.top + scroller.scrollTop - 72;
      scroller.scrollTo({
        top: Math.max(0, offsetTop),
        behavior: reduce ? "auto" : "smooth",
      });
    } else {
      const topOffset = target.getBoundingClientRect().top + window.pageYOffset - 72;
      window.scrollTo({
        top: Math.max(0, topOffset),
        behavior: reduce ? "auto" : "smooth",
      });
    }
  };

  const scrollToTop = () => {
    if (scrollerRef.current && scrollerRef.current !== document.body) {
      scrollerRef.current.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    }
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };

  const handleShareArticle = () => {
    navigator.clipboard.writeText(globalThis.location.href);
    deskToast.success("Đã sao chép liên kết bài viết", {
      description: post?.title,
      duration: 2400,
    });
  };

  // Compute structured depth for PanelUI TableOfContents contour
  const explicitMeta = useMemo(() => {
    const map = new Map<string, { depth?: 0 | 1 | 2; level?: number; code?: boolean }>();
    for (const s of rawSections) {
      if (typeof s.depth === "number" || typeof s.level === "number" || s.code) {
        map.set(s.id, { depth: s.depth, level: s.level, code: s.code });
      }
    }
    return map;
  }, [rawSections]);

  // Discover nested ArticlePillarCard sub-headings under each <section> on client mount
  useEffect(() => {
    const bodyEl = articleBodyRef.current;
    if (!bodyEl) return;
    const subNodes = bodyEl.querySelectorAll<HTMLElement>("[data-toc-sub][id]");
    if (subNodes.length === 0) {
      setDiscoveredSubs((prev) => (Object.keys(prev).length === 0 ? prev : {}));
      return;
    }

    const topIds = new Set(sections.map((s) => s.id));
    const seenSubIds = new Set<string>();
    const grouped: Record<string, DiscoveredSubItem[]> = {};
    subNodes.forEach((node) => {
      if (node.getAttribute("data-toc-kind") === "pillar") return;
      const parentSection = node.closest("section[id]");
      const parentId = parentSection?.getAttribute("id");
      const title = node.getAttribute("data-toc-sub");
      const id = node.getAttribute("id");
      if (!parentId || !title || !id) return;
      if (topIds.has(id) || seenSubIds.has(id)) return;
      seenSubIds.add(id);
      if (!grouped[parentId]) grouped[parentId] = [];
      grouped[parentId].push({
        id,
        badge: node.getAttribute("data-toc-badge") || undefined,
        title,
      });
    });

    setDiscoveredSubs(grouped);
  }, [sections]);

  // Mark only the tables which need horizontal navigation at this reading width.
  useEffect(() => {
    const body = articleBodyRef.current;
    if (!body || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      for (const { target } of entries) {
        const box = target.matches("table") ? target.parentElement : target as HTMLElement;
        if (!box) continue;
        const wide = box.scrollWidth > box.clientWidth + 1;
        box.toggleAttribute("data-wide-table", wide);
        if (wide) {
          box.tabIndex = 0;
          box.setAttribute("role", "region");
          box.setAttribute("aria-label", "Bảng có thể cuộn ngang");
        } else {
          box.removeAttribute("tabindex");
          box.removeAttribute("role");
          box.removeAttribute("aria-label");
        }
      }
    });
    body.querySelectorAll('[data-slot="table-container"] > table').forEach((table) => {
      observer.observe(table);
      if (table.parentElement) observer.observe(table.parentElement);
    });
    return () => observer.disconnect();
  }, [children]);

  // Keep active TOC item comfortably inside the desktop TOC ScrollArea viewport
  useEffect(() => {
    const viewport = tocViewportRef.current;
    if (!viewport || !activeSection) return;
    const activeItem = viewport.querySelector<HTMLElement>(
      `[data-slot="table-of-contents-item"][data-value="${CSS.escape(activeSection)}"]`,
    );
    if (!activeItem) return;
    const vpRect = viewport.getBoundingClientRect();
    const itemRect = activeItem.getBoundingClientRect();
    const pad = 28;
    if (itemRect.top < vpRect.top + pad) {
      viewport.scrollTo({
        top: Math.max(0, viewport.scrollTop + (itemRect.top - vpRect.top) - pad),
        behavior: reduce ? "auto" : "smooth",
      });
    } else if (itemRect.bottom > vpRect.bottom - pad) {
      viewport.scrollTo({
        top: viewport.scrollTop + (itemRect.bottom - vpRect.bottom) + pad,
        behavior: reduce ? "auto" : "smooth",
      });
    }
  }, [activeSection, reduce]);

  const preparedTocItems = useMemo<PreparedTocItem[]>(() => {
    const catTotals = new Map<string, number>();
    for (const s of sections) {
      if (s.cat) catTotals.set(s.cat, (catTotals.get(s.cat) ?? 0) + 1);
    }

    const seenCats = new Set<string>();
    const out: PreparedTocItem[] = [];

    for (const s of sections) {
      const { badge: extractedBadge, cleanTitle } = cleanSectionTitle(s.label);
      const badge = s.badge || extractedBadge;
      const fullTitle = cleanTitle || s.label;
      const catCount = s.cat ? (catTotals.get(s.cat) ?? 0) : 0;
      const meta = explicitMeta.get(s.id);
      const title = meta?.code
        ? fullTitle
        : deriveShortTocLabel(fullTitle, catCount === 1 ? s.cat : undefined);

      let depth = 0;
      if (typeof meta?.depth === "number") {
        depth = meta.depth;
      } else if (typeof meta?.level === "number") {
        depth = Math.min(2, Math.max(0, meta.level - 1));
      } else if (s.cat && catCount > 1) {
        if (seenCats.has(s.cat)) {
          depth = 1;
        } else {
          seenCats.add(s.cat);
          depth = 0;
        }
      } else if (badge?.includes(".")) {
        depth = 1;
      }

      const sectionItem: PreparedTocItem = {
        id: s.id,
        badge,
        title,
        rawLabel: s.label,
        depth,
        code: meta?.code,
        cat: s.cat,
      };

      const subs = discoveredSubs[s.id] ?? [];
      const subItems: PreparedTocItem[] = subs.map((sub) => ({
        id: sub.id,
        parentId: s.id,
        badge: sub.badge,
        title: deriveShortTocLabel(sub.title),
        rawLabel: sub.title,
        depth: Math.min(2, depth + 1),
        cat: s.cat,
      }));

      out.push(sectionItem, ...subItems);
    }

    return out;
  }, [sections, explicitMeta, discoveredSubs]);

  const currentSection = useMemo(() => {
    const direct = sections.find((s) => s.id === activeSection);
    if (direct) return direct;
    for (const [parentId, subs] of Object.entries(discoveredSubs)) {
      if (subs.some((sub) => sub.id === activeSection)) {
        return sections.find((s) => s.id === parentId) || sections[0];
      }
    }
    return sections[0];
  }, [activeSection, sections, discoveredSubs]);

  const currentSectionIndex = useMemo(() => {
    const idx = sections.findIndex((s) => s.id === currentSection?.id);
    return idx >= 0 ? idx + 1 : 1;
  }, [currentSection?.id, sections]);

  const renderTocItemContent = (item: PreparedTocItem) => {
    if (item.code) {
      return <TableOfContents.Code className="text-xs">{item.title}</TableOfContents.Code>;
    }
    const showNum = item.badge && /^\d/.test(item.badge);
    return (
      <span className="flex min-w-0 items-baseline gap-2">
        {showNum && (
          <span className="shrink-0 font-mono text-xs tabular-nums opacity-60">{item.badge}</span>
        )}
        <span className="truncate">{item.title}</span>
      </span>
    );
  };

  const renderDesktopToc = () => (
    <TableOfContents
      root={scrollerEl}
      observe
      offset={90}
      variant="contour"
      defaultValue={activeSection}
      onValueChange={setActiveSection}
      aria-label="Mục lục bài viết"
      className="ps-0.5 pe-1"
    >
      <TableOfContents.List className="ms-1">
        {preparedTocItems.map((item) => (
          <TableOfContents.Item
            key={item.id}
            value={item.id}
            depth={item.depth}
          >
            <TableOfContents.Link
              href={`#${item.id}`}
              className="block py-[5px] font-sans text-heading leading-[1.35] min-w-0"
              title={item.rawLabel}
            >
              {renderTocItemContent(item)}
            </TableOfContents.Link>
          </TableOfContents.Item>
        ))}
      </TableOfContents.List>
    </TableOfContents>
  );

  const renderMobileToc = (onDone: () => void) => (
    <TableOfContents
      value={activeSection}
      observe={false}
      variant="contour"
      aria-label="Mục lục bài viết di động"
      className="ps-1 pe-1"
    >
      <TableOfContents.List className="ms-1">
        {preparedTocItems.map((item) => (
          <TableOfContents.Item key={item.id} value={item.id} depth={item.depth}>
            <TableOfContents.Link
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                onDone();
                scrollToSectionDirect(item.id);
              }}
              className="block py-2 font-sans text-[14.5px] leading-[1.38] min-w-0"
              title={item.rawLabel}
            >
              {renderTocItemContent(item)}
            </TableOfContents.Link>
          </TableOfContents.Item>
        ))}
      </TableOfContents.List>
    </TableOfContents>
  );

  const readerOptions = (
    <>
      <Menu.Group>
        <Menu.GroupLabel>Cỡ chữ</Menu.GroupLabel>
        <Menu.RadioGroup
          value={prefs.fontSize}
          onValueChange={(v) => setFontSize(v as BlogReaderSize)}
        >
          <Menu.RadioItem value="sm">Nhỏ</Menu.RadioItem>
          <Menu.RadioItem value="md">Tiêu chuẩn</Menu.RadioItem>
          <Menu.RadioItem value="lg">Lớn</Menu.RadioItem>
        </Menu.RadioGroup>
      </Menu.Group>
      <Menu.Separator />
      <Menu.Group>
        <Menu.GroupLabel>Kiểu chữ</Menu.GroupLabel>
        <Menu.RadioGroup
          value={prefs.fontFamily}
          onValueChange={(v) => setFontFamily(v as BlogReaderFont)}
        >
          <Menu.RadioItem value="serif">Serif (Source Serif 4)</Menu.RadioItem>
          <Menu.RadioItem value="sans">Sans (Inter)</Menu.RadioItem>
        </Menu.RadioGroup>
      </Menu.Group>
      <Menu.Separator />
      <Menu.Group>
        <Menu.GroupLabel>Bề mặt đọc</Menu.GroupLabel>
        <Menu.RadioGroup
          value={prefs.surface}
          onValueChange={(v) => setSurface(v as BlogReaderSurface)}
        >
          <Menu.RadioItem value="obsidian">Obsidian (AMOLED #000)</Menu.RadioItem>
          <Menu.RadioItem value="charcoal">Charcoal (Dịu mắt)</Menu.RadioItem>
          <Menu.RadioItem value="warm">Warm Paper (Ấm)</Menu.RadioItem>
        </Menu.RadioGroup>
      </Menu.Group>
      <Menu.Separator />
      <Menu.CheckboxItem
        checked={prefs.paragraphFocus}
        onCheckedChange={setParagraphFocus}
      >
        <span>Tập trung đoạn</span>
        <Menu.Shortcut>j/k</Menu.Shortcut>
      </Menu.CheckboxItem>
    </>
  );

  const renderReaderToolbar = (embedded = false) => (
    <Toolbar
      variant="inline"
      size="sm"
      aria-label="Thanh công cụ đọc bài"
      className={cn(
        "blog-reader-toolbar",
        embedded
          ? "border-0 bg-transparent p-0"
          : "border-0 bg-transparent p-0 -ms-1.5 text-muted-foreground opacity-80 hover:opacity-100 transition-opacity",
      )}
    >
      <Menu>
        <Toolbar.Button render={<Menu.Trigger />} label="Tùy chỉnh hiển thị đọc">
          <span className="font-serif text-[16px] font-semibold">Aa</span>
        </Toolbar.Button>
        <Menu.Content
          side="bottom"
          align="end"
          sideOffset={8}
          className="rounded-2xl"
        >
          {readerOptions}
        </Menu.Content>
      </Menu>

      <Toolbar.Button
        label={prefs.focusMode ? "Hiện mục lục (Esc)" : "Chế độ đọc"}
        onClick={toggleFocusMode}
      >
        {prefs.focusMode ? <Minimize2Icon /> : <Maximize2Icon />}
      </Toolbar.Button>

      <Toolbar.Button label="Sao chép liên kết" onClick={handleShareArticle}>
        <Share2Icon />
      </Toolbar.Button>

      <Toolbar.Button label="Lên đầu trang" onClick={scrollToTop}>
        <ArrowUpIcon />
      </Toolbar.Button>
    </Toolbar>
  );

  const outline = (
    <aside
      ref={railRef}
      aria-hidden={prefs.focusMode || undefined}
      className={cn(
        "blog-calm-rail hidden lg:flex lg:flex-col gap-3 self-start z-0 motion-reduce:transition-none",
        prefs.focusMode && "select-none",
      )}
    >
      <div className="shrink-0">
        <div className="flex items-center gap-2 text-body font-normal text-muted-foreground">
          <AlignLeftIcon className="size-3.5 shrink-0 opacity-80" aria-hidden="true" />
          <span>Mục lục</span>
        </div>
      </div>
      <ScrollArea viewportRef={tocViewportRef}>
        {renderDesktopToc()}
      </ScrollArea>
      <div className="shrink-0 space-y-2.5 pt-3 border-t border-border-subtle/70 opacity-75 hover:opacity-100 focus-within:opacity-100 transition-opacity">
        <ReadingProgressRail store={progressStore} totalReadMins={totalReadMins} />
        <div>{renderReaderToolbar(false)}</div>
      </div>
    </aside>
  );

  return (
    <BlogArticleThemeContext.Provider value={effectiveThemeColor}>
      <BlogSectionNumberContext.Provider value={sectionMap}>
        <div
          ref={pageRef}
          data-reader-size={prefs.fontSize}
          data-reader-font={prefs.fontFamily}
          data-reader-surface={prefs.surface}
          data-reader-focus-paragraphs={prefs.paragraphFocus ? "true" : "false"}
          data-reader-focus-mode={prefs.focusMode ? "true" : "false"}
          className="blog-typography relative space-y-4 pb-8 lg:pb-6"
        >
          {railHost ? createPortal(outline, railHost) : outline}
          <div className="min-w-0 space-y-6">
            <button
              type="button"
              onClick={() => setMobileTocOpen(true)}
              className="blog-toc-trigger lg:hidden flex w-full items-center justify-between rounded-lg border border-border px-4 py-[10px] sm:py-3 text-[15px] font-medium"
            >
              Mục lục bài viết
              <AlignLeftIcon className="size-4" />
            </button>
            {post?.subtitle && <p className="blog-intro">{post.subtitle}</p>}
            <div ref={articleBodyRef} className="blog-prose space-y-[28px] sm:space-y-[36px]">
              {children}
            </div>
            {showFooter && <BlogArticleFooter themeColor={effectiveThemeColor} />}
          </div>

          {/* Zero-reflow Floating Focus Mode Dock (Desktop) */}
          <div
            aria-hidden={!prefs.focusMode || undefined}
            className="hidden lg:flex justify-center sticky bottom-4 z-30 h-0 overflow-visible items-end pointer-events-none"
          >
            <div
              data-slot="focus-mode-dock"
              className={cn(
                "relative overflow-hidden rounded-full px-3.5 py-1.5 flex items-center gap-3 motion-reduce:transition-none",
                FROSTED_DOCK_SURFACE,
              )}
            >
              {renderReaderToolbar(true)}
              <span aria-hidden="true" className="h-3.5 w-px bg-border/70 shrink-0" />
              <ReadingProgressInline
                store={progressStore}
                totalReadMins={totalReadMins}
                emphasize
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-4 bottom-0 h-[2px] bg-border-subtle/40 rounded-full overflow-hidden"
              >
                <div
                  ref={focusProgressBarRef}
                  className="h-full w-full origin-left will-change-transform"
                  style={{
                    transform: `scaleX(${readingRatioRef.current || progressStore.get() / 100})`,
                    backgroundColor: "var(--cover-accent, var(--foreground))",
                  }}
                />
              </div>
            </div>
          </div>

          {/* Keep controls outside the scroll viewport so they never cover the article. */}
          {dockHost &&
            createPortal(
              <div data-slot="blog-dock-row" className="lg:hidden flex shrink-0 items-center justify-center px-3 py-1 border-t border-border-subtle bg-background">
                <div
                  data-slot="mobile-reader-dock"
                  className={cn(
                    "pointer-events-auto flex items-center gap-1 rounded-full p-1 flex-1 sm:flex-initial sm:w-auto sm:max-w-[420px] min-w-0",
                    FROSTED_DOCK_SURFACE,
                  )}
                >
                  <Sheet side="bottom" open={mobileTocOpen} onOpenChange={setMobileTocOpen}>
                    <Sheet.Trigger
                      render={
                        <button
                          type="button"
                          aria-label="Mở mục lục bài viết"
                          className="flex-1 min-w-0 h-9 rounded-full px-2.5 inline-flex items-center gap-2 text-left hover:bg-accent/65 dark:hover:bg-foreground/[0.08] transition-colors cursor-pointer"
                        />
                      }
                    >
                      <Badge variant={theme.badgeVariant} size="sm" className="font-mono tabular-nums shrink-0 px-1.5">
                        {currentSectionIndex}/{sections.length}
                      </Badge>
                      <span className="text-xs font-medium text-foreground truncate flex-1 min-w-0">
                        {deriveShortTocLabel(
                          cleanSectionTitle(currentSection?.label || "Mục lục").cleanTitle ||
                            currentSection?.label ||
                            "Mục lục",
                          currentSection?.cat,
                        )}
                      </span>
                      <MobileTocProgress store={progressStore} />
                    </Sheet.Trigger>

                    <Sheet.Content
                      size="full"
                    >
                      <MobileTocSheetHeader store={progressStore} sectionsCount={sections.length} />
                      <Sheet.Body className="space-y-3">
                        <MobileTocSheetProgress store={progressStore} color={theme.panelColor} />
                        <div className="pt-1">
                          {renderMobileToc(() => setMobileTocOpen(false))}
                        </div>
                      </Sheet.Body>
                    </Sheet.Content>
                  </Sheet>

                  <span aria-hidden="true" className="h-4 w-px bg-border/70 shrink-0" />

                  <Menu>
                    <Menu.Trigger
                      aria-label="Tùy chỉnh hiển thị đọc"
                      className="size-9 rounded-full inline-flex items-center justify-center shrink-0 hover:bg-accent/65 dark:hover:bg-foreground/[0.08] text-foreground/85 hover:text-foreground transition-colors cursor-pointer"
                    >
                      <span className="font-serif text-[16px] font-semibold leading-none">Aa</span>
                    </Menu.Trigger>
                    <Menu.Content
                      side="top"
                      align="end"
                      sideOffset={10}
                      className="rounded-2xl"
                    >
                      {readerOptions}
                    </Menu.Content>
                  </Menu>
                </div>

                <div
                  aria-hidden={!showBackToTop || undefined}
                  className={cn(
                    "shrink-0 flex items-center justify-end transition-[width,margin] duration-[280ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                    showBackToTop ? "w-11 ml-2 pointer-events-auto" : "w-0 ml-0 pointer-events-none",
                  )}
                >
                  <Button
                    variant="outline"
                    size="icon"
                    data-slot="mobile-reader-back-top"
                    tabIndex={showBackToTop ? 0 : -1}
                    onClick={scrollToTop}
                    className={cn(
                      "size-11 shrink-0 rounded-full border-border/80 bg-card/72 dark:bg-[rgb(8_8_8/0.82)] backdrop-blur-md backdrop-saturate-150 shadow-[var(--btn-frosted-shadow)] hover:not-disabled:bg-accent/75 dark:hover:not-disabled:bg-[rgb(20_20_20/0.90)]",
                      "transition-[opacity,transform,background-color,border-color] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                      showBackToTop ? "opacity-100 scale-100" : "opacity-0 scale-75",
                    )}
                    title="Trở về đầu trang"
                    aria-label="Trở về đầu trang"
                  >
                    <ArrowUpIcon className="size-4" />
                  </Button>
                </div>
              </div>,
              dockHost,
            )}
        </div>
      </BlogSectionNumberContext.Provider>
    </BlogArticleThemeContext.Provider>
  );
}

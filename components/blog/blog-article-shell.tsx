"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlignLeftIcon,
  ArrowUpIcon,
  CheckIcon,
  CopyIcon,
  Maximize2Icon,
  Minimize2Icon,
  QuoteIcon,
  SearchIcon,
  Share2Icon,
  XIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { parseReadMinutes } from "@/lib/blog/posts-data";
import { deskToast } from "@/lib/ui/toaster";
import { Alert, type AlertTone } from "@/components/panelui/alert";
import { Badge, type BadgeVariant } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Card } from "@/components/panelui/card";
import { Frame } from "@/components/panelui/frame";
import { ImageViewer, useImageViewerContext } from "@/components/panelui/image-viewer";
import { Input } from "@/components/panelui/input";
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

/* ============================================================ */
/* PANELUI EDITORIAL PRIMITIVES                                 */
/* ============================================================ */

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

  const { badge: extractedBadge, cleanTitle: parsedCleanTitle } = cleanSectionTitle(title);
  const displaySectionBadge = sectionBadge || sectionNumber?.badge || extractedBadge;
  const displayCategoryBadge = badge || sectionNumber?.category;
  const cleanTitle = parsedCleanTitle || title;
  const isNumericBadge = displaySectionBadge ? /^\d+(?:\.\d+)*$/.test(displaySectionBadge) : false;

  return (
    <section
      id={id}
      className={cn(
        "scroll-mt-20 space-y-5 border-t border-border-subtle pt-7 first:border-t-0 first:pt-0",
        className,
      )}
    >
      <header className="space-y-2">
        {(displayCategoryBadge || (displaySectionBadge && !isNumericBadge)) && (
          <div className="flex flex-wrap items-center gap-2">
            {displaySectionBadge && !isNumericBadge && (
              <Badge
                variant={theme.badgeVariant}
                size="sm"
                className="font-mono font-semibold uppercase tracking-wider"
              >
                {Icon && <Icon className="size-3 shrink-0" />}
                <span>{displaySectionBadge}</span>
              </Badge>
            )}
            {displayCategoryBadge && (
              <span className={cn("inline-flex items-center gap-1.5 text-micro font-mono font-semibold uppercase tracking-wider", theme.text)}>
                {Icon && (isNumericBadge || !displaySectionBadge) && (
                  <Icon className="size-3 shrink-0" />
                )}
                <span>{displayCategoryBadge}</span>
              </span>
            )}
          </div>
        )}

        <h2 className="text-xl sm:text-2xl lg:text-[26px] font-bold text-foreground tracking-tight leading-snug text-balance">
          {isNumericBadge && (
            <span className={cn("mr-2 font-mono tabular-nums", theme.text)}>
              {displaySectionBadge}.
            </span>
          )}
          {cleanTitle}
        </h2>

        {subtitle && (
          <p className="text-sm leading-relaxed text-muted-foreground max-w-3xl font-normal text-pretty">
            {subtitle}
          </p>
        )}
      </header>

      <div className="space-y-4">{children}</div>
    </section>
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
      className={cn(
        "relative overflow-hidden p-4 sm:p-6 space-y-3.5 transition-colors",
        styles.surface,
        variant !== "default" && "pl-5 sm:pl-7",
        className,
      )}
    >
      {styles.bar && (
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-3 left-0 w-[3px] rounded-r-full",
            styles.bar,
          )}
        />
      )}
      {children}
    </Card>
  );
}

const PARAGRAPH_SIZE_CLASS: Record<BlogReaderSize, string> = {
  sm: "text-[14.5px] sm:text-[15px] leading-[1.76]",
  md: "text-[15.5px] sm:text-[16.5px] leading-[1.82] sm:leading-[1.86]",
  lg: "text-[17px] sm:text-[18px] leading-[1.88]",
};

export function ArticleParagraph({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { prefs } = useBlogReaderPrefs();
  return (
    <p
      className={cn(
        prefs.fontFamily === "sans" ? "font-sans" : "font-serif",
        PARAGRAPH_SIZE_CLASS[prefs.fontSize],
        "text-foreground/90 font-normal tracking-[0.005em]",
        className,
      )}
    >
      {children}
    </p>
  );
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
    <Alert tone={tone} variant="plain" className={cn(purpleOverride, className)}>
      <Alert.Icon>{Icon ? <Icon /> : undefined}</Alert.Icon>
      {title && (
        <Alert.Title className="text-sm sm:text-base font-semibold tracking-tight">
          {title}
        </Alert.Title>
      )}
      <Alert.Description className="text-[15px] sm:text-[16px] leading-[1.75] text-foreground/90 space-y-2">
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
  title,
  children,
  badgeColor = "blue",
  className,
}: {
  pillarNumber: number | string;
  title: string;
  children: React.ReactNode;
  badgeColor?: "blue" | "indigo" | "emerald" | "amber" | "red" | "slate" | "purple";
  className?: string;
}) {
  const pillarId = `pillar-${slugifyId(String(pillarNumber))}-${slugifyId(title)}`;
  return (
    <Card
      id={pillarId}
      data-toc-sub={title}
      data-toc-badge={`T${pillarNumber}`}
      className={cn("scroll-mt-24 overflow-hidden", className)}
    >
      <Card.Header className="pb-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={PILLAR_BADGE_MAP[badgeColor]} size="sm" className="font-mono uppercase">
            Trụ cột {pillarNumber}
          </Badge>
          <Card.Title as="h3" className="text-sm sm:text-base font-semibold">
            {title}
          </Card.Title>
        </div>
      </Card.Header>
      <Card.Content className="text-[14px] sm:text-[15px] leading-relaxed text-foreground/85 space-y-2">
        {children}
      </Card.Content>
    </Card>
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
  const handleCopyClick = () => {
    if (!onCopy) return;
    onCopy();
    deskToast.success("Đã sao chép trích dẫn", { duration: 2000 });
  };

  return (
    <Frame variant="band" className={className}>
      <Frame.Header>
        <Frame.Title className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-warn">
          <QuoteIcon className="size-4 text-warn shrink-0" />
          <span>{context || "Trích dẫn"}</span>
        </Frame.Title>
        {onCopy && (
          <Frame.Action>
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
          </Frame.Action>
        )}
      </Frame.Header>
      <Frame.Panel className="p-4 sm:p-5">
        <blockquote className="text-[14.5px] sm:text-[16px] italic text-foreground/95 border-l-2 border-warning pl-3.5 py-1 leading-[1.7] font-serif">
          {quote}
        </blockquote>
      </Frame.Panel>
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
  maxHeight = "max-h-[520px] sm:max-h-[600px]",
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

  const trigger = (
    <ImageViewer.Trigger
      src={src}
      alt={alt}
      caption={caption}
      radius={12}
      className={cn(
        "group relative w-full overflow-hidden rounded-xl border border-border-subtle hover:border-border-strong transition-colors cursor-zoom-in bg-card/85 p-2 sm:p-3 flex items-center justify-center",
        className,
      )}
    >
      <img
        src={src}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        className={cn(
          "w-auto max-w-full h-auto object-contain block mx-auto rounded-lg transition-transform duration-300 group-hover:scale-[1.01] dark:brightness-[0.94] dark:contrast-[1.03]",
          maxHeight,
        )}
      />
    </ImageViewer.Trigger>
  );

  return (
    <figure
      className={cn(
        "my-6 sm:my-7 space-y-2.5 flex flex-col items-center w-full",
        containerClassName,
      )}
    >
      {viewerCtx ? (
        trigger
      ) : (
        <ImageViewer closeLabel="Đóng trình xem ảnh">{trigger}</ImageViewer>
      )}

      {caption && (
        <figcaption className="text-center text-xs sm:text-[13px] leading-relaxed text-muted-foreground text-balance px-2 max-w-2xl">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

/* ============================================================ */
/* BLOG ARTICLE SHELL                                           */
/* ============================================================ */

interface PreparedTocItem {
  id: string;
  badge?: string;
  title: string;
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

  const { post, scrollerEl: contextScrollerEl } = useBlogPostMeta();
  const {
    prefs,
    setFontFamily,
    setFontSize,
    toggleFocusMode,
  } = useBlogReaderPrefs();

  const [activeSection, setActiveSection] = useState<string>(sections[0]?.id || "");
  const [searchFilter, setSearchFilter] = useState("");
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [readingProgress, setReadingProgress] = useState(0);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [scrollerEl, setScrollerEl] = useState<HTMLElement | null>(contextScrollerEl);
  const [discoveredSubs, setDiscoveredSubs] = useState<Record<string, DiscoveredSubItem[]>>({});

  const pageRef = useRef<HTMLDivElement>(null);
  const articleBodyRef = useRef<HTMLDivElement>(null);
  const tocViewportRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLElement | null>(contextScrollerEl);
  const reduce = useReducedMotion();
  const theme = getBlogTheme(themeColor);

  const totalReadMins = useMemo(
    () => parseReadMinutes(readTime || post?.readTime || "") || 10,
    [readTime, post?.readTime],
  );
  const remainingMins = useMemo(
    () =>
      readingProgress >= 98
        ? 0
        : Math.max(1, Math.ceil(totalReadMins * (1 - readingProgress / 100))),
    [totalReadMins, readingProgress],
  );
  const remainingLabel = remainingMins === 0 ? "Đã đọc xong" : `~${remainingMins} phút còn lại`;

  useEffect(() => {
    setMounted(true);
  }, []);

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

    let raf = 0;
    const update = () => {
      raf = 0;
      const isScrolled = (scroller.scrollTop || 0) > 200 || (window.scrollY || 0) > 200;
      setShowBackToTop(isScrolled);

      const maxScroll = scroller.scrollHeight - scroller.clientHeight;
      if (maxScroll > 20) {
        const pct = Math.min(100, Math.max(0, Math.round((scroller.scrollTop / maxScroll) * 100)));
        setReadingProgress(pct);
      } else {
        const docMax = document.documentElement.scrollHeight - window.innerHeight;
        const winScroll = window.scrollY || document.documentElement.scrollTop || 0;
        setReadingProgress(
          docMax > 20 ? Math.min(100, Math.max(0, Math.round((winScroll / docMax) * 100))) : 0,
        );
      }
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    update();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      scroller?.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [contextScrollerEl, sections]);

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

    const grouped: Record<string, DiscoveredSubItem[]> = {};
    subNodes.forEach((node) => {
      const parentSection = node.closest("section[id]");
      const parentId = parentSection?.getAttribute("id");
      const title = node.getAttribute("data-toc-sub");
      const id = node.getAttribute("id");
      if (!parentId || !title || !id) return;
      if (!grouped[parentId]) grouped[parentId] = [];
      grouped[parentId].push({
        id,
        badge: node.getAttribute("data-toc-badge") || undefined,
        title,
      });
    });

    setDiscoveredSubs(grouped);
  }, [sections]);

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

    const q = searchFilter.trim().toLowerCase();
    const seenCats = new Set<string>();
    const out: PreparedTocItem[] = [];

    for (const s of sections) {
      const { badge: extractedBadge, cleanTitle } = cleanSectionTitle(s.label);
      const badge = s.badge || extractedBadge;
      const title = cleanTitle || s.label;
      const meta = explicitMeta.get(s.id);

      let depth = 0;
      if (typeof meta?.depth === "number") {
        depth = meta.depth;
      } else if (typeof meta?.level === "number") {
        depth = Math.min(2, Math.max(0, meta.level - 1));
      } else if (s.cat && (catTotals.get(s.cat) ?? 0) > 1) {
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
        badge: sub.badge,
        title: sub.title,
        rawLabel: sub.title,
        depth: Math.min(2, depth + 1),
        cat: s.cat,
      }));

      if (!q) {
        out.push(sectionItem, ...subItems);
      } else {
        const sectionMatches =
          sectionItem.rawLabel.toLowerCase().includes(q) ||
          (sectionItem.cat && sectionItem.cat.toLowerCase().includes(q));
        const matchingSubs = subItems.filter((sub) => sub.rawLabel.toLowerCase().includes(q));
        if (sectionMatches) {
          out.push(sectionItem, ...(matchingSubs.length > 0 ? matchingSubs : subItems));
        } else if (matchingSubs.length > 0) {
          out.push(sectionItem, ...matchingSubs);
        }
      }
    }

    return out;
  }, [sections, searchFilter, explicitMeta, discoveredSubs]);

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

  const renderTocItemContent = (item: PreparedTocItem) =>
    item.code ? (
      <TableOfContents.Code className="text-xs">{item.title}</TableOfContents.Code>
    ) : (
      <span className="line-clamp-2 leading-snug">{item.title}</span>
    );

  const renderDesktopToc = () => (
    <TableOfContents
      key={`contour-${searchFilter}-${preparedTocItems.length}`}
      root={scrollerEl}
      observe
      offset={140}
      variant="contour"
      defaultValue={sections[0]?.id}
      onValueChange={setActiveSection}
      aria-label="Mục lục bài viết"
      className="ps-2.5 pe-1"
    >
      <TableOfContents.Title className="mb-1.5 flex items-center gap-2 text-xs font-medium normal-case tracking-normal text-muted-foreground">
        <AlignLeftIcon className="size-3.5 shrink-0" />
        <span>Trên trang này</span>
      </TableOfContents.Title>
      <TableOfContents.List>
        {preparedTocItems.map((item) => (
          <TableOfContents.Item key={item.id} value={item.id} depth={item.depth}>
            <TableOfContents.Link
              href={`#${item.id}`}
              className={cn(
                "block py-1.5 leading-snug min-w-0",
                item.depth === 0 ? "text-[13px]" : "text-[12.5px]",
              )}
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
      className="ps-2.5"
    >
      <TableOfContents.List>
        {preparedTocItems.map((item) => (
          <TableOfContents.Item key={item.id} value={item.id} depth={item.depth}>
            <TableOfContents.Link
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                onDone();
                scrollToSectionDirect(item.id);
              }}
              className={cn(
                "block py-1.5 leading-snug min-w-0",
                item.depth === 0 ? "text-[13px]" : "text-[12.5px]",
              )}
              title={item.rawLabel}
            >
              {renderTocItemContent(item)}
            </TableOfContents.Link>
          </TableOfContents.Item>
        ))}
      </TableOfContents.List>
    </TableOfContents>
  );

  const renderReaderToolbar = (floating = false) => (
    <Toolbar
      variant={floating ? "floating" : "inline"}
      size="sm"
      aria-label="Thanh công cụ đọc bài"
      className={cn(
        !floating && "rounded-xl border border-border-subtle bg-card/60 px-1.5 py-1",
      )}
    >
      <Toolbar.Group
        value={prefs.fontFamily}
        onValueChange={(v) => setFontFamily(v as BlogReaderFont)}
        aria-label="Kiểu chữ đọc"
      >
        <Toolbar.Tool value="serif" label="Phông chữ Serif (Báo chí)" className="px-2">
          <span className="font-serif text-[11px] font-semibold">Serif</span>
        </Toolbar.Tool>
        <Toolbar.Tool value="sans" label="Phông chữ Sans (Hiện đại)" className="px-2">
          <span className="font-sans text-[11px] font-semibold">Sans</span>
        </Toolbar.Tool>
      </Toolbar.Group>

      <Toolbar.Separator />

      <Toolbar.Group
        value={prefs.fontSize}
        onValueChange={(v) => setFontSize(v as BlogReaderSize)}
        aria-label="Cỡ chữ đọc"
      >
        <Toolbar.Tool value="sm" label="Cỡ chữ nhỏ">
          <span className="font-mono text-[10px] font-semibold">S</span>
        </Toolbar.Tool>
        <Toolbar.Tool value="md" label="Cỡ chữ tiêu chuẩn">
          <span className="font-mono text-[11px] font-semibold">M</span>
        </Toolbar.Tool>
        <Toolbar.Tool value="lg" label="Cỡ chữ lớn">
          <span className="font-mono text-xs font-semibold">L</span>
        </Toolbar.Tool>
      </Toolbar.Group>

      <Toolbar.Separator />

      <Toolbar.Button
        label={prefs.focusMode ? "Hiện mục lục bên phải" : "Chế độ đọc tập trung"}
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

  return (
    <BlogArticleThemeContext.Provider value={themeColor}>
      <BlogSectionNumberContext.Provider value={sectionMap}>
        <div ref={pageRef} className="relative space-y-6 pb-8">
          <div
            className={cn(
              "grid grid-cols-1 items-start gap-10 xl:gap-12",
              !prefs.focusMode && "lg:grid-cols-[minmax(0,1fr)_240px] xl:grid-cols-[minmax(0,1fr)_260px]",
            )}
          >
            {/* Main Prose Column (Left on Desktop for natural F-pattern reading) */}
            <div
              className={cn(
                "min-w-0 space-y-7",
                prefs.focusMode && "max-w-3xl mx-auto w-full",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                {renderReaderToolbar(prefs.focusMode)}
                <span className="inline-flex items-center gap-1.5 text-micro font-mono tabular-nums text-muted-foreground">
                  <span className="inline-flex items-baseline">
                    <RollingNumber value={readingProgress} locales="en-US" />
                    <span>%</span>
                  </span>
                  <span>·</span>
                  <span>{remainingLabel}</span>
                </span>
              </div>

              <div ref={articleBodyRef} className="space-y-8">{children}</div>

              {showFooter && <BlogArticleFooter themeColor={themeColor} />}
            </div>

            {/* Desktop Borderless Sticky Right Reading Rail (PanelUI TableOfContents contour) */}
            {!prefs.focusMode && (
              <aside className="hidden lg:block sticky top-[72px] self-start">
                <ScrollArea
                  fade
                  viewportRef={tocViewportRef}
                  className="max-h-[calc(100vh-128px)]"
                >
                  {renderDesktopToc()}
                </ScrollArea>
              </aside>
            )}
          </div>

          {/* Floating Bottom-Right TOC Trigger + PanelUI Sheet (Mobile & Tablet) */}
          {mounted &&
            typeof document !== "undefined" &&
            createPortal(
              <div className="lg:hidden fixed bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))] sm:bottom-22 md:bottom-12 right-3 sm:right-6 z-40 flex items-center gap-2 max-w-[calc(100vw-1.5rem)] pointer-events-auto">
                <AnimatePresence>
                  {showBackToTop && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                    >
                      <Button
                        variant="outline"
                        size="icon-sm"
                        onClick={scrollToTop}
                        className="rounded-full bg-card/95 backdrop-blur-md"
                        title="Trở về đầu trang"
                        aria-label="Trở về đầu trang"
                      >
                        <ArrowUpIcon className="size-4" />
                      </Button>
                    </motion.div>
                  )}
                </AnimatePresence>

                <Sheet side="bottom" open={mobileTocOpen} onOpenChange={setMobileTocOpen}>
                  <Sheet.Trigger
                    render={
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-full bg-card/95 backdrop-blur-md gap-2 pl-2 pr-3 max-w-[calc(100vw-5.5rem)]"
                      />
                    }
                  >
                    <Badge variant={theme.badgeVariant} size="sm" className="font-mono tabular-nums">
                      {currentSectionIndex}/{sections.length}
                    </Badge>
                    <span className="text-xs font-medium truncate">
                      {currentSection?.label || "Mục lục"}
                    </span>
                    <span className="text-micro font-mono tabular-nums text-muted-foreground shrink-0">
                      {readingProgress}%
                    </span>
                  </Sheet.Trigger>

                  <Sheet.Content size="half">
                    <Sheet.Header
                      title="Mục lục bài viết"
                      description={`${sections.length} phần · ${readingProgress}% đã đọc`}
                    />
                    <Sheet.Body className="space-y-3">
                      <Progress
                        size="xs"
                        color={theme.panelColor}
                        value={readingProgress}
                        aria-label="Tiến độ đọc bài"
                      />

                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <ButtonGroup aria-label="Phông chữ">
                          <Button
                            variant={prefs.fontFamily === "serif" ? "secondary" : "outline"}
                            size="xs"
                            onClick={() => setFontFamily("serif")}
                            className="font-serif"
                          >
                            Serif
                          </Button>
                          <Button
                            variant={prefs.fontFamily === "sans" ? "secondary" : "outline"}
                            size="xs"
                            onClick={() => setFontFamily("sans")}
                            className="font-sans"
                          >
                            Sans
                          </Button>
                        </ButtonGroup>
                      </div>

                      <Input.Group size="sm">
                        <Input.Addon>
                          <SearchIcon className="size-3.5" />
                        </Input.Addon>
                        <Input
                          value={searchFilter}
                          onChange={(e) => setSearchFilter(e.target.value)}
                          placeholder="Lọc phần..."
                          aria-label="Lọc mục lục"
                        />
                        {searchFilter && (
                          <Input.Addon align="end">
                            <button
                              type="button"
                              onClick={() => setSearchFilter("")}
                              aria-label="Xóa lọc mục lục"
                              className="text-muted-foreground hover:text-foreground cursor-pointer"
                            >
                              <XIcon className="size-3" />
                            </button>
                          </Input.Addon>
                        )}
                      </Input.Group>

                      <div className="pt-1">
                        {renderMobileToc(() => setMobileTocOpen(false))}
                      </div>
                    </Sheet.Body>
                  </Sheet.Content>
                </Sheet>
              </div>,
              document.body,
            )}
        </div>
      </BlogSectionNumberContext.Provider>
    </BlogArticleThemeContext.Provider>
  );
}

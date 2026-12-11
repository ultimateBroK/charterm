"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  PlayIcon,
  PauseIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Maximize2Icon,
  Minimize2Icon,
  GridIcon,
  CheckIcon,
  CopyIcon,
  LayersIcon,
  MessageSquareIcon,
  XIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { deskToast } from "@/lib/ui/toaster";
import { Alert } from "@/components/panelui/alert";
import { Badge, type BadgeVariant } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Card } from "@/components/panelui/card";
import { FROSTED_WINDOW_SURFACE } from "@/components/panelui/frosted-surface";
import { Frame } from "@/components/panelui/frame";
import { ImageViewer, useImageViewerContext } from "@/components/panelui/image-viewer";
import { Progress } from "@/components/panelui/progress";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { ScrollArea } from "@/components/panelui/scroll-area";
import { Toolbar } from "@/components/panelui/toolbar";

/* ------------------------------------------------------------------ */
/* Reusable Type Definitions                                           */
/* ------------------------------------------------------------------ */

export type SlideAccentRole = "primary" | "info" | "success" | "warning" | "destructive";

export interface SlidePoint {
  label: string;
  content: string;
  subpoints?: string[];
  highlight?: boolean;
}

export interface SlideItem {
  id: number;
  badge: string;
  category: string;
  title: string;
  subtitle?: string;
  presenterInfo?: string;
  points: SlidePoint[];
  speakerNotes?: string;
  imageSrc: string;
  imageAlt?: string;
  imageCaption?: string;
  accentRole?: SlideAccentRole;
  themeGradient?: string;
  accentColor?: string;
}

export interface SlideDeckProps {
  slides: SlideItem[];
  deckTitle?: string;
  deckSubtitle?: string;
  versionTag?: string;
  autoplayInterval?: number;
  className?: string;
  initialSlideIndex?: number;
}

function resolveSlideRole(slide: SlideItem): SlideAccentRole {
  if (slide.accentRole) return slide.accentRole;
  const legacy = slide.accentColor?.toLowerCase() ?? "";
  if (legacy.includes("rose") || legacy.includes("red")) return "destructive";
  if (legacy.includes("amber") || legacy.includes("orange")) return "warning";
  if (legacy.includes("emerald") || legacy.includes("green") || legacy.includes("teal")) {
    return "success";
  }
  if (legacy.includes("blue") || legacy.includes("indigo") || legacy.includes("cyan")) {
    return "info";
  }
  return "primary";
}

function roleToBadgeVariant(role: SlideAccentRole): BadgeVariant {
  return role === "primary" ? "default" : role;
}

function SlideImagePreview({
  src,
  alt,
  caption,
  isFs,
}: {
  src: string;
  alt: string;
  caption?: string;
  isFs: boolean;
}) {
  const viewerCtx = useImageViewerContext();
  const trigger = (
    <ImageViewer.Trigger
      src={src}
      alt={alt}
      caption={caption}
      radius={12}
      className={cn(
        "group relative block w-full flex-1 cursor-zoom-in overflow-hidden rounded-xl border border-border-subtle bg-muted/30 text-left",
        isFs ? "min-h-[200px] sm:min-h-[240px] lg:min-h-[280px]" : "min-h-[200px] sm:min-h-[240px]",
      )}
    >
      <img
        src={src}
        alt={alt}
        className="absolute inset-0 size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        loading="lazy"
        decoding="async"
      />
    </ImageViewer.Trigger>
  );

  return viewerCtx ? (
    trigger
  ) : (
    <ImageViewer closeLabel="Đóng trình xem ảnh">{trigger}</ImageViewer>
  );
}

/* ------------------------------------------------------------------ */
/* Reusable SlideDeck Presentation Component                          */
/* ------------------------------------------------------------------ */

export function SlideDeck({
  slides,
  deckTitle = "Slidev Deck",
  deckSubtitle = "Bản thuyết trình trực quan",
  versionTag = "v2026.08",
  autoplayInterval = 7000,
  className,
  initialSlideIndex = 0,
}: SlideDeckProps) {
  const [currentSlideIndex, setCurrentSlideIndex] = useState(initialSlideIndex);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedSlide, setCopiedSlide] = useState(false);
  const [mounted, setMounted] = useState(false);
  const slideDotItemRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const dot = slideDotItemRefs.current[currentSlideIndex];
    if (dot) {
      dot.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  }, [currentSlideIndex, reduceMotion]);

  const totalSlides = slides.length;
  const currentSlide = slides[currentSlideIndex] || slides[0];

  const goToNext = useCallback(() => {
    if (totalSlides === 0) return;
    setCurrentSlideIndex((prev) => (prev + 1) % totalSlides);
  }, [totalSlides]);

  const goToPrev = useCallback(() => {
    if (totalSlides === 0) return;
    setCurrentSlideIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
  }, [totalSlides]);

  const goToSlide = (idx: number) => {
    if (idx >= 0 && idx < totalSlides) {
      setCurrentSlideIndex(idx);
      setShowGrid(false);
    }
  };

  useEffect(() => {
    if (isFullscreen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isFullscreen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable)) {
        return;
      }

      if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
        e.preventDefault();
        goToNext();
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        goToPrev();
      } else if (e.key === "Escape") {
        if (showGrid) setShowGrid(false);
        else if (showNotes) setShowNotes(false);
        else if (isFullscreen) setIsFullscreen(false);
      } else if (e.key.toLowerCase() === "g") {
        setShowGrid((prev) => !prev);
      } else if (e.key.toLowerCase() === "n") {
        setShowNotes((prev) => !prev);
      } else if (e.key.toLowerCase() === "f") {
        setIsFullscreen((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [goToNext, goToPrev, showGrid, showNotes, isFullscreen]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setCurrentSlideIndex((prev) => {
        if (prev >= totalSlides - 1) {
          setIsPlaying(false);
          setIsFullscreen(false);
          return 0;
        }
        return prev + 1;
      });
    }, autoplayInterval);
    return () => clearInterval(timer);
  }, [isPlaying, totalSlides, autoplayInterval]);

  const handleCopyMarkdown = () => {
    if (!currentSlide) return;
    const md = `# ${currentSlide.badge}: ${currentSlide.category}
**Tiêu đề:** ${currentSlide.title}
${currentSlide.subtitle ? `**Phụ đề:** ${currentSlide.subtitle}\n` : ""}${
      currentSlide.presenterInfo ? `**Người trình bày / Thời gian:** ${currentSlide.presenterInfo}\n` : ""
    }
${currentSlide.points
  .map((p) => {
    let text = `*   **${p.label}:** ${p.content}`;
    if (p.subpoints && p.subpoints.length > 0) {
      text += "\n" + p.subpoints.map((sp) => `    *   ${sp}`).join("\n");
    }
    return text;
  })
  .join("\n\n")}

---
**Hình ảnh minh họa:** ${currentSlide.imageCaption || ""} (${currentSlide.imageSrc})
${currentSlide.speakerNotes ? `**Ghi chú:** *${currentSlide.speakerNotes}*` : ""}
`;
    navigator.clipboard.writeText(md);
    setCopiedSlide(true);
    deskToast.success("Đã sao chép Markdown slide", {
      description: currentSlide.title,
      duration: 2000,
    });
    setTimeout(() => setCopiedSlide(false), 2000);
  };

  if (!currentSlide || totalSlides === 0) {
    return null;
  }

  const currentRole = resolveSlideRole(currentSlide);
  const progressPct = Math.round(((currentSlideIndex + 1) / totalSlides) * 100);

  const renderBrandIdentity = (isFs: boolean) => (
    <div className="flex items-center gap-2.5 min-w-0">
      <div
        className={cn(
          "flex items-center justify-center rounded-lg bg-primary/12 text-primary border border-primary/25 shrink-0",
          isFs ? "size-8" : "size-7",
        )}
      >
        <LayersIcon className="size-4" />
      </div>
      <div className="flex flex-col min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-mono text-xs sm:text-sm font-semibold uppercase tracking-wider text-foreground truncate">
            {deckTitle}
          </span>
          {versionTag && (
            <Badge variant="secondary" size="sm" className="hidden sm:inline-flex font-mono shrink-0">
              {versionTag}
            </Badge>
          )}
        </div>
        {deckSubtitle && (
          <span className="text-[11px] text-muted-foreground font-mono hidden lg:inline-block truncate max-w-[280px]">
            {deckSubtitle}
          </span>
        )}
      </div>
    </div>
  );

  const renderControls = (isFs: boolean) => (
    <div className="flex items-center gap-2 shrink-0">
      <Badge variant="outline" size="sm" className="hidden sm:inline-flex font-mono tabular-nums">
        <RollingNumber value={currentSlideIndex + 1} locales="en-US" />
        <span>&nbsp;/ {totalSlides}</span>
      </Badge>

      <Toolbar variant="inline" size="sm" aria-label="Điều khiển thuyết trình">
        <Toolbar.Button
          label={
            isPlaying
              ? "Tạm dừng tự động chạy"
              : `Tự động chạy Slide (${autoplayInterval / 1000}s)`
          }
          onClick={() => setIsPlaying((v) => !v)}
          className={cn(isPlaying && "bg-primary/15 text-primary")}
        >
          {isPlaying ? <PauseIcon /> : <PlayIcon />}
        </Toolbar.Button>

        {currentSlide.speakerNotes && (
          <Toolbar.Button
            label="Ghi chú người trình bày"
            shortcut="N"
            onClick={() => setShowNotes((v) => !v)}
            className={cn(showNotes && "bg-info/15 text-info")}
          >
            <MessageSquareIcon />
          </Toolbar.Button>
        )}

        <Toolbar.Button
          label="Tổng quan danh sách Slide"
          shortcut="G"
          onClick={() => setShowGrid((v) => !v)}
          className={cn(showGrid && "bg-primary/15 text-primary")}
        >
          <GridIcon />
        </Toolbar.Button>

        <Toolbar.Button label="Sao chép Markdown Slide" onClick={handleCopyMarkdown}>
          {copiedSlide ? <CheckIcon className="text-success" /> : <CopyIcon />}
        </Toolbar.Button>

        <Toolbar.Separator />

        <Toolbar.Button
          label={isFs ? "Thu nhỏ" : "Toàn màn hình"}
          shortcut="F"
          onClick={() => setIsFullscreen((v) => !v)}
          className={cn(isFs && "bg-primary/15 text-primary")}
        >
          {isFs ? <Minimize2Icon /> : <Maximize2Icon />}
        </Toolbar.Button>
      </Toolbar>
    </div>
  );

  const renderSlideBody = (isFs: boolean) => (
    <div className="relative flex-1 min-h-0 flex flex-col">
      <div
        className={cn(
          "relative flex-1 min-h-0 flex flex-col justify-between overflow-y-auto w-full",
          isFs
            ? "max-w-[96vw] xl:max-w-[94vw] 2xl:max-w-[92vw] mx-auto px-4 sm:px-8 lg:px-12 py-4 sm:py-6"
            : "p-4 sm:p-6 min-h-[440px]",
        )}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={currentSlide.id}
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
            transition={{ duration: reduceMotion ? 0 : 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col justify-between h-full w-full flex-1 min-h-0"
          >
            <div className="flex flex-col flex-1 min-h-0 justify-between gap-4 sm:gap-5">
              {/* Slide Header */}
              <div className={cn("space-y-2 shrink-0", isFs && "space-y-2.5")}>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={roleToBadgeVariant(currentRole)}
                    dot
                    size={isFs ? "md" : "sm"}
                    className="font-mono uppercase"
                  >
                    {currentSlide.badge}: {currentSlide.category}
                  </Badge>
                  {currentSlide.presenterInfo && (
                    <Badge variant="secondary" size={isFs ? "md" : "sm"} className="font-mono">
                      {currentSlide.presenterInfo}
                    </Badge>
                  )}
                </div>

                <h3
                  className={cn(
                    "font-bold text-foreground tracking-tight leading-tight text-balance",
                    isFs
                      ? "text-xl sm:text-2xl lg:text-4xl xl:text-[42px]"
                      : "text-lg sm:text-xl lg:text-2xl",
                  )}
                >
                  {currentSlide.title}
                </h3>

                {currentSlide.subtitle && (
                  <p
                    className={cn(
                      "text-muted-foreground font-normal leading-relaxed max-w-4xl text-pretty",
                      isFs ? "text-sm sm:text-base" : "text-xs sm:text-sm",
                    )}
                  >
                    {currentSlide.subtitle}
                  </p>
                )}
              </div>

              {/* 2-Column Stage */}
              <div
                className={cn(
                  "grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 items-stretch",
                  isFs ? "gap-4 sm:gap-6 lg:gap-8" : "gap-4 sm:gap-5",
                )}
              >
                {/* Points Column */}
                <div
                  className={cn(
                    "lg:col-span-7 flex flex-col justify-between min-h-0",
                    isFs ? "gap-3" : "gap-2.5",
                  )}
                >
                  {currentSlide.points.map((point, idx) => (
                    <Card
                      key={idx}
                      size="sm"
                      className={cn(
                        "flex-1 justify-center transition-colors leading-relaxed",
                        isFs ? "p-3.5 sm:p-4 text-xs sm:text-sm lg:text-base" : "p-3 sm:p-3.5 text-xs sm:text-sm",
                        point.highlight
                          ? "border-primary/40 bg-primary/6"
                          : "border-border-subtle",
                      )}
                    >
                      <div className="flex items-start gap-2.5 sm:gap-3">
                        <span
                          aria-hidden="true"
                          className={cn(
                            "rounded-full shrink-0 mt-1.5",
                            isFs ? "size-2 sm:size-2.5" : "size-2",
                            point.highlight ? "bg-primary" : "bg-muted-foreground/60",
                          )}
                        />
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <div>
                            <strong className="text-foreground font-semibold">{point.label}: </strong>
                            <span className="text-foreground/85">{point.content}</span>
                          </div>

                          {point.subpoints && point.subpoints.length > 0 && (
                            <ul
                              className={cn(
                                "space-y-1 pl-3 border-l-2 border-border-strong text-muted-foreground mt-1.5",
                                isFs ? "text-xs sm:text-sm" : "text-xs",
                              )}
                            >
                              {point.subpoints.map((sub, sIdx) => (
                                <li key={sIdx} className="flex items-start gap-2">
                                  <span className="text-primary font-semibold">•</span>
                                  <span>{sub}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>

                {/* Illustration Column */}
                <div className="lg:col-span-5 flex flex-col justify-between min-h-0 gap-2">
                  <SlideImagePreview
                    src={currentSlide.imageSrc}
                    alt={currentSlide.imageAlt || currentSlide.title}
                    caption={currentSlide.imageCaption}
                    isFs={isFs}
                  />

                  <div className="flex items-center justify-between gap-2 text-micro font-mono text-muted-foreground px-1 shrink-0">
                    <span className="truncate font-sans">
                      {currentSlide.imageCaption || currentSlide.imageAlt || "Ảnh minh họa"}
                    </span>
                    <span className="text-primary font-semibold tabular-nums shrink-0">
                      Slide {currentSlide.id}/{totalSlides}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Speaker Notes */}
            <AnimatePresence>
              {showNotes && currentSlide.speakerNotes && (
                <motion.div
                  initial={reduceMotion ? { opacity: 1 } : { opacity: 0, height: 0, marginTop: 0 }}
                  animate={{ opacity: 1, height: "auto", marginTop: isFs ? 16 : 12 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0, marginTop: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.2 }}
                  className="overflow-hidden shrink-0"
                >
                  <Alert tone="info" variant="plain">
                    <Alert.Icon>
                      <MessageSquareIcon />
                    </Alert.Icon>
                    <Alert.Title className="flex items-center justify-between gap-2 text-xs font-mono uppercase tracking-wider">
                      <span>Ghi chú diễn giả (Speaker Notes)</span>
                      <span className="text-[11px] font-normal normal-case text-muted-foreground">
                        Ấn phím N để đóng
                      </span>
                    </Alert.Title>
                    <Alert.Description className={cn("leading-relaxed", isFs ? "text-xs sm:text-sm" : "text-xs")}>
                      {currentSlide.speakerNotes}
                    </Alert.Description>
                  </Alert>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Slide Overview Grid Overlay */}
      <AnimatePresence>
        {showGrid && (
          <motion.div
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0 }}
            className={cn("absolute inset-0 z-40 border-0 rounded-none p-4 sm:p-6 flex flex-col min-h-0", FROSTED_WINDOW_SURFACE)}
          >
            <div className="flex items-center justify-between pb-3 border-b border-border-subtle mb-4 shrink-0">
              <div className="flex items-center gap-2 text-sm sm:text-base font-semibold text-foreground font-mono">
                <GridIcon className="size-4 text-primary" />
                <span>Danh sách {totalSlides} Slide Thuyết trình</span>
              </div>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => setShowGrid(false)}
                className="font-mono"
              >
                <XIcon className="size-3.5" />
                <span>Đóng (Esc)</span>
              </Button>
            </div>

            <ScrollArea fade className="flex-1 min-h-0">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pb-2">
                {slides.map((slide, idx) => {
                  const isActive = idx === currentSlideIndex;
                  const slideRole = resolveSlideRole(slide);
                  return (
                    <Card
                      key={slide.id}
                      size="sm"
                      render={<button type="button" onClick={() => goToSlide(idx)} />}
                      className={cn(
                        "text-left p-3 transition-colors flex flex-col justify-between gap-2.5 cursor-pointer",
                        isActive
                          ? "border-primary bg-primary/8"
                          : "border-border-subtle hover:border-border-strong hover:bg-muted/35",
                      )}
                    >
                      <div className="flex gap-3">
                        <img
                          src={slide.imageSrc}
                          alt={slide.imageAlt || slide.title}
                          className="w-20 h-16 rounded-lg object-cover border border-border-subtle shrink-0"
                        />
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <Badge variant={roleToBadgeVariant(slideRole)} size="sm" className="font-mono">
                              {slide.badge}
                            </Badge>
                            <span className="text-[11px] font-mono text-muted-foreground truncate">
                              {slide.category}
                            </span>
                          </div>
                          <h4 className="text-xs sm:text-sm font-semibold text-foreground line-clamp-2 leading-snug">
                            {slide.title}
                          </h4>
                        </div>
                      </div>
                      <div className="text-[11px] font-mono text-muted-foreground flex items-center justify-between pt-2 border-t border-border-subtle">
                        <span>{slide.points.length} ý cốt lõi</span>
                        <span className="text-primary font-semibold">Xem slide →</span>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </ScrollArea>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Progress & Step Dots */}
      <div className="border-t border-border-subtle bg-muted/25 px-3 sm:px-5 py-2 space-y-2 shrink-0">
        <Progress
          size="xs"
          color="primary"
          value={progressPct}
          aria-label="Tiến độ bài thuyết trình"
        />
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          {slides.map((slide, idx) => {
            const isActive = idx === currentSlideIndex;
            return (
              <button
                key={slide.id}
                type="button"
                ref={(el) => {
                  slideDotItemRefs.current[idx] = el;
                }}
                onClick={() => goToSlide(idx)}
                aria-label={`Chuyển đến Slide ${slide.id}: ${slide.title}`}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-200 cursor-pointer shrink-0",
                  isActive
                    ? isFs
                      ? "w-10 sm:w-16 bg-primary"
                      : "w-8 sm:w-12 bg-primary"
                    : "w-3 sm:w-4 bg-muted-foreground/25 hover:bg-muted-foreground/50",
                )}
                title={`Slide ${slide.id}: ${slide.title}`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderFooterContent = (isFs: boolean) => (
    <div className="flex items-center justify-between gap-2 w-full">
      <div className="hidden md:flex items-center gap-3 font-mono text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-border bg-card px-1.5 font-mono text-[11px] text-muted-foreground">
            ←
          </kbd>
          <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-border bg-card px-1.5 font-mono text-[11px] text-muted-foreground">
            →
          </kbd>
          <span>Di chuyển</span>
        </span>
        <span>·</span>
        <span className="flex items-center gap-1">
          <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-border bg-card px-1.5 font-mono text-[11px] text-muted-foreground">
            Space
          </kbd>
          <span>Tiếp</span>
        </span>
        <span>·</span>
        <span className="flex items-center gap-1">
          <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-border bg-card px-1.5 font-mono text-[11px] text-muted-foreground">
            F
          </kbd>
          <span>{isFs ? "Thu nhỏ" : "Full màn"}</span>
        </span>
        {currentSlide.speakerNotes && (
          <>
            <span>·</span>
            <span className="flex items-center gap-1">
              <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-border bg-card px-1.5 font-mono text-[11px] text-muted-foreground">
                N
              </kbd>
              <span>Ghi chú</span>
            </span>
          </>
        )}
      </div>

      <div className="flex md:hidden text-xs font-mono tabular-nums text-muted-foreground">
        <span>
          Slide {currentSlideIndex + 1} / {totalSlides}
        </span>
      </div>

      <ButtonGroup aria-label="Điều hướng slide">
        <Button variant="outline" size="sm" onClick={goToPrev}>
          <ChevronLeftIcon className="size-3.5" />
          <span>Trước</span>
        </Button>
        <Button variant="default" size="sm" onClick={goToNext}>
          <span>Tiếp</span>
          <ChevronRightIcon className="size-3.5" />
        </Button>
      </ButtonGroup>
    </div>
  );

  return (
    <>
      <div className={cn("w-full relative my-6", className)}>
        <Frame variant="band">
          <Frame.Header className="flex items-center justify-between gap-2">
            {renderBrandIdentity(false)}
            <Frame.Action>{renderControls(false)}</Frame.Action>
          </Frame.Header>

          <Frame.Panel className="p-0">{renderSlideBody(false)}</Frame.Panel>

          <Frame.Footer>{renderFooterContent(false)}</Frame.Footer>
        </Frame>
      </div>

      {mounted &&
        typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {isFullscreen && (
              <motion.div
                key="slide-deck-fullscreen-portal"
                initial={reduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
                transition={{ duration: reduceMotion ? 0 : 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="fixed inset-0 z-[80] w-screen h-screen bg-background text-foreground flex flex-col justify-between overflow-hidden select-none"
                onWheel={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b border-border-subtle bg-muted/40 px-4 sm:px-8 lg:px-12 py-2.5 shrink-0 gap-2">
                  {renderBrandIdentity(true)}
                  {renderControls(true)}
                </div>

                {renderSlideBody(true)}

                <div className="border-t border-border-subtle bg-muted/40 px-4 sm:px-8 lg:px-12 py-2.5 shrink-0">
                  {renderFooterContent(true)}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}

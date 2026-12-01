"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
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
  ImageIcon,
  XIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/panelui/button";
import { Badge } from "@/components/panelui/badge";

/* ------------------------------------------------------------------ */
/* Reusable Type Definitions                                           */
/* ------------------------------------------------------------------ */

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

  useEffect(() => {
    setMounted(true);
  }, []);

  // Auto-scroll active slide progress step indicator into view
  useEffect(() => {
    const dot = slideDotItemRefs.current[currentSlideIndex];
    if (dot) {
      dot.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  }, [currentSlideIndex]);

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

  // Lock body scroll when fullscreen is active
  useEffect(() => {
    if (isFullscreen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isFullscreen]);

  // Keyboard navigation shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA"].includes((e.target as HTMLElement)?.tagName)) return;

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

  // Autoplay effect - Stops and exits fullscreen when reaching the end of the deck
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setCurrentSlideIndex((prev) => {
        if (prev >= totalSlides - 1) {
          // Reached the final slide: stop autoplay and exit fullscreen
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
    const md = `# 📊 ${currentSlide.badge}: ${currentSlide.category}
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
    setTimeout(() => setCopiedSlide(false), 2000);
  };

  if (!currentSlide || totalSlides === 0) {
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* Slide View Content (Shared between Inline & Fullscreen)            */
  /* ------------------------------------------------------------------ */
  const renderSlideContent = (isFs: boolean) => (
    <div
      className={cn(
        "relative overflow-hidden bg-slate-950 text-white flex flex-col",
        isFs
          ? "w-full h-full justify-between"
          : "rounded-2xl sm:rounded-3xl border border-border/70 dark:border-border-subtle shadow-xl backdrop-blur-xl min-h-[560px]"
      )}
    >
      {/* Top Ambient Glow */}
      <div className="absolute top-0 inset-x-0 h-40 bg-gradient-to-b from-blue-500/15 via-indigo-500/5 to-transparent pointer-events-none" />

      {/* Top Bar Header Navigation - Responsive for Portrait & Landscape */}
      <div
        className={cn(
          "relative z-10 flex items-center justify-between border-b border-border-subtle bg-slate-900/95 backdrop-blur-xl shrink-0 gap-2",
          isFs ? "px-4 sm:px-8 lg:px-12 py-2.5 sm:py-3.5" : "px-3 sm:px-6 py-2.5"
        )}
      >
        {/* Deck Brand & Title */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div
            className={cn(
              "flex items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-500/25 shrink-0",
              isFs ? "size-8 sm:size-9" : "size-7.5 sm:size-8"
            )}
          >
            <LayersIcon className="size-4 sm:size-4.5" />
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="font-black uppercase tracking-wider bg-gradient-to-r from-blue-400 to-indigo-300 bg-clip-text text-transparent text-xs sm:text-sm whitespace-nowrap">
                {deckTitle}
              </span>
              {versionTag && (
                <span className="hidden xs:inline-block text-[10px] sm:text-xs px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-mono font-bold shrink-0">
                  {versionTag}
                </span>
              )}
            </div>
            {deckSubtitle && (
              <span className="text-[11px] sm:text-xs text-zinc-400 font-mono hidden lg:inline-block truncate max-w-[200px] xl:max-w-[320px]">
                {deckSubtitle}
              </span>
            )}
          </div>
        </div>

        {/* Slide Counter (Center) */}
        <div
          className={cn(
            "flex items-center gap-1 rounded-full bg-white/5 border border-border-subtle font-mono shrink-0",
            isFs ? "px-3 py-1 text-xs sm:text-sm font-semibold" : "px-2.5 py-0.5 text-xs"
          )}
        >
          <span className="text-blue-400 font-bold">
            {String(currentSlideIndex + 1).padStart(2, "0")}
          </span>
          <span className="text-zinc-500">/</span>
          <span className="text-zinc-400">{String(totalSlides).padStart(2, "0")}</span>
        </div>

        {/* Deck Actions Toolbar - Adaptive Icons & Labels */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsPlaying(!isPlaying)}
            className={cn(
              "font-medium transition-all text-zinc-300 hover:text-white hover:bg-white/10 cursor-pointer h-8 px-2 sm:px-2.5 text-xs rounded-lg",
              isPlaying && "bg-blue-600/30 text-blue-300 border border-blue-500/40"
            )}
            title={isPlaying ? "Tạm dừng tự động chạy" : `Tự động chạy Slide (${autoplayInterval / 1000}s)`}
          >
            {isPlaying ? <PauseIcon className="size-3.5" /> : <PlayIcon className="size-3.5" />}
            <span className="hidden xl:inline ml-1.5">{isPlaying ? "Pause" : "Play"}</span>
          </Button>

          {currentSlide.speakerNotes && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowNotes(!showNotes)}
              className={cn(
                "font-medium transition-all text-zinc-300 hover:text-white hover:bg-white/10 cursor-pointer h-8 px-2 sm:px-2.5 text-xs rounded-lg",
                showNotes && "bg-indigo-600/30 text-indigo-300 border border-indigo-500/40"
              )}
              title="Ghi chú người trình bày (Phím N)"
            >
              <MessageSquareIcon className="size-3.5" />
              <span className="hidden xl:inline ml-1.5">Ghi chú</span>
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowGrid(!showGrid)}
            className={cn(
              "font-medium transition-all text-zinc-300 hover:text-white hover:bg-white/10 cursor-pointer h-8 px-2 sm:px-2.5 text-xs rounded-lg",
              showGrid && "bg-white/20 text-white"
            )}
            title="Tổng quan danh sách Slide (Phím G)"
          >
            <GridIcon className="size-3.5" />
            <span className="hidden xl:inline ml-1.5">Slides</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopyMarkdown}
            className="font-medium text-zinc-300 hover:text-white hover:bg-white/10 cursor-pointer h-8 px-2 sm:px-2.5 rounded-lg text-xs"
            title="Sao chép Markdown Slide hiện tại"
          >
            {copiedSlide ? <CheckIcon className="size-3.5 text-emerald-400" /> : <CopyIcon className="size-3.5" />}
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className={cn(
              "font-medium transition-all cursor-pointer shadow-sm h-8 px-2.5 sm:px-3 rounded-lg text-xs",
              isFs
                ? "bg-blue-600 hover:bg-blue-500 text-white font-bold"
                : "text-zinc-300 hover:text-white hover:bg-white/10"
            )}
            title={isFs ? "Thu nhỏ (Esc / F)" : "Toàn màn hình (Fullscreen - Phím F)"}
          >
            {isFs ? (
              <>
                <Minimize2Icon className="size-3.5" />
                <span className="hidden sm:inline ml-1.5">Thu nhỏ</span>
              </>
            ) : (
              <>
                <Maximize2Icon className="size-3.5" />
                <span className="hidden sm:inline ml-1.5">Full màn</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Main Slide Content Canvas */}
      <div
        className={cn(
          "relative flex-1 min-h-0 flex flex-col justify-between overflow-y-auto w-full",
          isFs
            ? "max-w-[96vw] xl:max-w-[94vw] 2xl:max-w-[92vw] mx-auto px-4 sm:px-8 lg:px-12 py-3 sm:py-5"
            : "p-4 sm:p-6 lg:p-8 min-h-[440px]"
        )}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={currentSlide.id}
            initial={{ opacity: 0, y: 10, filter: "blur(3px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -10, filter: "blur(3px)" }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col justify-between h-full w-full flex-1 min-h-0"
          >
            {/* Main Content Area (Header + 2-Column Grid) */}
            <div className="flex flex-col flex-1 min-h-0 justify-between gap-3 sm:gap-5">
              {/* Header: Badge, Presenter info, Title & Subtitle */}
              <div className={cn("space-y-1.5 shrink-0", isFs && "space-y-2")}>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className={cn(
                      "rounded-lg font-mono font-bold tracking-wider uppercase bg-white/5",
                      isFs ? "text-xs sm:text-sm px-3 py-0.5" : "text-xs px-2.5 py-0.5",
                      currentSlide.accentColor || "text-blue-400 border-blue-500/40"
                    )}
                  >
                    📊 {currentSlide.badge}: {currentSlide.category}
                  </Badge>
                  {currentSlide.presenterInfo && (
                    <Badge
                      variant="secondary"
                      className={cn(
                        "bg-white/10 text-zinc-300 font-mono",
                        isFs ? "text-xs sm:text-sm px-3 py-0.5" : "text-[11px] px-2.5 py-0.5"
                      )}
                    >
                      {currentSlide.presenterInfo}
                    </Badge>
                  )}
                </div>

                {/* Title */}
                <h3
                  className={cn(
                    "font-black text-white tracking-tight leading-tight",
                    isFs ? "text-xl sm:text-2xl lg:text-4xl xl:text-5xl" : "text-lg sm:text-xl lg:text-2xl"
                  )}
                >
                  {currentSlide.title}
                </h3>

                {/* Subtitle */}
                {currentSlide.subtitle && (
                  <p
                    className={cn(
                      "text-zinc-300 font-medium leading-relaxed max-w-5xl",
                      isFs ? "text-xs sm:text-sm lg:text-base" : "text-xs sm:text-sm"
                    )}
                  >
                    {currentSlide.subtitle}
                  </p>
                )}
              </div>

              {/* 2-Column Presentation Layout: Left (Points) + Right (Clean Photo & Caption) */}
              <div
                className={cn(
                  "grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 items-stretch",
                  isFs ? "gap-4 sm:gap-6 lg:gap-8 xl:gap-10" : "gap-4 sm:gap-5"
                )}
              >
                {/* Left Column: Bullet Points */}
                <div
                  className={cn(
                    "lg:col-span-7 flex flex-col justify-between min-h-0",
                    isFs ? "gap-2.5 sm:gap-3 lg:gap-3.5" : "gap-2.5"
                  )}
                >
                  {currentSlide.points.map((point, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.25, delay: idx * 0.05 }}
                      className={cn(
                        "rounded-2xl border transition-colors duration-200 leading-relaxed flex-1 flex flex-col justify-center",
                        isFs
                          ? "p-3.5 sm:p-4 lg:p-5 text-xs sm:text-sm lg:text-base xl:text-lg"
                          : "p-3 sm:p-3.5 text-xs sm:text-sm",
                        point.highlight
                          ? "bg-gradient-to-r from-blue-900/50 via-indigo-900/40 to-slate-900/50 border-blue-500/50 text-blue-100 shadow-xl shadow-blue-500/10"
                          : "bg-white/[0.04] border-border-subtle text-zinc-200 hover:bg-white/[0.07]"
                      )}
                    >
                      <div className="flex items-start gap-2.5 sm:gap-3.5">
                        <span
                          className={cn(
                            "rounded-full bg-blue-400 shrink-0 shadow-md shadow-blue-400/80 mt-1.5",
                            isFs ? "size-2 sm:size-2.5 lg:size-3" : "size-2"
                          )}
                        />
                        <div className="space-y-1.5 flex-1">
                          <div>
                            <strong className="text-white font-bold">{point.label}: </strong>
                            <span className="text-zinc-200">{point.content}</span>
                          </div>

                          {/* Subpoints */}
                          {point.subpoints && point.subpoints.length > 0 && (
                            <ul
                              className={cn(
                                "space-y-1.5 pl-3 border-l-2 border-blue-500/40 text-zinc-300 mt-1.5",
                                isFs ? "text-xs sm:text-sm lg:text-base" : "text-xs"
                              )}
                            >
                              {point.subpoints.map((sub, sIdx) => (
                                <li key={sIdx} className="flex items-start gap-2">
                                  <span className="text-blue-400 font-bold">•</span>
                                  <span>{sub}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>

                {/* Right Column: Clean Illustration Photograph & Footer Metadata */}
                <div className="lg:col-span-5 flex flex-col justify-between min-h-0 gap-2">
                  <div
                    className={cn(
                      "relative overflow-hidden rounded-2xl sm:rounded-3xl border border-border-subtle bg-slate-900/80 shadow-xl group flex-1",
                      isFs
                        ? "min-h-[180px] sm:min-h-[220px] lg:min-h-[260px] shadow-blue-900/25 ring-1 ring-white/10"
                        : "min-h-[180px] sm:min-h-[220px]"
                    )}
                  >
                    <img
                      src={currentSlide.imageSrc}
                      alt={currentSlide.imageAlt || currentSlide.title}
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      loading="lazy"
                    />
                  </div>

                  <div
                    className={cn(
                      "flex items-center justify-between font-mono text-zinc-400 px-1 shrink-0",
                      isFs ? "text-[11px] sm:text-xs" : "text-[10px] sm:text-[11px]"
                    )}
                  >
                    <span className="truncate max-w-[220px] sm:max-w-[320px] text-zinc-300 font-sans">
                      {currentSlide.imageCaption || currentSlide.imageAlt || "Ảnh minh họa"}
                    </span>
                    <span className="text-blue-400 font-bold ml-2 shrink-0">
                      Slide {currentSlide.id}/{totalSlides}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Speaker Notes Overlay */}
            <AnimatePresence>
              {showNotes && currentSlide.speakerNotes && (
                <motion.div
                  initial={{ opacity: 0, height: 0, marginTop: 0 }}
                  animate={{ opacity: 1, height: "auto", marginTop: isFs ? 16 : 12 }}
                  exit={{ opacity: 0, height: 0, marginTop: 0 }}
                  transition={{ duration: 0.25, ease: [0.25, 1, 0.5, 1] }}
                  className="overflow-hidden shrink-0"
                >
                  <div
                    className={cn(
                      "rounded-2xl border border-indigo-500/40 bg-indigo-950/60 backdrop-blur-xl",
                      isFs ? "p-3.5 sm:p-4" : "p-3 sm:p-3.5"
                    )}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div
                        className={cn(
                          "flex items-center gap-2 font-bold text-indigo-300 uppercase tracking-wider",
                          isFs ? "text-xs sm:text-sm" : "text-xs"
                        )}
                      >
                        <MessageSquareIcon className="size-3.5 text-indigo-400" />
                        <span>Ghi chú diễn giả (Speaker Notes)</span>
                      </div>
                      <span className="text-[10px] sm:text-xs font-mono text-zinc-400">Ấn phím N để đóng</span>
                    </div>
                    <p
                      className={cn(
                        "text-indigo-100/90 leading-relaxed",
                        isFs ? "text-xs sm:text-sm" : "text-xs"
                      )}
                    >
                      {currentSlide.speakerNotes}
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Slide Overview Grid Modal */}
      <AnimatePresence>
        {showGrid && (
          <motion.div
            initial={{ opacity: 0, backdropFilter: "blur(0px)" }}
            animate={{ opacity: 1, backdropFilter: "blur(16px)" }}
            exit={{ opacity: 0, backdropFilter: "blur(0px)" }}
            className="absolute inset-0 z-40 bg-slate-950/95 p-4 sm:p-8 overflow-y-auto flex flex-col"
          >
            <div className="flex items-center justify-between pb-4 border-b border-border-subtle mb-5 shrink-0 max-w-7xl mx-auto w-full">
              <div className="flex items-center gap-2.5 text-base sm:text-lg font-bold text-white">
                <GridIcon className="size-4.5 text-blue-400" />
                <span>Danh sách {totalSlides} Slide Thuyết trình</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowGrid(false)}
                className="text-xs sm:text-sm text-zinc-400 hover:text-white cursor-pointer"
              >
                <XIcon className="size-3.5 mr-1" />
                Đóng (Esc)
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-7xl mx-auto w-full">
              {slides.map((slide, idx) => (
                <button
                  key={slide.id}
                  onClick={() => goToSlide(idx)}
                  className={cn(
                    "text-left p-3.5 rounded-2xl border transition-all relative group flex flex-col justify-between overflow-hidden cursor-pointer",
                    idx === currentSlideIndex
                      ? "bg-blue-600/25 border-blue-500 ring-2 ring-blue-500/40 shadow-lg shadow-blue-500/20"
                      : "bg-white/[0.04] border-border-subtle hover:bg-white/[0.09] hover:border-border-strong"
                  )}
                >
                  <div className="flex gap-3.5">
                    <img
                      src={slide.imageSrc}
                      alt={slide.imageAlt || slide.title}
                      className="w-20 h-16 rounded-xl object-cover border border-border-strong shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between text-xs font-mono text-zinc-400 mb-1">
                        <span className="font-bold text-blue-400">{slide.badge}</span>
                        <span className="truncate max-w-[140px]">{slide.category}</span>
                      </div>
                      <h4 className="text-xs sm:text-sm font-bold text-white line-clamp-2 leading-snug">
                        {slide.title}
                      </h4>
                    </div>
                  </div>
                  <div className="text-xs text-zinc-400 font-mono flex items-center justify-between pt-2 mt-2 border-t border-border-subtle">
                    <span>{slide.points.length} ý cốt lõi</span>
                    <span className="group-hover:text-blue-300 font-semibold">Xem slide →</span>
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Slide Progress Step Indicators (Clickable) */}
      <div
        className={cn(
          "relative border-t border-border-subtle flex items-center gap-1.5 sm:gap-2 overflow-x-auto scroll-smooth shrink-0 bg-slate-900/70",
          isFs ? "px-4 sm:px-8 lg:px-12 py-2 sm:py-2.5" : "px-3 sm:px-6 py-2"
        )}
      >
        {slides.map((slide, idx) => (
          <button
            key={slide.id}
            ref={(el) => {
              slideDotItemRefs.current[idx] = el;
            }}
            onClick={() => goToSlide(idx)}
            className={cn(
              "h-1.5 sm:h-2 rounded-full transition-all duration-300 cursor-pointer",
              idx === currentSlideIndex
                ? isFs
                  ? "w-10 sm:w-20 bg-blue-400 shadow-md shadow-blue-400/90"
                  : "w-8 sm:w-16 bg-blue-400 shadow-sm shadow-blue-400/80"
                : isFs
                ? "w-3 sm:w-5 bg-white/20 hover:bg-white/40"
                : "w-2.5 sm:w-4 bg-white/20 hover:bg-white/40"
            )}
            title={`Slide ${slide.id}: ${slide.title}`}
          />
        ))}
      </div>

      {/* Slide Deck Bottom Navigation Footer */}
      <div
        className={cn(
          "relative z-10 flex items-center justify-between border-t border-border-subtle bg-slate-900/95 backdrop-blur-xl shrink-0 gap-2",
          isFs ? "px-4 sm:px-8 lg:px-12 py-2.5 sm:py-3.5" : "px-3 sm:px-6 py-2.5"
        )}
      >
        {/* Quick keyboard shortcuts guide */}
        <div
          className={cn(
            "hidden md:flex items-center gap-3 font-mono text-zinc-400",
            isFs ? "text-xs sm:text-sm" : "text-xs"
          )}
        >
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white font-bold text-xs">←</kbd>
            <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white font-bold text-xs">→</kbd>
            <span>Di chuyển</span>
          </span>
          <span>•</span>
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white font-bold text-xs">Space</kbd>
            <span>Next</span>
          </span>
          <span>•</span>
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white font-bold text-xs">F</kbd>
            <span>{isFs ? "Thu nhỏ" : "Full màn"}</span>
          </span>
          {currentSlide.speakerNotes && (
            <>
              <span>•</span>
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white font-bold text-xs">N</kbd>
                <span>Ghi chú</span>
              </span>
            </>
          )}
        </div>

        <div className="flex md:hidden text-xs font-mono text-zinc-400">
          <span>Slide {currentSlideIndex + 1} / {totalSlides}</span>
        </div>

        {/* Prev / Next Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={goToPrev}
            className={cn(
              "border-border-strong bg-white/5 hover:bg-white/15 text-white font-semibold cursor-pointer h-8 px-2.5 sm:px-3 text-xs sm:text-sm rounded-lg"
            )}
          >
            <ChevronLeftIcon className="size-3.5 mr-1" />
            <span>Trước</span>
          </Button>

          <Button
            variant="default"
            size="sm"
            onClick={goToNext}
            className={cn(
              "bg-blue-600 hover:bg-blue-500 text-white font-bold shadow-md shadow-blue-600/30 cursor-pointer h-8 px-3 sm:px-4 text-xs sm:text-sm rounded-lg"
            )}
          >
            <span>Tiếp</span>
            <ChevronRightIcon className="size-3.5 ml-1" />
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Inline Embedded Deck inside Page / Article */}
      <div className={cn("w-full relative", className)}>
        {renderSlideContent(false)}
      </div>

      {/* True Viewport Fullscreen Portal directly attached to document.body */}
      {mounted && typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {isFullscreen && (
            <motion.div
              key="slide-deck-fullscreen-portal"
              initial={{ opacity: 0, scale: 0.95, filter: "blur(8px)" }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, scale: 0.95, filter: "blur(8px)" }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-0 z-[99999] w-screen h-screen bg-slate-950 text-white flex flex-col justify-between overflow-hidden select-none"
              onWheel={(e) => e.stopPropagation()}
            >
              {renderSlideContent(true)}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}

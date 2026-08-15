"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BookOpenIcon,
  GraduationCapIcon,
} from "lucide-react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";

import type { Chapter, Indicator, Localized } from "@/lib/academy";
import { cn } from "@/lib/utils";

import { chapterIcon, useL10n } from "./academy-utils";
import { BlockRenderer } from "./block-renderer";
import { PageHeader } from "../page-header";

type AdjacentChapter = { slug: string; icon: string; title: Localized };

const EASE = [0.22, 1, 0.36, 1] as const;

function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.5, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

export function AcademyChapterPage({
  chapter,
  indicators,
  prev,
  next,
}: {
  chapter: Chapter;
  indicators: Indicator[];
  prev?: AdjacentChapter | null;
  next?: AdjacentChapter | null;
}) {
  const { locale, pick } = useL10n();
  const Icon = chapterIcon(chapter.icon);
  const pageRef = useRef<HTMLDivElement>(null);
  const progress = useMotionValue(0);
  const scaleX = useSpring(progress, { stiffness: 140, damping: 30, mass: 0.4 });
  const [active, setActive] = useState(chapter.sections[0]?.id ?? "");

  // Scroll-spy + progress bar driven by the desk shell's INNER scroller
  // (window scrolling never fires on desk pages — see content-pages.md).
  useEffect(() => {
    let scroller: HTMLElement | null = pageRef.current?.parentElement ?? null;
    while (scroller && scroller !== document.body) {
      const st = getComputedStyle(scroller);
      if (/(auto|scroll)/.test(st.overflowY) && scroller.scrollHeight > scroller.clientHeight + 50) break;
      scroller = scroller.parentElement;
    }
    if (!scroller || scroller === document.body) scroller = document.scrollingElement as HTMLElement;
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = scroller.scrollHeight - scroller.clientHeight;
      progress.set(max > 0 ? scroller.scrollTop / max : 0);

      // Check if user is scrolled to the bottom of container or window
      const isScrollerAtBottom = max > 20 && scroller.scrollTop >= max - 48;
      const docHeight = document.documentElement.scrollHeight;
      const winHeight = window.innerHeight;
      const winScroll = window.scrollY || document.documentElement.scrollTop || 0;
      const isWinAtBottom = docHeight - winHeight > 20 && winScroll + winHeight >= docHeight - 48;

      if ((isScrollerAtBottom || isWinAtBottom) && chapter.sections.length > 0) {
        setActive(chapter.sections[chapter.sections.length - 1].id);
        return;
      }

      const mid = scroller.getBoundingClientRect().top + scroller.clientHeight * 0.35;
      let current: string = chapter.sections[0]?.id ?? "";
      for (const s of chapter.sections) {
        const node = document.getElementById(s.id);
        if (node && node.getBoundingClientRect().top <= mid) current = s.id;
      }
      setActive(current);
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
      scroller.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [chapter.sections, progress]);

  return (
    <div ref={pageRef} className="flex flex-col gap-2 sm:gap-2.5">
      {/* Progress bar */}
      <motion.div
        style={{ scaleX }}
        className="sticky top-0 z-40 h-[3px] origin-left rounded-full bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-400"
      />

      <PageHeader
        title={pick({ en: "Academy", vi: "Học viện" })}
        description={pick({
          en: "Trading education — from first concepts to advanced methods.",
          vi: "Phổ cập kiến thức trading — từ khái niệm đầu tiên đến phương pháp nâng cao.",
        })}
      />

      {/* Hero */}
      <Reveal>
        <div className="relative overflow-hidden rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.04] p-4 sm:p-5">
          <div className="pointer-events-none absolute -right-10 -top-12 size-40 rounded-full bg-emerald-500/10 blur-3xl" />
          <div className="relative flex items-start gap-3.5">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500 ring-1 ring-emerald-500/25">
              <Icon className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-500 ring-1 ring-emerald-500/25">
                  {pick({ en: "Chapter", vi: "Chương" })} {chapter.slug}
                </span>
                <Link
                  href="/academy"
                  className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:text-foreground"
                >
                  <GraduationCapIcon className="size-3" />
                  {pick({ en: "Academy home", vi: "Về trang chủ" })}
                </Link>
              </div>
              <h2 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">{pick(chapter.title)}</h2>
              {chapter.tagline.en || chapter.tagline.vi ? (
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">{pick(chapter.tagline)}</p>
              ) : null}
            </div>
          </div>
        </div>
      </Reveal>

      {/* Sticky section chips */}
      {chapter.sections.length > 0 ? (
        <nav className="sticky top-2 z-30 flex flex-wrap gap-1 rounded-2xl border border-border/40 bg-background/85 p-1.5 backdrop-blur-xl">
          {chapter.sections.map((s) => {
            const isActive = active === s.id;
            return (
              <a
                key={s.id}
                href={`#${s.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  const target = document.getElementById(s.id);
                  if (!target) return;
                  let scroller: HTMLElement | null = pageRef.current?.parentElement ?? null;
                  while (scroller && scroller !== document.body) {
                    const st = getComputedStyle(scroller);
                    if (/(auto|scroll)/.test(st.overflowY) && scroller.scrollHeight > scroller.clientHeight + 50) break;
                    scroller = scroller.parentElement;
                  }
                  if (scroller && scroller !== document.body && scroller !== document.documentElement) {
                    const scrollerRect = scroller.getBoundingClientRect();
                    const targetRect = target.getBoundingClientRect();
                    const offsetTop = targetRect.top - scrollerRect.top + scroller.scrollTop - 16;
                    scroller.scrollTo({ top: offsetTop, behavior: "smooth" });
                  } else {
                    target.scrollIntoView({ behavior: "smooth", block: "start" });
                  }
                }}
                className={cn(
                  "relative rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                  isActive ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {isActive ? (
                  <motion.span
                    layoutId={`academySectionPill-${chapter.slug}`}
                    className="absolute inset-0 rounded-xl border border-emerald-500/25 bg-emerald-500/10"
                    transition={{ type: "spring", stiffness: 400, damping: 32 }}
                  />
                ) : null}
                <span className="relative z-10">{pick(s.title)}</span>
              </a>
            );
          })}
        </nav>
      ) : null}

      {/* Sections */}
      {chapter.sections.map((s, si) => (
        <Reveal key={s.id} delay={Math.min(si * 0.03, 0.15)}>
          <section id={s.id} className="scroll-mt-24 rounded-2xl border border-border/40 bg-card/60 p-3 backdrop-blur-xl sm:p-4">
            <div className="mb-3 flex items-center gap-2.5">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500 ring-1 ring-emerald-500/25">
                <BookOpenIcon className="size-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-500/90">
                  {pick({ en: "Section", vi: "Mục" })} {si + 1}
                </div>
                <h3 className="text-base font-bold tracking-tight">{pick(s.title)}</h3>
              </div>
            </div>
            {s.lead ? (
              <p className="mb-3 text-sm font-medium leading-relaxed text-foreground/80">{pick(s.lead)}</p>
            ) : null}
            <div className="flex flex-col gap-3">
              {s.blocks.map((b, bi) => (
                <BlockRenderer key={bi} block={b} indicators={indicators} />
              ))}
            </div>
          </section>
        </Reveal>
      ))}

      {/* Prev / Next pager */}
      {(prev || next) && (
        <div className="grid gap-2 sm:grid-cols-2">
          {prev ? (
            <Link
              href={`/academy/${prev.slug}`}
              className="group flex items-center gap-3 rounded-2xl border border-border/40 bg-card/60 p-3.5 backdrop-blur-xl transition-colors hover:border-emerald-500/30"
            >
              <ArrowLeftIcon className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-emerald-500" />
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {pick({ en: "Previous", vi: "Bài trước" })}
                </div>
                <div className="truncate text-sm font-semibold">{pick(prev.title)}</div>
              </div>
            </Link>
          ) : (
            <div />
          )}
          {next ? (
            <Link
              href={`/academy/${next.slug}`}
              className="group flex items-center justify-end gap-3 rounded-2xl border border-border/40 bg-card/60 p-3.5 text-right backdrop-blur-xl transition-colors hover:border-emerald-500/30"
            >
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {pick({ en: "Next", vi: "Bài tiếp" })}
                </div>
                <div className="truncate text-sm font-semibold">{pick(next.title)}</div>
              </div>
              <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-emerald-500" />
            </Link>
          ) : null}
        </div>
      )}

      {/* Footer note */}
      <p className="px-1 pb-1 text-[11px] leading-relaxed text-muted-foreground/70">
        {pick({
          en: "Educational content only — not investment advice. Always verify concepts on live charts and paper-trade before risking capital.",
          vi: "Nội dung chỉ mang tính giáo dục — không phải lời khuyên đầu tư. Luôn kiểm chứng trên biểu đồ thực và giao dịch thử trước khi đưa vốn thật vào.",
        })}
      </p>
    </div>
  );
}

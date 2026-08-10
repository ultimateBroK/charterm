"use client";

import Link from "next/link";
import { ArrowRightIcon, GraduationCapIcon, LayersIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

import { ACADEMY_CHAPTERS } from "@/lib/academy";
import { cn } from "@/lib/utils";

import { chapterIcon, useL10n } from "./academy-utils";
import { PageHeader } from "../page-header";

const EASE = [0.22, 1, 0.36, 1] as const;

const HIGHLIGHTS = [
  { en: "8 chapters", vi: "8 chương" },
  { en: "100+ concepts", vi: "100+ khái niệm" },
  { en: "Vietnamese & English", vi: "Song ngữ Việt – Anh" },
  { en: "SVG chart examples", vi: "Minh họa biểu đồ SVG" },
];

export function AcademyHubPage() {
  const { locale, pick } = useL10n();
  const reduce = useReducedMotion();

  return (
    <div className="flex flex-col gap-2 sm:gap-2.5">
      <PageHeader
        title={pick({ en: "Academy", vi: "Học viện" })}
        description={pick({
          en: "A structured trading curriculum — fundamentals, analysis, indicators, candlestick reading, trading schools and risk management.",
          vi: "Giáo trình trading có cấu trúc — kiến thức nền tảng, phân tích, chỉ báo, đọc nến, các trường phái giao dịch và quản trị rủi ro.",
        })}
      />

      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.04] p-4 sm:p-6">
        <div className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-10 size-48 rounded-full bg-teal-500/10 blur-3xl" />
        <div className="relative">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-500 ring-1 ring-emerald-500/25">
            <GraduationCapIcon className="size-6" />
          </div>
          <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            {pick({ en: "Learn to trade, step by step", vi: "Học giao dịch từng bước một" })}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {pick({
              en: "Start with what a pip is, work through candlesticks and indicators, then study the schools — SMC, ICT, price action. Every chapter is written as a full lesson with tables, formulas and drawn examples. Read in order or jump straight to what you need.",
              vi: "Bắt đầu từ pip là gì, tiến qua nến Nhật và chỉ báo kỹ thuật, rồi nghiên cứu các trường phái — SMC, ICT, price action. Mỗi chương được viết như một bài giảng hoàn chỉnh kèm bảng, công thức và hình minh họa. Hãy đọc theo thứ tự hoặc nhảy thẳng tới phần bạn cần.",
            })}
          </p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {HIGHLIGHTS.map((h) => (
              <span
                key={h.en}
                className="rounded-full bg-background/60 px-3 py-1 text-[11px] font-semibold text-muted-foreground ring-1 ring-border/50"
              >
                {pick(h)}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Chapter grid */}
      <div className="grid gap-2 sm:grid-cols-2">
        {ACADEMY_CHAPTERS.map((chapter, i) => {
          const Icon = chapterIcon(chapter.icon);
          const sectionCount = chapter.sections.length;
          const blockCount = chapter.sections.reduce(
            (acc, s) => acc + s.blocks.length,
            0,
          );
          const card = (
            <Link
              href={`/academy/${chapter.slug}`}
              className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border/40 bg-card/60 p-3.5 backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 hover:border-emerald-500/30 hover:shadow-lg hover:shadow-emerald-500/5 sm:p-4"
            >
              <div className="flex items-start gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500 ring-1 ring-emerald-500/25 transition-transform duration-300 group-hover:scale-110">
                  <Icon className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-500/80">
                    {pick({ en: "Chapter", vi: "Chương" })} {i + 1}
                  </div>
                  <h3 className="mt-0.5 text-base font-bold tracking-tight">{pick(chapter.title)}</h3>
                </div>
                <ArrowRightIcon className="mt-1 size-4 shrink-0 text-muted-foreground/50 transition-all duration-300 group-hover:translate-x-0.5 group-hover:text-emerald-500" />
              </div>
              {chapter.tagline.en || chapter.tagline.vi ? (
                <p className="mt-2.5 text-[13px] leading-relaxed text-muted-foreground">{pick(chapter.tagline)}</p>
              ) : null}
              <div className="mt-3 flex items-center gap-2 text-[11px] font-semibold text-muted-foreground/80">
                <LayersIcon className="size-3.5" />
                <span>
                  {pick({ en: "Sections", vi: "Mục" })}: {sectionCount} · {pick({ en: "Blocks", vi: "Khối nội dung" })}: {blockCount}
                </span>
              </div>
            </Link>
          );
          if (reduce) return <div key={chapter.slug} className="h-full">{card}</div>;
          return (
            <motion.div
              key={chapter.slug}
              className="h-full"
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.45, delay: Math.min(i * 0.05, 0.3), ease: EASE }}
            >
              {card}
            </motion.div>
          );
        })}
      </div>

      {/* How to use */}
      <div className="rounded-2xl border border-border/40 bg-card/60 p-3.5 backdrop-blur-xl sm:p-4">
        <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-500/90">
          {pick({ en: "How to study", vi: "Cách học" })}
        </div>
        <ul className={cn("space-y-1.5 pl-5 text-sm leading-relaxed text-muted-foreground", "list-disc marker:text-emerald-500")}>
          <li>
            {pick({
              en: "Follow the order: fundamentals → analysis → indicators → candles → schools → risk. Concepts build on each other.",
              vi: "Học theo thứ tự: nền tảng → phân tích → chỉ báo → nến → trường phái → quản trị rủi ro. Các khái niệm xây dựng trên nhau.",
            })}
          </li>
          <li>
            {pick({
              en: "Open a demo chart next to the lesson and look for each pattern yourself — reading a drawn example is not the same as spotting it live.",
              vi: "Mở biểu đồ demo bên cạnh bài học và tự tay tìm từng mẫu hình — đọc hình vẽ minh họa không giống việc nhận diện trên chart thật.",
            })}
          </li>
          <li>
            {pick({
              en: "Use the indicator library filter to compare indicators of the same family before deciding which ones belong in your setup.",
              vi: "Dùng bộ lọc thư viện chỉ báo để so sánh các chỉ báo cùng nhóm trước khi quyết định chỉ báo nào xứng đáng vào bộ công cụ của bạn.",
            })}
          </li>
        </ul>
      </div>

      <p className="px-1 pb-1 text-[11px] leading-relaxed text-muted-foreground/70">
        {pick({
          en: "Educational content only — not investment advice. Always verify concepts on live charts and paper-trade before risking capital.",
          vi: "Nội dung chỉ mang tính giáo dục — không phải lời khuyên đầu tư. Luôn kiểm chứng trên biểu đồ thực và giao dịch thử trước khi đưa vốn thật vào.",
        })}
      </p>
    </div>
  );
}

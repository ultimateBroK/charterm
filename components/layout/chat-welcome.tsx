"use client";

import { useAui } from "@assistant-ui/react";
import {
  ArrowUpRightIcon,
  CalendarIcon,
  ChartLineIcon,
  ClockIcon,
  LayersIcon,
  ShieldCheckIcon,
} from "lucide-react";
import { ProductLogo } from "@/components/brand/product-logo";
import { useI18n } from "@/lib/i18n";

const PRIMARY_COMMANDS = [
  {
    prompt: "/plan XAUUSD",
    icon: ChartLineIcon,
    vi: "Kế hoạch giao dịch",
    en: "Trade plan",
    descVi: "Điểm vào, hủy kèo & tỷ lệ R:R",
    descEn: "Entry, invalidation & R:R levels",
  },
  {
    prompt: "/pa XAUUSD",
    icon: LayersIcon,
    vi: "Cấu trúc giá & S/R",
    en: "PA & S/R structure",
    descVi: "Xu hướng, vùng giá chính & cấu trúc",
    descEn: "Trend, key levels & market structure",
  },
] as const;

const SECONDARY_COMMANDS = [
  {
    prompt: "/cal today",
    icon: CalendarIcon,
    vi: "Lịch tin hôm nay",
    en: "Today’s events",
  },
  {
    prompt: "/session",
    icon: ClockIcon,
    vi: "Phiên giao dịch",
    en: "Market sessions",
  },
  {
    prompt: "/propr",
    icon: ShieldCheckIcon,
    vi: "Tài khoản Propr",
    en: "Propr account",
  },
] as const;

export function ChatWelcome() {
  const aui = useAui();
  const { t, locale } = useI18n();
  const isVi = locale === "vi";

  const handleSelectPrompt = (prompt: string, target: HTMLButtonElement) => {
    aui.composer.setText(prompt);
    target
      .closest(".aui-thread-root")
      ?.querySelector<HTMLTextAreaElement>(".aui-composer-input")
      ?.focus();
  };

  return (
    <div className="aui-thread-welcome-root mx-auto flex w-full max-w-[40rem] flex-col items-center px-1 @[480px]/chat:px-4 text-center">
      {/* Centered logo mark inside subtle flat hairline crosshair brackets */}
      <div className="relative flex items-center justify-center p-2 @[480px]/chat:p-3">
        <span
          aria-hidden
          className="pointer-events-none absolute top-0 left-0 size-2 @[480px]/chat:size-2.5 border-t border-l border-foreground/25"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute top-0 right-0 size-2 @[480px]/chat:size-2.5 border-t border-r border-foreground/25"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-0 left-0 size-2 @[480px]/chat:size-2.5 border-b border-l border-foreground/25"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-0 right-0 size-2 @[480px]/chat:size-2.5 border-b border-r border-foreground/25"
        />
        <span
          aria-hidden
          className="pointer-events-none hidden @[480px]/chat:block absolute top-1/2 -left-9 h-px w-6 -translate-y-1/2 bg-border"
        />
        <span
          aria-hidden
          className="pointer-events-none hidden @[480px]/chat:block absolute top-1/2 -right-9 h-px w-6 -translate-y-1/2 bg-border"
        />
        <ProductLogo
          iconOnly
          markClassName="size-11 @[480px]/chat:size-14"
          className="justify-center"
        />
      </div>

      {/* Centered heading & tagline */}
      <h1 className="aui-thread-welcome-message-inner mt-3 @[480px]/chat:mt-5 text-lg @[480px]/chat:text-[1.625rem] font-semibold leading-tight tracking-tight text-foreground">
        {t.chat.welcome}
      </h1>
      <p className="mt-1 @[480px]/chat:mt-1.5 max-w-[28rem] text-xs @[480px]/chat:text-body leading-relaxed text-muted-foreground">
        {t.chat.tagline}
      </p>

      {/* Primary starter commands (2 balanced cards; compact row on mobile) */}
      <div className="mt-4 @[480px]/chat:mt-7 grid w-full grid-cols-1 gap-2 @[520px]/chat:grid-cols-2 @[520px]/chat:gap-2.5">
        {PRIMARY_COMMANDS.map(({ prompt, icon: Icon, vi, en, descVi, descEn }) => (
          <button
            key={prompt}
            type="button"
            onClick={(event) => handleSelectPrompt(prompt, event.currentTarget)}
            className="group relative flex h-full w-full flex-col justify-between gap-2 @[520px]/chat:min-h-[6rem] @[520px]/chat:gap-3.5 rounded-xl border border-border bg-card p-3 @[480px]/chat:p-4 text-left transition-colors duration-150 hover:border-primary/45 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 cursor-pointer"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex size-7 @[520px]/chat:size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors duration-150 group-hover:border-primary/35 group-hover:bg-primary/10 group-hover:text-primary">
                <Icon aria-hidden className="size-3.5 @[520px]/chat:size-4" />
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-micro text-muted-foreground transition-colors duration-150 group-hover:text-primary">
                <span>{prompt}</span>
                <ArrowUpRightIcon
                  aria-hidden
                  className="size-3 shrink-0 opacity-45 transition-[opacity,transform] duration-150 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-focus-visible:opacity-100"
                />
              </span>
            </div>
            <div className="min-w-0">
              <div className="text-body @[480px]/chat:text-sm font-medium text-foreground">
                {isVi ? vi : en}
              </div>
              <div className="mt-0.5 text-caption text-muted-foreground leading-snug">
                {isVi ? descVi : descEn}
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Secondary utility commands (compact 3-column strip on desktop, tight rows on mobile) */}
      <div className="mt-2 @[520px]/chat:mt-2.5 grid w-full grid-cols-1 gap-1.5 @[520px]/chat:grid-cols-3 @[520px]/chat:gap-2">
        {SECONDARY_COMMANDS.map(({ prompt, icon: Icon, vi, en }) => (
          <button
            key={prompt}
            type="button"
            onClick={(event) => handleSelectPrompt(prompt, event.currentTarget)}
            className="group flex min-h-10 @[520px]/chat:min-h-[4rem] w-full flex-row @[520px]/chat:flex-col items-center @[520px]/chat:items-start justify-between gap-2 rounded-xl border border-border/80 bg-transparent px-3 py-2 @[520px]/chat:p-3 text-left transition-colors duration-150 hover:border-border hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 cursor-pointer"
          >
            <span className="flex min-w-0 items-center gap-2">
              <Icon
                aria-hidden
                className="size-3.5 shrink-0 text-muted-foreground transition-colors duration-150 group-hover:text-primary"
              />
              <span className="truncate text-caption font-medium text-foreground/90 group-hover:text-foreground">
                {isVi ? vi : en}
              </span>
            </span>
            <span className="shrink-0 font-mono text-micro text-muted-foreground transition-colors duration-150 group-hover:text-primary">
              {prompt}
            </span>
          </button>
        ))}
      </div>

      {/* Subtle composer hint */}
      <p className="mt-3.5 @[480px]/chat:mt-5 text-micro text-muted-foreground/80 tracking-tight">
        {isVi ? (
          <>
            Gõ <kbd className="rounded border border-border px-1 py-0.5 font-mono text-foreground/80">/</kbd> xem lệnh · Dán ảnh biểu đồ để phân tích
          </>
        ) : (
          <>
            Type <kbd className="rounded border border-border px-1 py-0.5 font-mono text-foreground/80">/</kbd> for commands · Paste a chart to analyze
          </>
        )}
      </p>
    </div>
  );
}

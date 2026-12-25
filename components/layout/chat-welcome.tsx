"use client";

import { useAui } from "@assistant-ui/react";
import { CalendarIcon, ChartLineIcon, ClockIcon, LayersIcon, ShieldCheckIcon } from "lucide-react";
import { ProductLogo } from "@/components/brand/product-logo";
import { useI18n } from "@/lib/i18n";

const QUICK_COMMANDS = [
  { prompt: "/plan XAUUSD", icon: ChartLineIcon, vi: "Kế hoạch giao dịch", en: "Trade plan" },
  { prompt: "/pa XAUUSD", icon: LayersIcon, vi: "Cấu trúc giá & S/R", en: "PA & S/R structure" },
  { prompt: "/cal today", icon: CalendarIcon, vi: "Lịch tin hôm nay", en: "Today’s events" },
  { prompt: "/session", icon: ClockIcon, vi: "Phiên giao dịch", en: "Market sessions" },
  { prompt: "/propr", icon: ShieldCheckIcon, vi: "Tài khoản Propr", en: "Propr account" },
] as const;

export function ChatWelcome() {
  const aui = useAui();
  const { t, locale } = useI18n();

  return (
    <div className="aui-thread-welcome-root mx-auto w-full max-w-[30rem] px-1 @[480px]/chat:px-4">
      <div className="flex items-center gap-3">
        <ProductLogo iconOnly markClassName="size-9" className="hidden @[360px]/chat:flex" />
        <div>
          <h1 className="aui-thread-welcome-message-inner text-base @[480px]/chat:text-xl font-semibold tracking-tight text-foreground">
            {t.chat.welcome}
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{t.chat.tagline}</p>
        </div>
      </div>
      <div className="mt-4 divide-y divide-border/60 border-y border-border/60">
        {QUICK_COMMANDS.map(({ prompt, icon: Icon, vi, en }) => (
          <button
            key={prompt}
            type="button"
            onClick={(event) => {
              aui.composer.setText(prompt);
              event.currentTarget.closest(".aui-thread-root")
                ?.querySelector<HTMLTextAreaElement>(".aui-composer-input")?.focus();
            }}
            className="group flex w-full min-h-10 @[480px]/chat:min-h-11 items-center gap-2 px-1 py-2 text-left text-xs @[480px]/chat:text-sm text-foreground/90 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-primary focus-visible:-outline-offset-2 transition-colors"
          >
            <Icon aria-hidden className="hidden @[360px]/chat:block size-4 shrink-0 text-muted-foreground group-hover:text-primary" />
            <span className="min-w-0 flex-1">{locale === "vi" ? vi : en}</span>
            <span className="shrink-0 font-mono text-[11px] @[480px]/chat:text-xs text-muted-foreground group-hover:text-primary group-focus-visible:text-primary">
              {prompt}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

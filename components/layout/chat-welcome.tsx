"use client";

import { useCallback } from "react";
import {
  ChartLineIcon,
  CloudSunIcon,
  CoinsIcon,
  TerminalIcon,
  TrendingUpIcon,
} from "lucide-react";

import { ProductLogo } from "@/components/brand/product-logo";
import { BlurText } from "@/components/reactbits/blur-text";
import { getBrand } from "@/lib/brand";
import { useI18n } from "@/lib/i18n";

const QUICK_COMMANDS = [
  { prompt: "/pn XAUUSD", icon: ChartLineIcon },
  { prompt: "/plan XAUUSD", icon: CoinsIcon },
  { prompt: "/forecast XAUUSD", icon: TrendingUpIcon },
  { prompt: "/news today", icon: CloudSunIcon },
  { prompt: "/session", icon: TerminalIcon },
] as const;

export function ChatWelcome() {
  const brand = getBrand();
  const { t } = useI18n();

  const handleInsertPrompt = useCallback((prompt: string) => {
    try {
      const textarea = document.querySelector(".aui-composer-input") as HTMLTextAreaElement | null;
      if (textarea) {
        textarea.value = prompt;
        textarea.dispatchEvent(new Event("input", { bubbles: true }));
        textarea.focus();
      }
    } catch {
      /* ignore */
    }
  }, []);

  return (
    <div className="aui-thread-welcome-root mx-auto flex w-full max-w-(--thread-max-width) flex-col items-center px-3 sm:px-4 text-center">
      <div className="mb-2 sm:mb-3 flex items-center justify-center">
        <ProductLogo
          iconOnly
          markClassName="size-9 sm:size-11 drop-shadow-[0_0_24px_var(--glow-primary)]"
          className="justify-center"
        />
      </div>
      <h1 className="aui-thread-welcome-message-inner text-base sm:text-xl font-bold tracking-tight text-foreground">
        <BlurText text={t.chat.welcome} delay={30} duration={0.3} />
      </h1>
      <p className="text-muted-foreground/80 mt-1 max-w-sm text-xs leading-relaxed">
        {t.chat.tagline}
      </p>

      {/* Click-to-Fill quick commands — single accent, terminal register */}
      <div className="mt-3 sm:mt-4 flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
        {QUICK_COMMANDS.map(({ prompt, icon: Icon }) => (
          <button
            key={prompt}
            type="button"
            onClick={() => handleInsertPrompt(prompt)}
            className="glass-chip text-muted-foreground hover:text-primary hover:border-primary/35 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono font-medium transition-all cursor-pointer"
          >
            <span className="text-primary/60 select-none">&gt;</span>
            {prompt}
            <Icon className="size-3 text-primary/70" aria-hidden />
          </button>
        ))}
      </div>
    </div>
  );
}

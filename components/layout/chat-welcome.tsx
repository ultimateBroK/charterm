"use client";

import { useCallback } from "react";
import {
  ChartLineIcon,
  CloudSunIcon,
  CoinsIcon,
  TerminalIcon,
} from "lucide-react";

import { ProductLogo } from "@/components/brand/product-logo";
import { BlurText } from "@/components/reactbits/blur-text";
import { getBrand } from "@/lib/brand";
import { useI18n } from "@/lib/i18n";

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
          markClassName="size-9 sm:size-11 drop-shadow-[0_0_20px_rgba(16,185,129,0.3)]"
          className="justify-center"
        />
      </div>
      <h1 className="aui-thread-welcome-message-inner text-base sm:text-xl font-bold tracking-tight text-foreground">
        <BlurText text={t.chat.welcome} delay={30} duration={0.3} />
      </h1>
      <p className="text-muted-foreground/80 mt-1 max-w-sm text-xs leading-relaxed">
        {t.chat.tagline}
      </p>

      {/* Click-to-Fill Quick Command Pills */}
      <div className="mt-3 sm:mt-4 flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
        <button
          type="button"
          onClick={() => handleInsertPrompt("/pn XAUUSD")}
          className="glass-chip text-muted-foreground hover:text-foreground hover:border-primary/40 border border-border/30 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono font-medium transition-all cursor-pointer shadow-2xs"
        >
          <ChartLineIcon className="size-3 text-amber-500" />
          /pn XAUUSD
        </button>
        <button
          type="button"
          onClick={() => handleInsertPrompt("/plan XAUUSD")}
          className="glass-chip text-muted-foreground hover:text-foreground hover:border-primary/40 border border-border/30 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono font-medium transition-all cursor-pointer shadow-2xs"
        >
          <CoinsIcon className="size-3 text-emerald-500" />
          /plan XAUUSD
        </button>
        <button
          type="button"
          onClick={() => handleInsertPrompt("/forecast XAUUSD")}
          className="glass-chip text-muted-foreground hover:text-foreground hover:border-primary/40 border border-border/30 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono font-medium transition-all cursor-pointer shadow-2xs"
        >
          <ChartLineIcon className="size-3 text-purple-500" />
          /forecast XAUUSD
        </button>
        <button
          type="button"
          onClick={() => handleInsertPrompt("/news today")}
          className="glass-chip text-muted-foreground hover:text-foreground hover:border-primary/40 border border-border/30 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono font-medium transition-all cursor-pointer shadow-2xs"
        >
          <CloudSunIcon className="size-3 text-blue-500" />
          /news today
        </button>
        <button
          type="button"
          onClick={() => handleInsertPrompt("/session")}
          className="glass-chip text-muted-foreground hover:text-foreground hover:border-primary/40 border border-border/30 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono font-medium transition-all cursor-pointer shadow-2xs"
        >
          <TerminalIcon className="size-3 text-sky-500" />
          /session
        </button>
      </div>
    </div>
  );
}

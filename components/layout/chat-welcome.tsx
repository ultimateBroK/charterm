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
import { Button } from "@/components/panelui/button";
import { getBrand } from "@/lib/brand";
import { useI18n } from "@/lib/i18n";

const QUICK_COMMANDS = [
  { prompt: "/pn XAUUSD", icon: ChartLineIcon },
  { prompt: "/plan XAUUSD", icon: CoinsIcon },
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
        {t.chat.welcome}
      </h1>
      <p className="text-muted-foreground mt-1 max-w-sm text-xs leading-relaxed">
        {t.chat.tagline}
      </p>

      {/* Click-to-Fill quick commands — single accent, terminal register */}
      <div className="mt-3 sm:mt-4 flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
        {QUICK_COMMANDS.map(({ prompt, icon: Icon }) => (
          <Button
            key={prompt}
            variant="outline"
            size="sm"
            onClick={() => handleInsertPrompt(prompt)}
            className="liquid-glass-chip h-auto text-muted-foreground hover:not-disabled:text-primary hover:not-disabled:border-primary/50 hover:not-disabled:bg-primary/10 gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-mono font-medium shadow-[var(--glass-hairline-specular)] hover:shadow-[0_0_12px_-2px_color-mix(in_oklab,var(--primary)_35%,transparent)]"
          >
            <span className="text-primary font-bold select-none">&gt;</span>
            {prompt}
            <Icon className="size-3 text-primary font-bold" aria-hidden />
          </Button>
        ))}
      </div>
    </div>
  );
}

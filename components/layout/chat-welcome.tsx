"use client";

import { useCallback } from "react";
import { useAui } from "@assistant-ui/react";
import {
  CalendarIcon,
  ChartLineIcon,
  LayersIcon,
  ShieldCheckIcon,
  TerminalIcon,
} from "lucide-react";

import { ProductLogo } from "@/components/brand/product-logo";
import { Button } from "@/components/panelui/button";
import { useI18n } from "@/lib/i18n";

const QUICK_COMMANDS = [
  { prompt: "/plan XAUUSD", icon: ChartLineIcon },
  { prompt: "/smc XAUUSD", icon: LayersIcon },
  { prompt: "/cal today", icon: CalendarIcon },
  { prompt: "/session", icon: TerminalIcon },
  { prompt: "/propr", icon: ShieldCheckIcon },
] as const;

export function ChatWelcome() {
  const aui = useAui();
  const { t } = useI18n();

  const handleInsertPrompt = useCallback(
    (prompt: string) => {
      try {
        aui.composer.setText(prompt);
        const textarea = document.querySelector(".aui-composer-input") as HTMLTextAreaElement | null;
        textarea?.focus();
      } catch {
        /* ignore */
      }
    },
    [aui],
  );

  return (
    <div className="aui-thread-welcome-root mx-auto flex w-full max-w-(--thread-max-width) flex-col items-center px-3 sm:px-4 text-center">
      <div className="mb-2.5 sm:mb-3 flex items-center justify-center">
        <ProductLogo
          iconOnly
          markClassName="size-9 sm:size-11"
          className="justify-center"
        />
      </div>
      <h1 className="aui-thread-welcome-message-inner text-[1.125rem] sm:text-xl font-semibold tracking-tight text-foreground">
        {t.chat.welcome}
      </h1>
      <p className="text-muted-foreground mt-1 max-w-xs sm:max-w-sm text-[0.75rem] sm:text-[0.8125rem] leading-relaxed">
        {t.chat.tagline}
      </p>

      {/* Click-to-Fill quick commands — single accent, AMOLED neutral smoked-glass chips */}
      <div className="mt-3.5 sm:mt-4 flex max-w-sm sm:max-w-none flex-wrap items-center justify-center gap-1.5 sm:gap-2">
        {QUICK_COMMANDS.map(({ prompt, icon: Icon }) => (
          <Button
            key={prompt}
            variant="outline"
            size="sm"
            onClick={() => handleInsertPrompt(prompt)}
            className="h-7.5 sm:h-8 gap-1 sm:gap-1.5 px-2 sm:px-3 font-mono text-[11px] sm:text-xs backdrop-blur-none shadow-none text-muted-foreground hover:not-disabled:text-foreground dark:border-white/[0.09] dark:bg-white/[0.03] dark:hover:not-disabled:border-white/[0.16] dark:hover:not-disabled:bg-white/[0.07]"
          >
            <span className="text-primary font-bold select-none">&gt;</span>
            {prompt}
            <Icon className="size-3 text-primary" aria-hidden />
          </Button>
        ))}
      </div>
    </div>
  );
}

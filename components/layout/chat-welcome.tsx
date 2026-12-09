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
      <div className="mb-2 sm:mb-3 flex items-center justify-center">
        <ProductLogo
          iconOnly
          markClassName="size-9 sm:size-11"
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
            className="gap-1.5 font-mono text-xs text-muted-foreground hover:not-disabled:text-foreground"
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

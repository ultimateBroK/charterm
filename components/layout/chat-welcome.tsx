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
import { cn } from "@/lib/utils";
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
    <div className="aui-thread-welcome-root mx-auto flex w-full max-w-(--thread-max-width) flex-col items-center px-2 @[480px]/chat:px-4 text-center">
      <div className="mb-2 @[480px]/chat:mb-3 flex items-center justify-center">
        <ProductLogo
          iconOnly
          markClassName="size-8 @[480px]/chat:size-11"
          className="justify-center"
        />
      </div>
      <h1 className="aui-thread-welcome-message-inner text-[1rem] @[480px]/chat:text-xl font-semibold tracking-tight text-foreground text-balance">
        {t.chat.welcome}
      </h1>
      <p className="text-muted-foreground mt-1 max-w-[17rem] @[480px]/chat:max-w-sm text-[0.75rem] @[480px]/chat:text-[0.8125rem] leading-snug text-balance">
        {t.chat.tagline}
      </p>

      {/* Click-to-Fill quick commands: symmetrical 1+2+2 grid inside narrow Cockpit, horizontal strip on wide /chat */}
      <div className="mt-3.5 @[480px]/chat:mt-4 grid w-full max-w-[18.5rem] grid-cols-2 gap-1.5 @[480px]/chat:flex @[480px]/chat:w-auto @[480px]/chat:max-w-none @[480px]/chat:flex-wrap @[480px]/chat:items-center @[480px]/chat:justify-center @[480px]/chat:gap-2">
        {QUICK_COMMANDS.map(({ prompt, icon: Icon }, idx) => (
          <Button
            key={prompt}
            variant="outline"
            size="sm"
            onClick={() => handleInsertPrompt(prompt)}
            className={cn(
              "h-8 justify-between @[480px]/chat:justify-center gap-1.5 px-2.5 @[480px]/chat:px-3 font-mono text-[11px] @[480px]/chat:text-xs backdrop-blur-none shadow-none text-muted-foreground hover:not-disabled:text-foreground dark:border-white/[0.09] dark:bg-white/[0.03] dark:hover:not-disabled:border-white/[0.16] dark:hover:not-disabled:bg-white/[0.07]",
              idx === 0 && "col-span-2 justify-center @[480px]/chat:col-span-1",
            )}
          >
            <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
              <span className="text-primary font-bold select-none">&gt;</span>
              <span className="truncate">{prompt}</span>
            </span>
            <Icon className="size-3 shrink-0 text-primary" aria-hidden />
          </Button>
        ))}
      </div>
    </div>
  );
}

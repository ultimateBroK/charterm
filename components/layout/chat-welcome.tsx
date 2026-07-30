"use client";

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

  return (
    <div className="aui-thread-welcome-root mx-auto flex w-full max-w-(--thread-max-width) flex-col items-center px-3 sm:px-4 text-center">
      <div className="mb-2 sm:mb-4 flex items-center justify-center">
        <ProductLogo
          iconOnly
          markClassName="size-10 sm:size-14 drop-shadow-[0_0_24px_rgba(16,185,129,0.35)]"
          className="justify-center"
        />
      </div>
      <h1 className="aui-thread-welcome-message-inner text-lg sm:text-2xl font-semibold tracking-tight">
        <BlurText text={t.chat.welcome} delay={40} duration={0.35} />
      </h1>
      <p className="text-muted-foreground mt-1 sm:mt-2 max-w-md text-xs sm:text-sm">
        {t.chat.tagline}
      </p>
      <ul className="mt-2 sm:mt-4 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs">
        <li className="glass-chip text-muted-foreground inline-flex items-center gap-1 sm:gap-1.5 rounded-full px-2 sm:px-2.5 py-0.5 sm:py-1">
          <CoinsIcon className="size-3 sm:size-3.5 text-bull" />
          analyze_forex
        </li>
        <li className="glass-chip text-muted-foreground inline-flex items-center gap-1 sm:gap-1.5 rounded-full px-2 sm:px-2.5 py-0.5 sm:py-1">
          <ChartLineIcon className="size-3 sm:size-3.5 text-violet-500 dark:text-violet-300" />
          forex_smc
        </li>
        <li className="glass-chip text-muted-foreground inline-flex items-center gap-1 sm:gap-1.5 rounded-full px-2 sm:px-2.5 py-0.5 sm:py-1">
          <CloudSunIcon className="size-3 sm:size-3.5 text-warn" />
          calendar
        </li>
        <li className="glass-chip text-muted-foreground inline-flex items-center gap-1 sm:gap-1.5 rounded-full px-2 sm:px-2.5 py-0.5 sm:py-1">
          <TerminalIcon className="size-3 sm:size-3.5 text-sky-500 dark:text-sky-300" />
          sessions
        </li>
      </ul>
    </div>
  );
}

"use client";

import {
  ChartLineIcon,
  CloudSunIcon,
  CoinsIcon,
  TerminalIcon,
} from "lucide-react";

import { ProductLogo } from "@/components/brand/product-logo";
import { getBrand } from "@/lib/brand";
import { useI18n } from "@/lib/i18n";

export function ChatWelcome() {
  const brand = getBrand();
  const { t } = useI18n();

  return (
    <div className="aui-thread-welcome-root mx-auto flex w-full max-w-(--thread-max-width) flex-col items-center px-4 text-center">
      <div
        className="glass-elevated glass-accent-ring mb-4 flex size-14 items-center justify-center rounded-2xl"
        style={{
          boxShadow: `0 0 32px -12px ${brand.glow}`,
        }}
      >
        <ProductLogo
          iconOnly
          markClassName="size-8 rounded-xl"
          className="justify-center"
        />
      </div>
      <h1 className="aui-thread-welcome-message-inner fade-in slide-in-from-bottom-1 animate-in fill-mode-both text-2xl font-semibold tracking-tight duration-200">
        {t.chat.welcome}
      </h1>
      <p className="text-muted-foreground mt-2 max-w-md text-sm">
        {t.chat.tagline}
      </p>
      <ul className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
        <li className="glass-chip text-muted-foreground inline-flex items-center gap-1.5 rounded-full px-2.5 py-1">
          <CoinsIcon className="size-3.5 text-bull" />
          analyze_forex
        </li>
        <li className="glass-chip text-muted-foreground inline-flex items-center gap-1.5 rounded-full px-2.5 py-1">
          <ChartLineIcon className="size-3.5 text-violet-300" />
          forex_smc
        </li>
        <li className="glass-chip text-muted-foreground inline-flex items-center gap-1.5 rounded-full px-2.5 py-1">
          <CloudSunIcon className="size-3.5 text-warn" />
          calendar
        </li>
        <li className="glass-chip text-muted-foreground inline-flex items-center gap-1.5 rounded-full px-2.5 py-1">
          <TerminalIcon className="size-3.5 text-sky-300" />
          sessions
        </li>
      </ul>
    </div>
  );
}

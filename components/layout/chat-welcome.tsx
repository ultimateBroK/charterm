"use client";

import {
  ChartLineIcon,
  CloudSunIcon,
  CoinsIcon,
  TerminalIcon,
} from "lucide-react";

import { ProductLogo } from "@/components/brand/product-logo";
import { getBrand } from "@/lib/brand";

export function ChatWelcome() {
  const brand = getBrand();

  return (
    <div className="aui-thread-welcome-root mx-auto mb-6 flex w-full max-w-(--thread-max-width) flex-col items-center px-4 text-center">
      <div
        className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-emerald-400/20 bg-black/40 backdrop-blur-sm"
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
        How can I help you today?
      </h1>
      <p className="text-muted-foreground mt-2 max-w-md text-sm">
        {brand.tagline}
      </p>
      <ul className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
        <li className="text-muted-foreground inline-flex items-center gap-1.5 rounded-full border border-border/60 px-2.5 py-1 dark:border-emerald-500/20 dark:bg-black/35">
          <CoinsIcon className="size-3.5 text-emerald-400" />
          analyze_forex
        </li>
        <li className="text-muted-foreground inline-flex items-center gap-1.5 rounded-full border border-border/60 px-2.5 py-1 dark:border-emerald-500/20 dark:bg-black/35">
          <ChartLineIcon className="size-3.5 text-violet-300" />
          forex_smc
        </li>
        <li className="text-muted-foreground inline-flex items-center gap-1.5 rounded-full border border-border/60 px-2.5 py-1 dark:border-emerald-500/20 dark:bg-black/35">
          <CloudSunIcon className="size-3.5 text-amber-300" />
          calendar
        </li>
        <li className="text-muted-foreground inline-flex items-center gap-1.5 rounded-full border border-border/60 px-2.5 py-1 dark:border-emerald-500/20 dark:bg-black/35">
          <TerminalIcon className="size-3.5 text-sky-300" />
          sessions
        </li>
      </ul>
    </div>
  );
}

"use client";

import { CloudSunIcon, SparklesIcon, TerminalIcon } from "lucide-react";

import { DotMatrixLoader } from "@/components/loaders/dot-matrix";

export function ChatWelcome() {
  return (
    <div className="aui-thread-welcome-root mb-6 flex flex-col items-center px-4 text-center">
      <div className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-border/50 bg-background/70 shadow-sm backdrop-blur">
        <DotMatrixLoader className="size-8 text-primary" label="Chat lab" />
      </div>
      <h1 className="aui-thread-welcome-message-inner fade-in slide-in-from-bottom-1 animate-in fill-mode-both text-2xl font-semibold tracking-tight duration-200">
        Chat Lab
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        assistant-ui + tool-ui + DeepSeek V4 Flash. Thử tool-call thời tiết
        Open-Meteo hoặc các demo generative UI.
      </p>
      <ul className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
        <li className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background/60 px-2.5 py-1">
          <CloudSunIcon className="size-3.5 text-sky-500" />
          get_weather
        </li>
        <li className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background/60 px-2.5 py-1">
          <SparklesIcon className="size-3.5 text-violet-500" />
          show_stats
        </li>
        <li className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background/60 px-2.5 py-1">
          <TerminalIcon className="size-3.5 text-emerald-500" />
          run_demo_command
        </li>
      </ul>
    </div>
  );
}

"use client";

import {
  ChartLineIcon,
  CloudSunIcon,
  CoinsIcon,
  TerminalIcon,
} from "lucide-react";

import { DotMatrixLoader } from "@/components/loaders/dot-matrix";

export function ChatWelcome() {
  return (
    <div className="aui-thread-welcome-root mb-6 flex flex-col items-center px-4 text-center">
      <div className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-emerald-400/25 bg-black/50 shadow-[0_0_40px_-10px_rgba(16,185,129,0.55)] backdrop-blur">
        <DotMatrixLoader
          className="size-8 text-emerald-400"
          label="Chat lab"
        />
      </div>
      <h1 className="aui-thread-welcome-message-inner fade-in slide-in-from-bottom-1 animate-in fill-mode-both text-2xl font-semibold tracking-tight text-emerald-50 duration-200">
        Emerald Chat Lab
      </h1>
      <p className="mt-2 max-w-md text-sm text-emerald-100/60">
        DeepSeek V4 Flash · tool-ui charts · Dukascopy forex (XAUUSD · DXY ·
        GBPUSD · EURUSD) · Open-Meteo weather.
      </p>
      <ul className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs text-emerald-100/70">
        <li className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-black/40 px-2.5 py-1">
          <CoinsIcon className="size-3.5 text-emerald-400" />
          analyze_forex
        </li>
        <li className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-black/40 px-2.5 py-1">
          <ChartLineIcon className="size-3.5 text-emerald-300" />
          compare_forex
        </li>
        <li className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-black/40 px-2.5 py-1">
          <CloudSunIcon className="size-3.5 text-sky-400" />
          get_weather
        </li>
        <li className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-black/40 px-2.5 py-1">
          <TerminalIcon className="size-3.5 text-emerald-200" />
          demos
        </li>
      </ul>
    </div>
  );
}

"use client";

import {
  DownloadIcon,
  TerminalIcon,
  CheckCircle2Icon,
  HelpCircleIcon,
  ExternalLinkIcon,
  ShieldCheckIcon,
} from "lucide-react";

import { useI18n } from "@/lib/i18n";

export function CachyOSGuideCard() {
  const { t } = useI18n();
  const m = t.mt5Monitor;

  return (
    <div className="glass-surface rounded-2xl p-5 shadow-xs transition-all duration-300">
      <div className="flex items-center gap-2.5 pb-3 border-b glass-hairline">
        <div className="glass-chip rounded-xl p-2.5 text-purple-400">
          <TerminalIcon className="size-5" />
        </div>
        <div>
          <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
            {m.guideTitle}
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-400 font-bold uppercase border border-purple-500/20 glass-chip">
              CachyOS / Arch Linux
            </span>
          </h3>
          <p className="text-xs text-muted-foreground">
            {m.guideSub}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-3 text-xs">
        {/* Step 1 */}
        <div className="p-3.5 rounded-xl glass-inset flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full glass-chip text-primary font-bold text-xs">
              1
            </span>
            <div>
              <h4 className="font-semibold text-foreground">
                {m.guideStep1Title}
              </h4>
              <p className="text-muted-foreground text-[11px] mt-0.5">
                {m.guideStep1Desc}
              </p>
            </div>
          </div>

          <a
            href="/downloads/MT5_Prop_Monitor_ReadOnly.mq5"
            download
            className="h-8 px-3.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold flex items-center justify-center gap-1.5 transition-all shadow-xs shrink-0 cursor-pointer"
          >
            <DownloadIcon className="size-3.5" />
            <span>{m.guideStep1Btn}</span>
          </a>
        </div>

        {/* Step 2 */}
        <div className="p-3.5 rounded-xl glass-inset flex items-start gap-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full glass-chip text-primary font-bold text-xs">
            2
          </span>
          <div>
            <h4 className="font-semibold text-foreground">
              {m.guideStep2Title}
            </h4>
            <p className="text-muted-foreground text-[11px] mt-0.5">
              {m.guideStep2Desc1}
            </p>
            <p className="text-muted-foreground text-[11px] mt-1">
              {m.guideStep2Desc2}
            </p>
            <div className="mt-1.5 flex items-center gap-2">
              <code className="glass-chip px-2.5 py-1 rounded-lg font-mono text-purple-400 text-[11px]">
                http://localhost:3000/api/mt5/webhook
              </code>
            </div>
          </div>
        </div>

        {/* Step 3 */}
        <div className="p-3.5 rounded-xl glass-inset flex items-start gap-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full glass-chip text-primary font-bold text-xs">
            3
          </span>
          <div>
            <h4 className="font-semibold text-foreground">
              {m.guideStep3Title}
            </h4>
            <p className="text-muted-foreground text-[11px] mt-0.5">
              {m.guideStep3Desc1}
            </p>
            <p className="text-muted-foreground text-[11px] mt-1">
              {m.guideStep3Desc2}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

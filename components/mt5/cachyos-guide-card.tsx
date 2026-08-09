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
    <div className="rounded-2xl border border-border/50 bg-card/60 backdrop-blur-xl p-5 shadow-xs">
      <div className="flex items-center gap-2.5 pb-3 border-b border-border/40">
        <div className="rounded-xl bg-purple-500/10 p-2.5 text-purple-500">
          <TerminalIcon className="size-5" />
        </div>
        <div>
          <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
            {m.guideTitle}
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-500 font-bold uppercase border border-purple-500/20">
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
        <div className="p-3.5 rounded-xl bg-muted/30 border border-border/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-xs">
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
            className="h-8 px-3.5 rounded-xl bg-primary text-primary-foreground font-semibold flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity shrink-0"
          >
            <DownloadIcon className="size-3.5" />
            <span>{m.guideStep1Btn}</span>
          </a>
        </div>

        {/* Step 2 */}
        <div className="p-3.5 rounded-xl bg-muted/30 border border-border/30 flex items-start gap-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-xs">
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
              <code className="bg-background px-2.5 py-1 rounded-lg border border-border/60 font-mono text-primary text-[11px]">
                http://localhost:3000/api/mt5/webhook
              </code>
            </div>
          </div>
        </div>

        {/* Step 3 */}
        <div className="p-3.5 rounded-xl bg-muted/30 border border-border/30 flex items-start gap-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-xs">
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

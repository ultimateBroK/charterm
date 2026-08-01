"use client";

import {
  BrainIcon,
  CalendarIcon,
  CompassIcon,
  ShieldCheckIcon,
  type LucideIcon,
} from "lucide-react";

import { useI18n } from "@/lib/i18n";
import { PHILOSOPHY_MANIFESTO, PHILOSOPHY_SECTIONS } from "@/lib/philosophy";

const SECTION_ICONS: Record<string, LucideIcon> = {
  compass: CompassIcon,
  shield: ShieldCheckIcon,
  brain: BrainIcon,
  calendar: CalendarIcon,
};

export function PhilosophyPage() {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const pick = (s: { en: string; vi: string }) => (isVi ? s.vi : s.en);

  return (
    <div className="flex flex-col gap-2 sm:gap-2.5">
      <header className="glass-surface rounded-2xl border border-border/40 px-4 py-5 sm:px-6">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-primary">
          {isVi ? "Trader's Philosophy · Triết lý giao dịch" : "Trader's Philosophy"}
        </p>
        <h1 className="mt-1 text-xl font-bold sm:text-2xl">
          {isVi ? "Triết lý giao dịch" : "Trading Philosophy"}
        </h1>
        <blockquote className="mt-3 border-l-2 border-primary/50 pl-3 text-sm leading-relaxed text-foreground/80">
          {pick(PHILOSOPHY_MANIFESTO)}
        </blockquote>
      </header>

      <div className="grid gap-2 sm:gap-2.5 lg:grid-cols-2">
        {PHILOSOPHY_SECTIONS.map((section) => {
          const Icon = SECTION_ICONS[section.icon] ?? CompassIcon;
          return (
            <section
              key={section.id}
              className="glass-surface flex flex-col gap-2.5 rounded-2xl border border-border/40 p-4 sm:p-5"
            >
              <header className="flex items-start gap-2.5">
                <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Icon className="size-4" aria-hidden />
                </div>
                <div>
                  <h2 className="text-sm font-bold">
                    {pick(section.title)}
                  </h2>
                  {section.intro ? (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {pick(section.intro)}
                    </p>
                  ) : null}
                </div>
              </header>
              <ul className="flex flex-col gap-2">
                {section.principles.map((p) => (
                  <li
                    key={p.title.en}
                    className="rounded-xl border border-border/30 bg-background/40 px-3 py-2.5"
                  >
                    <p className="text-[13px] font-semibold text-foreground">
                      {pick(p.title)}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      {pick(p.body)}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <p className="pt-0.5 text-center text-[10px] text-muted-foreground/60">
        {isVi
          ? "Triết lý này được inject vào context của trợ lý AI — mọi tư vấn trong Chat đều theo tinh thần quản trị rủi ro & quy trình."
          : "This philosophy is injected into the AI assistant context — all Chat guidance follows this risk-first, process-driven spirit."}
      </p>
    </div>
  );
}

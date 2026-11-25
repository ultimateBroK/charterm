"use client";

import { useEffect, useState } from "react";
import {
  CheckIcon,
  ChevronDownIcon,
  ClockIcon,
  DatabaseIcon,
  GlobeIcon,
  MoonIcon,
  SunIcon,
  WrenchIcon,
} from "lucide-react";

import { Badge } from "@/components/panelui/badge";
import { Label } from "@/components/panelui/label";
import { DualClock } from "@/components/desk/dual-clock";
import { InstallAppSection } from "@/components/install-prompt";
import { useTheme } from "@/components/theme-provider";
import { TOOLS } from "@/lib/ai/prompts/constants";
import { LOCALES, LOCALE_LABEL, useI18n, type Locale } from "@/lib/i18n";
import type { LabSettings } from "@/lib/lab-settings";
import { cn } from "@/lib/utils";

const ALL_TOOL_IDS = Object.values(TOOLS);

export type DeskDisplayDeckProps = {
  settings: LabSettings;
  onChange: (next: LabSettings) => void;
  highlightedSection: string | null;
};

export function DeskDisplayDeck({
  settings,
  onChange,
  highlightedSection,
}: DeskDisplayDeckProps) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [toolsExpanded, setToolsExpanded] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const currentTheme = mounted ? resolvedTheme : "dark";

  return (
    <div className="space-y-4">
      {/* Section Heading */}
      <div>
        <h3 className="text-sm font-semibold text-foreground">
          {isVi ? "Desk & Hiển thị" : "Desk & Display"}
        </h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {isVi
            ? "Giao diện, ngôn ngữ bàn làm việc, đồng hồ phiên và ứng dụng PWA."
            : "Visual theme, desk language, live session clock, and standalone PWA."}
        </p>
      </div>

      {/* 1. Appearance Swatch Cards */}
      <section
        data-setting-section="desk-appearance"
        className={cn(
          "rounded-2xl border border-border bg-card p-3.5 sm:p-4 space-y-3 transition-shadow",
          highlightedSection === "desk-appearance" && "ring-2 ring-primary/60",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <Label className="text-xs font-semibold text-foreground">
              {t.settings.appearance}
            </Label>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {isVi
                ? "Hai bảng màu chuẩn terminal được tinh chỉnh độ tương phản."
                : "Two terminal-calibrated surfaces with verified AA contrast."}
            </p>
          </div>
          <Badge variant="outline" size="sm" className="font-mono text-[10px]">
            {currentTheme === "dark" ? "AMOLED" : "PAPER"}
          </Badge>
        </div>

        <div
          role="radiogroup"
          aria-label={t.settings.appearance}
          className="grid grid-cols-1 @sm:grid-cols-2 gap-2.5"
        >
          {/* Obsidian Dark Swatch */}
          <button
            type="button"
            role="radio"
            aria-checked={currentTheme === "dark"}
            onClick={() => setTheme("dark")}
            className={cn(
              "group flex flex-col gap-2.5 rounded-xl border p-3 text-left transition-colors cursor-pointer touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-ring",
              currentTheme === "dark"
                ? "border-primary bg-primary/8"
                : "border-border bg-background/50 hover:border-border-strong",
            )}
          >
            {/* Miniature terminal preview */}
            <div
              aria-hidden="true"
              className="h-14 w-full rounded-lg border border-border p-2 flex flex-col justify-between overflow-hidden"
              style={{ backgroundColor: "#000000" }}
            >
              <div className="flex items-center justify-between">
                <span className="h-1.5 w-10 rounded-full" style={{ backgroundColor: "#26282e" }} />
                <span className="h-1.5 w-4 rounded-full" style={{ backgroundColor: "#4ade80" }} />
              </div>
              <div className="flex items-end gap-1.5 h-6">
                <span className="w-1.5 h-3 rounded-xs" style={{ backgroundColor: "#ef4444" }} />
                <span className="w-1.5 h-4 rounded-xs" style={{ backgroundColor: "#34d399" }} />
                <span className="w-1.5 h-2.5 rounded-xs" style={{ backgroundColor: "#ef4444" }} />
                <span className="w-1.5 h-5 rounded-xs" style={{ backgroundColor: "#34d399" }} />
                <span className="w-1.5 h-6 rounded-xs" style={{ backgroundColor: "#34d399" }} />
                <span className="ml-auto h-4 w-12 rounded-sm" style={{ backgroundColor: "#14161a" }} />
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <MoonIcon className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground leading-snug">
                    {isVi ? "AMOLED Obsidian" : "AMOLED Obsidian"}
                  </p>
                  <p className="text-[10px] text-muted-foreground leading-snug">
                    {isVi ? "Đen sâu 0-nit · Viền mảnh" : "True black 0-nit · Hairline"}
                  </p>
                </div>
              </div>
              {currentTheme === "dark" && (
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <CheckIcon className="size-3" aria-hidden="true" />
                </span>
              )}
            </div>
          </button>

          {/* Bone Paper Light Swatch */}
          <button
            type="button"
            role="radio"
            aria-checked={currentTheme === "light"}
            onClick={() => setTheme("light")}
            className={cn(
              "group flex flex-col gap-2.5 rounded-xl border p-3 text-left transition-colors cursor-pointer touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-ring",
              currentTheme === "light"
                ? "border-primary bg-primary/8"
                : "border-border bg-background/50 hover:border-border-strong",
            )}
          >
            <div
              aria-hidden="true"
              className="h-14 w-full rounded-lg border border-border p-2 flex flex-col justify-between overflow-hidden"
              style={{ backgroundColor: "#f8f9fa" }}
            >
              <div className="flex items-center justify-between">
                <span className="h-1.5 w-10 rounded-full" style={{ backgroundColor: "#cbd5e1" }} />
                <span className="h-1.5 w-4 rounded-full" style={{ backgroundColor: "#0f766e" }} />
              </div>
              <div className="flex items-end gap-1.5 h-6">
                <span className="w-1.5 h-3 rounded-xs" style={{ backgroundColor: "#dc2626" }} />
                <span className="w-1.5 h-4 rounded-xs" style={{ backgroundColor: "#0f766e" }} />
                <span className="w-1.5 h-2.5 rounded-xs" style={{ backgroundColor: "#dc2626" }} />
                <span className="w-1.5 h-5 rounded-xs" style={{ backgroundColor: "#0f766e" }} />
                <span className="w-1.5 h-6 rounded-xs" style={{ backgroundColor: "#0f766e" }} />
                <span className="ml-auto h-4 w-12 rounded-sm" style={{ backgroundColor: "#e2e8f0" }} />
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <SunIcon className="size-3.5 text-warn shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground leading-snug">
                    {isVi ? "Bone Paper Sáng" : "Bone Paper Light"}
                  </p>
                  <p className="text-[10px] text-muted-foreground leading-snug">
                    {isVi ? "Nền giấy dịu · Mực lục đậm" : "Warm paper · Deep teal ink"}
                  </p>
                </div>
              </div>
              {currentTheme === "light" && (
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <CheckIcon className="size-3" aria-hidden="true" />
                </span>
              )}
            </div>
          </button>
        </div>
      </section>

      {/* 2. Language & Live Clock Row (2 columns on wider containers, stacked on phones) */}
      <div className="grid grid-cols-1 @lg:grid-cols-2 gap-3">
        <section
          data-setting-section="desk-language"
          className={cn(
            "rounded-2xl border border-border bg-card p-3.5 sm:p-4 space-y-3 transition-shadow",
            highlightedSection === "desk-language" && "ring-2 ring-primary/60",
          )}
        >
          <div className="flex items-center gap-2">
            <GlobeIcon className="size-4 text-primary shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <Label htmlFor="settings-locale-group" className="text-xs font-semibold block">
                {t.settings.language}
              </Label>
              <p className="text-[11px] text-muted-foreground leading-tight">
                {t.settings.languageHint}
              </p>
            </div>
          </div>

          <div
            id="settings-locale-group"
            role="radiogroup"
            aria-label={t.settings.language}
            className="grid grid-cols-2 gap-2"
          >
            {LOCALES.map((loc) => {
              const active = settings.locale === loc;
              return (
                <button
                  key={loc}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() =>
                    onChange({
                      ...settings,
                      locale: loc as Locale,
                    })
                  }
                  className={cn(
                    "flex min-h-[44px] sm:min-h-[40px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-background/50 text-muted-foreground hover:border-border-strong hover:text-foreground",
                  )}
                >
                  <div className="min-w-0">
                    <span className="block text-xs font-semibold truncate">
                      {LOCALE_LABEL[loc]}
                    </span>
                    <span className="font-mono text-[10px] uppercase opacity-70">
                      {loc}
                    </span>
                  </div>
                  {active && <CheckIcon className="size-3.5 text-primary shrink-0" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </section>

        <section
          data-setting-section="desk-clock"
          className={cn(
            "rounded-2xl border border-border bg-card p-3.5 sm:p-4 flex flex-col justify-between gap-3 transition-shadow",
            highlightedSection === "desk-clock" && "ring-2 ring-primary/60",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ClockIcon className="size-4 text-primary shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold text-foreground truncate">
                {isVi ? "Đồng hồ phiên giao dịch" : "Market Session Clock"}
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-bull shrink-0">
              <span className="size-1.5 rounded-full bg-bull" aria-hidden="true" />
              LIVE
            </span>
          </div>
          <DualClock variant="panel" live />
        </section>
      </div>

      {/* 3. Data Feed & PWA Install */}
      <div className="grid grid-cols-1 @lg:grid-cols-2 gap-3">
        <section
          data-setting-section="desk-datasource"
          className={cn(
            "rounded-2xl border border-border bg-card p-3.5 sm:p-4 space-y-2 transition-shadow",
            highlightedSection === "desk-datasource" && "ring-2 ring-primary/60",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <DatabaseIcon className="size-4 text-primary shrink-0" aria-hidden="true" />
              <Label className="text-xs font-semibold truncate">
                {t.settings.dataSource}
              </Label>
            </div>
            <Badge variant="success" size="sm" dot>
              active
            </Badge>
          </div>
          <div className="rounded-xl border border-border-subtle bg-muted/40 px-3 py-2">
            <p className="text-xs font-semibold text-foreground">
              {t.settings.dataSourceGate}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground leading-snug">
              {t.settings.dataSourceGateHint}
            </p>
          </div>
        </section>

        <section
          data-setting-section="desk-pwa"
          className={cn(
            "rounded-2xl border border-border bg-card p-3.5 sm:p-4 flex flex-col justify-center transition-shadow",
            highlightedSection === "desk-pwa" && "ring-2 ring-primary/60",
          )}
        >
          <InstallAppSection />
        </section>
      </div>

      {/* 4. Registered AI Tools Inventory (real count from constants.ts) */}
      <section
        data-setting-section="desk-tools"
        className={cn(
          "rounded-2xl border border-border bg-card p-3.5 sm:p-4 transition-shadow",
          highlightedSection === "desk-tools" && "ring-2 ring-primary/60",
        )}
      >
        <button
          type="button"
          onClick={() => setToolsExpanded((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left cursor-pointer touch-manipulation min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
        >
          <div className="flex items-center gap-2 min-w-0">
            <WrenchIcon className="size-4 text-muted-foreground shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold text-foreground truncate">
              {isVi
                ? `Công cụ AI đã đăng ký (${ALL_TOOL_IDS.length})`
                : `Registered AI Copilot Tools (${ALL_TOOL_IDS.length})`}
            </span>
          </div>
          <ChevronDownIcon
            className={cn(
              "size-4 text-muted-foreground transition-transform shrink-0",
              toolsExpanded && "rotate-180",
            )}
            aria-hidden="true"
          />
        </button>

        {toolsExpanded && (
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border-subtle pt-3">
            {ALL_TOOL_IDS.map((toolId) => (
              <code
                key={toolId}
                className="rounded-lg border border-border bg-muted/40 px-2 py-1 font-mono text-[11px] text-foreground/90"
              >
                {toolId}
              </code>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

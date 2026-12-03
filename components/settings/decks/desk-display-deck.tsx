"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckIcon,
  ClockIcon,
  DatabaseIcon,
  GlobeIcon,
  WrenchIcon,
} from "lucide-react";
import { CollapsibleContent, ToggleChevron } from "@/components/ui/collapsible-motion";

import { Badge } from "@/components/panelui/badge";
import { ChoiceCards } from "@/components/panelui/choice-cards";
import { Frame } from "@/components/panelui/frame";
import { Label } from "@/components/panelui/label";
import { DualClock } from "@/components/desk/dual-clock";
import { InstallAppSection } from "@/components/install-prompt";
import { useTheme } from "@/components/theme-provider";
import { TOOLS } from "@/lib/ai/prompts/constants";
import { LOCALES, LOCALE_LABEL, useI18n, type Locale } from "@/lib/i18n";
import type { LabSettings } from "@/lib/lab-settings";
import { cn } from "@/lib/utils";
import {
  FROSTED_PANEL_CARD,
  FROSTED_PANEL_CARD_ACTIVE,
  FROSTED_PANEL_CARD_INTERACTIVE,
} from "@/components/panelui/frosted-surface";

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
  const lastThemePointerEventRef = useRef<React.MouseEvent | undefined>(undefined);

  useEffect(() => {
    setMounted(true);
  }, []);

  const currentTheme = mounted ? resolvedTheme : "dark";

  return (
    <div className="space-y-2.5">
      {/* 1. Appearance Swatch ChoiceCards inside PanelUI Frame */}
      <Frame
        variant="band"
        render={<section />}
        data-setting-section="desk-appearance"
        className={cn(
          "rounded-2xl transition-shadow",
          highlightedSection === "desk-appearance" && "ring-2 ring-primary/60",
        )}
      >
        <Frame.Header className="px-3.5 py-2">
          <Frame.Title className="text-xs font-semibold text-foreground">
            {t.settings.appearance}
          </Frame.Title>
          <Frame.Description className="text-[11px]">
            {isVi
              ? "Hai bảng màu chuẩn terminal được tinh chỉnh độ tương phản."
              : "Two terminal-calibrated surfaces with verified AA contrast."}
          </Frame.Description>
          <Frame.Action>
            <Badge variant="outline" size="sm" className="font-mono text-[10px]">
              {currentTheme === "dark" ? "AMOLED" : "PAPER"}
            </Badge>
          </Frame.Action>
        </Frame.Header>

        <Frame.Panel className="rounded-xl p-3">
          <ChoiceCards
            columns={2}
            aspect="16 / 5"
            value={currentTheme}
            onValueChange={(next) => {
              if (next === "dark" || next === "light") {
                setTheme(next, { event: lastThemePointerEventRef.current });
              }
            }}
            aria-label={t.settings.appearance}
          >
            {/* Obsidian Dark Swatch */}
            <ChoiceCards.Item
              value="dark"
              onClick={(e) => {
                lastThemePointerEventRef.current = e;
              }}
            >
              <ChoiceCards.Media className="p-2" style={{ backgroundColor: "#000000" }}>
                <div className="flex h-full w-full flex-col justify-between">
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
              </ChoiceCards.Media>
              <ChoiceCards.Label>AMOLED Obsidian</ChoiceCards.Label>
              <ChoiceCards.Description>
                {isVi ? "Đen sâu 0-nit · Viền mảnh" : "True black 0-nit · Hairline"}
              </ChoiceCards.Description>
            </ChoiceCards.Item>

            {/* Bone Paper Light Swatch */}
            <ChoiceCards.Item
              value="light"
              onClick={(e) => {
                lastThemePointerEventRef.current = e;
              }}
            >
              <ChoiceCards.Media className="p-2" style={{ backgroundColor: "#f8f9fa" }}>
                <div className="flex h-full w-full flex-col justify-between">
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
              </ChoiceCards.Media>
              <ChoiceCards.Label>
                {isVi ? "Bone Paper Sáng" : "Bone Paper Light"}
              </ChoiceCards.Label>
              <ChoiceCards.Description>
                {isVi ? "Nền giấy dịu · Mực lục đậm" : "Warm paper · Deep teal ink"}
              </ChoiceCards.Description>
            </ChoiceCards.Item>
          </ChoiceCards>
        </Frame.Panel>
      </Frame>

      {/* 2. Language & Live Clock Row */}
      <div className="grid grid-cols-1 @lg:grid-cols-2 gap-3">
        <Frame
          variant="band"
          render={<section />}
          data-setting-section="desk-language"
          className={cn(
            "rounded-2xl transition-shadow",
            highlightedSection === "desk-language" && "ring-2 ring-primary/60",
          )}
        >
          <Frame.Header className="px-3.5 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <GlobeIcon className="size-4 text-primary shrink-0" aria-hidden="true" />
              <Frame.Title className="text-xs font-semibold text-foreground truncate">
                {t.settings.language}
              </Frame.Title>
            </div>
            <Frame.Description className="text-[11px] leading-tight">
              {t.settings.languageHint}
            </Frame.Description>
          </Frame.Header>

          <Frame.Panel className="rounded-xl p-3">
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
                        ? FROSTED_PANEL_CARD_ACTIVE
                        : cn(FROSTED_PANEL_CARD_INTERACTIVE, "text-muted-foreground hover:text-foreground"),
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
          </Frame.Panel>
        </Frame>

        <Frame
          variant="band"
          render={<section />}
          data-setting-section="desk-clock"
          className={cn(
            "rounded-2xl transition-shadow",
            highlightedSection === "desk-clock" && "ring-2 ring-primary/60",
          )}
        >
          <Frame.Header className="px-3.5 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <ClockIcon className="size-4 text-primary shrink-0" aria-hidden="true" />
              <Frame.Title className="text-xs font-semibold text-foreground truncate">
                {isVi ? "Đồng hồ phiên giao dịch" : "Market Session Clock"}
              </Frame.Title>
            </div>
            <Frame.Action>
              <Badge variant="success" size="sm" dot className="font-mono text-[10px]">
                LIVE
              </Badge>
            </Frame.Action>
          </Frame.Header>
          <Frame.Panel className="rounded-xl p-3 flex-1 justify-center">
            <DualClock variant="panel" live />
          </Frame.Panel>
        </Frame>
      </div>

      {/* 3. Data Feed & PWA Install */}
      <div className="grid grid-cols-1 @lg:grid-cols-2 gap-3">
        <Frame
          variant="band"
          render={<section />}
          data-setting-section="desk-datasource"
          className={cn(
            "rounded-2xl transition-shadow",
            highlightedSection === "desk-datasource" && "ring-2 ring-primary/60",
          )}
        >
          <Frame.Header className="px-3.5 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <DatabaseIcon className="size-4 text-primary shrink-0" aria-hidden="true" />
              <Label className="text-xs font-semibold truncate">
                {t.settings.dataSource}
              </Label>
            </div>
            <Frame.Action>
              <Badge variant="success" size="sm" dot>
                active
              </Badge>
            </Frame.Action>
          </Frame.Header>
          <Frame.Panel className="rounded-xl p-3">
            <div className="rounded-xl border border-border-subtle bg-muted/40 px-3 py-2">
              <p className="text-xs font-semibold text-foreground">
                {t.settings.dataSourceGate}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground leading-snug">
                {t.settings.dataSourceGateHint}
              </p>
            </div>
          </Frame.Panel>
        </Frame>

        <section
          data-setting-section="desk-pwa"
          className={cn(
            "rounded-2xl p-3.5 sm:p-4 flex flex-col justify-center transition-shadow",
            FROSTED_PANEL_CARD,
            highlightedSection === "desk-pwa" && "ring-2 ring-primary/60",
          )}
        >
          <InstallAppSection />
        </section>
      </div>

      {/* 4. Registered AI Tools Inventory */}
      <Frame
        variant="band"
        render={<section />}
        data-setting-section="desk-tools"
        className={cn(
          "rounded-2xl transition-shadow",
          highlightedSection === "desk-tools" && "ring-2 ring-primary/60",
        )}
      >
        <Frame.Panel className="rounded-xl p-3 sm:p-3.5">
          <button
            type="button"
            aria-expanded={toolsExpanded}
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
            <ToggleChevron
              open={toolsExpanded}
              className="size-4 text-muted-foreground shrink-0"
            />
          </button>

          <CollapsibleContent open={toolsExpanded} innerClassName="mt-3 flex flex-wrap gap-1.5 border-t border-border-subtle pt-3">
              {ALL_TOOL_IDS.map((toolId) => (
                <code
                  key={toolId}
                  className="rounded-lg border border-border bg-muted/40 px-2 py-1 font-mono text-[11px] text-foreground/90"
                >
                  {toolId}
                </code>
              ))}
          </CollapsibleContent>
        </Frame.Panel>
      </Frame>
    </div>
  );
}

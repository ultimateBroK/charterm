"use client";

import { useState } from "react";
import { Settings2Icon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import {
  FOREX_DATA_SOURCES,
  type ForexDataSource,
} from "@/lib/forex/data-source";
import {
  LOCALES,
  LOCALE_LABEL,
  useI18n,
  type Locale,
} from "@/lib/i18n";
import {
  persistDataSourceToServer,
  type LabSettings,
} from "@/lib/lab-settings";
import { cn } from "@/lib/utils";

import { ThemeToggle } from "./theme-toggle";

export type { LabSettings };

type SettingsSheetProps = {
  settings: LabSettings;
  onChange: (next: LabSettings) => void;
  modelId: string;
};

export function SettingsSheet({
  settings,
  onChange,
  modelId,
}: SettingsSheetProps) {
  const { t } = useI18n();
  const [sourceStatus, setSourceStatus] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [sourceError, setSourceError] = useState<string | null>(null);

  const setDataSource = async (dataSource: ForexDataSource) => {
    if (dataSource === settings.dataSource) return;
    const next = { ...settings, dataSource };
    onChange(next);
    setSourceStatus("saving");
    setSourceError(null);
    try {
      await persistDataSourceToServer(dataSource);
      setSourceStatus("saved");
      window.setTimeout(() => setSourceStatus("idle"), 1500);
    } catch (err) {
      setSourceStatus("error");
      setSourceError(
        err instanceof Error ? err.message : t.settings.dataSourceError,
      );
    }
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label={t.settings.ariaLabel}
        >
          <Settings2Icon className="size-4" />
        </Button>
      </SheetTrigger>
      <SheetContent className="glass-elevated w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{t.settings.title}</SheetTitle>
          <SheetDescription>{t.settings.description}</SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-6 px-4">
          <section className="space-y-2">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {t.settings.model}
            </p>
            <div className="glass-inset flex items-center justify-between gap-3 rounded-lg px-3 py-2">
              <div>
                <p className="text-sm font-medium">DeepSeek V4 Flash</p>
                <p className="text-xs text-muted-foreground">{modelId}</p>
                <p className="mt-0.5 text-[10px] text-muted-foreground/80">
                  reasoningEffort: max (server)
                </p>
              </div>
              <Badge variant="secondary">flash · max</Badge>
            </div>
          </section>

          <Separator />

          <section className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <Label htmlFor="thinking">{t.settings.thinking}</Label>
                <p className="text-xs text-muted-foreground">
                  {t.settings.thinkingHint}
                </p>
              </div>
              <Switch
                id="thinking"
                checked={settings.thinking}
                onCheckedChange={(thinking) =>
                  onChange({ ...settings, thinking })
                }
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <Label>{t.settings.appearance}</Label>
                <p className="text-xs text-muted-foreground">
                  {t.settings.appearanceHint}
                </p>
              </div>
              <ThemeToggle />
            </div>

            <div className="space-y-2">
              <div className="space-y-0.5">
                <Label htmlFor="locale">{t.settings.language}</Label>
                <p className="text-xs text-muted-foreground">
                  {t.settings.languageHint}
                </p>
              </div>
              <div
                id="locale"
                role="radiogroup"
                aria-label={t.settings.language}
                className="glass-chip flex rounded-lg p-0.5"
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
                        "flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors touch-manipulation",
                        active
                          ? "bg-primary-soft text-primary shadow-sm"
                          : "text-muted-foreground hover:text-foreground/80",
                      )}
                    >
                      <span className="font-mono text-[10px] uppercase opacity-70">
                        {loc}
                      </span>
                      <span className="ml-1.5">{LOCALE_LABEL[loc]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="space-y-0.5">
                <Label id="data-source-label">{t.settings.dataSource}</Label>
                <p className="text-xs text-muted-foreground">
                  {t.settings.dataSourceHint}
                </p>
              </div>
              <div
                role="radiogroup"
                aria-labelledby="data-source-label"
                className="space-y-2"
              >
                {FOREX_DATA_SOURCES.map((src) => {
                  const active = settings.dataSource === src;
                  const title =
                    src === "gate"
                      ? t.settings.dataSourceGate
                      : t.settings.dataSourceDuka;
                  const hint =
                    src === "gate"
                      ? t.settings.dataSourceGateHint
                      : t.settings.dataSourceDukaHint;
                  return (
                    <button
                      key={src}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={sourceStatus === "saving"}
                      onClick={() => void setDataSource(src)}
                      className={cn(
                        "w-full rounded-lg border px-3 py-2.5 text-left transition-colors touch-manipulation",
                        active
                          ? "border-primary/40 bg-primary-soft/60"
                          : "border-border/60 hover:bg-muted/30",
                        sourceStatus === "saving" && "opacity-70",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">{title}</span>
                        {active ? (
                          <Badge variant="secondary" className="text-[10px]">
                            active
                          </Badge>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {hint}
                      </p>
                    </button>
                  );
                })}
              </div>
              {sourceStatus === "saving" ? (
                <p className="text-[11px] text-muted-foreground">
                  {t.settings.dataSourceSaving}
                </p>
              ) : null}
              {sourceStatus === "saved" ? (
                <p className="text-[11px] text-primary">
                  {t.settings.dataSourceSaved}
                </p>
              ) : null}
              {sourceStatus === "error" ? (
                <p className="text-[11px] text-destructive" role="alert">
                  {sourceError ?? t.settings.dataSourceError}
                </p>
              ) : null}
            </div>
          </section>

          <Separator />

          <section className="space-y-2 text-xs text-muted-foreground">
            <p>
              Tools:{" "}
              <code className="text-foreground">analyze_forex</code>,{" "}
              <code className="text-foreground">compare_forex</code>,{" "}
              <code className="text-foreground">economic_calendar</code>,{" "}
              <code className="text-foreground">forex_session</code>,{" "}
              <code className="text-foreground">forex_smc</code>,{" "}
              <code className="text-foreground">forex_correlation</code>,{" "}
              <code className="text-foreground">get_weather</code>, demos.
            </p>
            <p>{t.settings.phaseNote}</p>
            <p>{t.settings.weatherNote}</p>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}

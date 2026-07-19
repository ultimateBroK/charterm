"use client";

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

import { ThemeToggle } from "./theme-toggle";

export type LabSettings = {
  thinking: boolean;
};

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
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8" aria-label="Cài đặt">
          <Settings2Icon className="size-4" />
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Cài đặt lab</SheetTitle>
          <SheetDescription>
            Tùy chọn hiển thị và model. API key chỉ nằm server-side.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-6 px-4">
          <section className="space-y-2">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Model
            </p>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-muted/30 px-3 py-2">
              <div>
                <p className="text-sm font-medium">DeepSeek V4 Flash</p>
                <p className="text-xs text-muted-foreground">{modelId}</p>
                <p className="text-[10px] text-muted-foreground/80 mt-0.5">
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
                <Label htmlFor="thinking">Thinking mode</Label>
                <p className="text-xs text-muted-foreground">
                  Mặc định bật. Chain-of-thought DeepSeek V4 với effort{" "}
                  <strong className="text-foreground/80">max</strong> (chậm hơn,
                  kỹ hơn).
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
                <Label>Giao diện</Label>
                <p className="text-xs text-muted-foreground">Sáng / tối theo hệ thống</p>
              </div>
              <ThemeToggle />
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
            <p>
              Forex Phase F: Liquidity, Premium/Discount, multi-TF, m5 Silver
              Bullet, correlation. Calendar scopes. Chat: SQLite.
            </p>
            <p>Weather: Open-Meteo (no API key). Phân tích mang tính giáo dục.</p>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}

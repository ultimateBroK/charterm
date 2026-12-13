"use client";

import { useCallback, useEffect, useState } from "react";
import { KeyRoundIcon } from "lucide-react";
import { McpConfigPanel } from "@/components/mt5/mcp-config-panel";
import { TelegramConfigPanel } from "@/components/mt5/telegram-config-panel";
import { ProprConfigDialog } from "@/components/propr/propr-config-dialog";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import {
  FROSTED_PANEL_CARD,
  FROSTED_PANEL_SUBCARD,
} from "@/components/panelui/frosted-surface";
import { useI18n } from "@/lib/i18n";
import type { ProprConfigStatus, ProprEnvironment } from "@/lib/propr/types";
import { cn } from "@/lib/utils";

export function Mt5BridgeDeck({
  highlightedSection,
}: {
  highlightedSection: string | null;
}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [proprConfig, setProprConfig] = useState<ProprConfigStatus | null>(null);
  const [proprDialogOpen, setProprDialogOpen] = useState(false);

  const loadProprConfig = useCallback(async () => {
    try {
      const res = await fetch("/api/propr/config");
      const json = await res.json();
      if (res.ok && json?.ok) {
        setProprConfig(json as ProprConfigStatus);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadProprConfig();
  }, [loadProprConfig]);

  const handleSavePropr = async (input: {
    apiKey: string;
    builderCode?: string;
    env?: ProprEnvironment;
    testConnection?: boolean;
  }) => {
    const res = await fetch("/api/propr/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const json = await res.json();
    if (!res.ok || !json?.ok) {
      throw new Error(json?.error || "Failed to save Propr config");
    }
    setProprConfig(json as ProprConfigStatus);
    return json;
  };

  return (
    <div className="space-y-3">
      <div
        data-setting-section="mt5-mcp"
        className={cn(
          "rounded-2xl transition-shadow",
          highlightedSection === "mt5-mcp" && "ring-2 ring-primary/60",
        )}
      >
        <McpConfigPanel />
      </div>

      <section className={cn("rounded-2xl p-3.5 sm:p-4 space-y-2.5", FROSTED_PANEL_CARD)}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <KeyRoundIcon className="size-4 text-primary shrink-0" aria-hidden="true" />
            <h3 className="text-xs font-semibold text-foreground truncate">
              {isVi ? "Propr.xyz Live (Chỉ đọc)" : "Propr.xyz Live (Read-Only)"}
            </h3>
          </div>
          <Badge
            variant={proprConfig?.configured ? "success" : "secondary"}
            size="sm"
            dot={proprConfig?.configured}
            className="font-mono text-[10px] shrink-0"
          >
            {proprConfig?.configured ? proprConfig.env.toUpperCase() : "OFF"}
          </Badge>
        </div>
        <div className={cn("rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs", FROSTED_PANEL_SUBCARD)}>
          <div className="space-y-0.5 font-mono text-[11px] text-muted-foreground min-w-0">
            <div>
              Key: <span className="text-foreground">{proprConfig?.apiKeyPreview ?? "—"}</span>
            </div>
            <div>
              Builder:{" "}
              <span className="text-foreground">{proprConfig?.builderCodePreview ?? "—"}</span>
            </div>
          </div>
          <Button type="button" size="xs" variant="outline" onClick={() => setProprDialogOpen(true)}>
            {isVi ? "Cấu hình Propr API" : "Configure Propr API"}
          </Button>
        </div>
      </section>

      <ProprConfigDialog
        open={proprDialogOpen}
        onOpenChange={setProprDialogOpen}
        configStatus={proprConfig}
        onSave={handleSavePropr}
      />
    </div>
  );
}

export function TelegramBotDeck({
  isDesktop,
  highlightedSection,
}: {
  isDesktop: boolean;
  highlightedSection: string | null;
}) {
  return (
    <div
      data-setting-section="telegram-bot"
      className={cn(
        "rounded-2xl transition-shadow",
        highlightedSection === "telegram-bot" && "ring-2 ring-primary/60",
      )}
    >
      <TelegramConfigPanel layout={isDesktop ? "wide" : "stacked"} />
    </div>
  );
}

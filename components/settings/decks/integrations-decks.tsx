"use client";

import { useCallback, useEffect, useState } from "react";
import { McpConfigPanel } from "@/components/mt5/mcp-config-panel";
import { TelegramConfigPanel } from "@/components/mt5/telegram-config-panel";
import { ProprConfigSection } from "@/components/propr/propr-config-dialog";
import { FROSTED_PANEL_CARD } from "@/components/panelui/frosted-surface";
import type { ProprConfigStatus, ProprEnvironment } from "@/lib/propr/types";
import { cn } from "@/lib/utils";

export function Mt5BridgeDeck({
  highlightedSection,
}: {
  highlightedSection: string | null;
}) {
  const [proprConfig, setProprConfig] = useState<ProprConfigStatus | null>(null);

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

      <section className={cn("rounded-2xl p-2", FROSTED_PANEL_CARD)}>
        <ProprConfigSection configStatus={proprConfig} onSave={handleSavePropr} />
      </section>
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

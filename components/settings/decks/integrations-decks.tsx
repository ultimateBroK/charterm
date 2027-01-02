"use client";

import { PROPR_CONFIG_CHANGED } from "@/lib/propr/account-query";
import { useCallback, useEffect, useState } from "react";
import { McpConfigPanel } from "@/components/mt5/mcp-config-panel";
import { TelegramConfigPanel } from "@/components/mt5/telegram-config-panel";
import { ProprConfigSection } from "@/components/propr/propr-config-dialog";
import type { ProprConfigStatus, ProprEnvironment } from "@/lib/propr/types";
import { cn } from "@/lib/utils";
import { SETTINGS_SECTION } from "../settings-styles";

const integrationPanel =
  "rounded-none border-0 bg-transparent shadow-none dark:bg-transparent dark:shadow-none [&>div]:px-0 [&>div:first-child]:pt-0";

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
    window.dispatchEvent(new Event(PROPR_CONFIG_CHANGED));
    setProprConfig(json as ProprConfigStatus);
    return json;
  };

  return (
    <div className="space-y-3.5 sm:space-y-4">
      <div
        data-setting-section="mt5-mcp"
        className={cn(
          SETTINGS_SECTION,
          highlightedSection === "mt5-mcp" && "ring-2 ring-primary/60",
        )}
      >
        <McpConfigPanel className={integrationPanel} />
      </div>

      <section
        data-setting-section="propr-api"
        className={cn(
          SETTINGS_SECTION,
          highlightedSection === "propr-api" && "bg-primary/5 ring-2 ring-primary/45 ring-offset-2 ring-offset-background",
        )}
      >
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
        SETTINGS_SECTION,
        highlightedSection === "telegram-bot" && "ring-2 ring-primary/60",
      )}
    >
      <TelegramConfigPanel className={integrationPanel} layout={isDesktop ? "wide" : "stacked"} />
    </div>
  );
}

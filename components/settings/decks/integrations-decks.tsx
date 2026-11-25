"use client";

import { McpConfigPanel } from "@/components/mt5/mcp-config-panel";
import { TelegramConfigPanel } from "@/components/mt5/telegram-config-panel";
import { cn } from "@/lib/utils";

export function Mt5BridgeDeck({
  highlightedSection,
}: {
  highlightedSection: string | null;
}) {
  return (
    <div
      data-setting-section="mt5-mcp"
      className={cn(
        "rounded-2xl transition-shadow",
        highlightedSection === "mt5-mcp" && "ring-2 ring-primary/60",
      )}
    >
      <McpConfigPanel />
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

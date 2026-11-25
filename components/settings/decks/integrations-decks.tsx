"use client";

import { McpConfigPanel } from "@/components/mt5/mcp-config-panel";
import { TelegramConfigPanel } from "@/components/mt5/telegram-config-panel";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function Mt5BridgeDeck({
  highlightedSection,
}: {
  highlightedSection: string | null;
}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-foreground">
          {isVi ? "Cầu nối MT5 Native MCP" : "MT5 Native MCP Bridge"}
        </h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {isVi
            ? "Đồng bộ tài khoản, vị thế trực tiếp và luồng giá broker từ MetaTrader 5 cục bộ."
            : "Sync live account equity, open positions, and broker ticks from local MetaTrader 5."}
        </p>
      </div>

      <div
        data-setting-section="mt5-mcp"
        className={cn(
          "rounded-2xl transition-shadow",
          highlightedSection === "mt5-mcp" && "ring-2 ring-primary/60",
        )}
      >
        <McpConfigPanel />
      </div>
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
  const { locale } = useI18n();
  const isVi = locale === "vi";

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-foreground">
          {isVi ? "Telegram Bot & Cảnh báo Chart" : "Telegram Bot & Chart Dispatch"}
        </h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {isVi
            ? "Gửi ảnh chụp biểu đồ lệnh và cảnh báo đóng mở vị thế tới các kênh Telegram."
            : "Dispatch live position snapshots and trade alerts to your configured Telegram channels."}
        </p>
      </div>

      <div
        data-setting-section="telegram-bot"
        className={cn(
          "rounded-2xl transition-shadow",
          highlightedSection === "telegram-bot" && "ring-2 ring-primary/60",
        )}
      >
        <TelegramConfigPanel layout={isDesktop ? "wide" : "stacked"} />
      </div>
    </div>
  );
}

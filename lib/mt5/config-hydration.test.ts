import { describe, expect, it } from "bun:test";
import {
  resolveHydratedMcpConfig,
  resolveHydratedTelegramConfig,
} from "./config-hydration";

describe("MT5 & Telegram server-to-UI config hydration", () => {
  it("hydrates full Telegram config from server when localStorage is empty", () => {
    const res = resolveHydratedTelegramConfig(
      null,
      {
        enabled: true,
        botToken: "123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZ123456789",
        chatIds: ["-1001234567890"],
        activeChatIds: ["-1001234567890"],
        notifyTradeOpening: true,
        showPositionChart: false,
        language: "vi",
      },
      "en",
    );

    expect(res.source).toBe("server");
    expect(res.config.enabled).toBe(true);
    expect(res.config.botToken).toBe("123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZ123456789");
    expect(res.config.chatIds).toEqual(["-1001234567890"]);
    expect(res.selectedChannels).toEqual(["-1001234567890"]);
    expect(res.config.showPositionChart).toBe(false);
    expect(res.config.language).toBe("vi");
  });

  it("hydrates Telegram config from server when localStorage only has empty/default credentials", () => {
    const res = resolveHydratedTelegramConfig(
      { enabled: false, botToken: "", chatId: "", chatIds: [""] },
      {
        enabled: true,
        botToken: "99999999:TOKEN_FROM_SERVER_FILE_123456789012345",
        chatId: "-100987654321",
      },
      "vi",
    );

    expect(res.source).toBe("server");
    expect(res.config.enabled).toBe(true);
    expect(res.config.botToken).toContain("TOKEN_FROM_SERVER_FILE");
    expect(res.config.chatIds).toEqual(["-100987654321"]);
    expect(res.selectedChannels).toEqual(["-100987654321"]);
  });

  it("preserves local Telegram credentials and backfills missing chatIds from server", () => {
    const res = resolveHydratedTelegramConfig(
      {
        enabled: true,
        botToken: "11111111:LOCAL_OVERRIDE_TOKEN_12345678901234567",
        chatIds: [""],
      },
      {
        enabled: true,
        botToken: "99999999:SERVER_TOKEN_1234567890123456789012345",
        chatIds: ["-100555555555"],
      },
      "en",
    );

    expect(res.source).toBe("local");
    expect(res.config.botToken).toContain("LOCAL_OVERRIDE_TOKEN");
    expect(res.config.chatIds).toEqual(["-100555555555"]);
    expect(res.selectedChannels).toEqual(["-100555555555"]);
  });

  it("hydrates MCP endpoint and serverHasApiKey when localStorage is empty", () => {
    const res = resolveHydratedMcpConfig(null, {
      ok: true,
      mcpEndpoint: "http://127.0.0.1:22347/mcp",
      hasApiKey: true,
      mtMarketDataKey: "md-key",
    });

    expect(res.source).toBe("server");
    expect(res.serverHasApiKey).toBe(true);
    expect(res.config.endpoint).toBe("http://127.0.0.1:22347/mcp");
    expect(res.config.mtMarketDataKey).toBe("md-key");
  });
});

it("the server MT5 switch overrides legacy browser settings in both directions", () => {
  for (const enabled of [false, true]) {
    const result = resolveHydratedMcpConfig(
      { enabled: !enabled, endpoint: "http://localhost:22345/mcp" },
      { enabled, hasApiKey: true },
    );
    expect(result.config.enabled).toBe(enabled);
    expect(result.serverHasApiKey).toBe(true);
  }
  expect(resolveHydratedMcpConfig(null, null).config.enabled).toBe(false);
});

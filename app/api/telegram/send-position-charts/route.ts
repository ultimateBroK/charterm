import { NextRequest, NextResponse } from "next/server";
import { getTelegramChatIds, sendTelegramPhotoToAll, formatPositionStatusChartMessage } from "@/lib/telegram/bot";
import { renderPositionChartPng, buildDemoPosition, fetchChartBars } from "@/lib/telegram/chart-renderer";
import { getLatestMt5Result, pollMt5Once } from "@/lib/mt5/background-worker";
import { MOCK_DEMO_POSITIONS } from "@/lib/mt5/mock-data";
import { loadRuntimeMcpConfig } from "@/lib/mt5/runtime-config";
import type { TelegramNotificationConfig, Mt5Position } from "@/lib/mt5/types";

/**
 * Pushes a position-status chart photo for EVERY open position that has both
 * TP & SL set (black candlestick chart with ENTRY/TP/SL drawn).
 *
 *   - `demo: true`  → uses the mock demo positions (XAUUSD BUY, EURUSD SELL)
 *     so the user can preview the full real-order flow without touching MT5.
 *   - default       → REAL open orders fetched from the local MT5 MCP bridge
 *     (background worker cache or on-demand poll).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const config: TelegramNotificationConfig = body.config || body;
    const targetChatIds: string[] | undefined = body.targetChatIds;
    const targetChatId: string | undefined = body.targetChatId;
    const demo: boolean = body.demo === true;

    let chatIds = config ? getTelegramChatIds(config) : [];
    if (Array.isArray(targetChatIds) && targetChatIds.length > 0) {
      chatIds = targetChatIds.map((c) => String(c).trim()).filter((c) => c.length > 0);
    } else if (targetChatId && targetChatId.trim().length > 0 && targetChatId !== "all") {
      chatIds = [targetChatId.trim()];
    }

    if (!config || !config.botToken || chatIds.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            config?.language === "vi"
              ? "Vui lòng nhập Telegram Bot Token và ít nhất 1 Chat ID hợp lệ."
              : "Bot token and Chat ID are required.",
        },
        { status: 400 }
      );
    }

    let positions: Mt5Position[];
    if (demo) {
      // Re-anchor demo positions to the CURRENT market price (mock open prices
      // are stale) so the demo chart shows levels sitting in the right place.
      positions = [];
      for (const p of MOCK_DEMO_POSITIONS) {
        const data = await fetchChartBars(p.symbol, undefined);
        const last = data?.bars[data.bars.length - 1]?.close;
        if (last && last > 0) {
          const anchored = buildDemoPosition(p.symbol, last, {
            type: p.type,
            volume: p.volume,
            ticket: p.ticket,
          });
          positions.push({
            ticket: anchored.ticket ?? p.ticket,
            symbol: p.symbol,
            type: anchored.type,
            volume: anchored.volume ?? p.volume,
            openPrice: anchored.openPrice,
            currentPrice: anchored.currentPrice ?? last,
            sl: anchored.sl,
            tp: anchored.tp,
            profit: 0,
            swap: 0,
            commission: 0,
            openTime: p.openTime,
            comment: p.comment,
          });
        } else {
          positions.push(p);
        }
      }
    } else {
      let workerResult = getLatestMt5Result();
      // If worker cache isn't available or offline, attempt a live poll on demand
      if (!workerResult?.account) {
        workerResult = await pollMt5Once();
      }

      if (!workerResult?.account) {
        return NextResponse.json(
          {
            success: false,
            error:
              config.language === "vi"
                ? "Không kết nối được với MT5 MCP Terminal (http://127.0.0.1:22345/mcp). Vui lòng đảm bảo ứng dụng MT5 đang mở và MCP Server đang hoạt động."
                : "Unable to connect to MT5 MCP Terminal (http://127.0.0.1:22345/mcp). Please verify MT5 terminal & MCP Server are running.",
          },
          { status: 503 }
        );
      }
      positions = workerResult.positions ?? [];
    }

    if (positions.length === 0) {
      return NextResponse.json({
        success: true,
        message:
          config.language === "vi"
            ? "Hiện tại không có vị thế MT5 nào đang mở để vẽ chart."
            : "No open positions available to chart.",
        sent: 0,
        skipped: 0,
      });
    }

    const runtime = loadRuntimeMcpConfig();
    const mtKey = runtime.mtMarketDataKey;
    const language = config.language === "vi" ? "vi" : "en";

    let sent = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (let i = 0; i < positions.length; i++) {
      const pos = positions[i];
      const hasValidPrice = pos.openPrice > 0;

      if (!hasValidPrice) {
        skipped++;
        errors.push(`#${pos.ticket} (${pos.symbol}): không có giá mở lệnh hợp lệ — bỏ qua`);
        continue;
      }
      if (i > 0) {
        // Rate-limit guard between photo sends
        await new Promise((r) => setTimeout(r, 1200));
      }

      try {
        const png = await renderPositionChartPng(
          pos.symbol,
          {
            type: pos.type,
            openPrice: pos.openPrice,
            sl: pos.sl,
            tp: pos.tp,
            currentPrice: pos.currentPrice,
            volume: pos.volume,
            ticket: pos.ticket,
            openTime: pos.openTime,
            profit: pos.profit,
          },
          { language, mtMarketDataKey: mtKey }
        );

        if (!png) {
          skipped++;
          errors.push(`#${pos.ticket} (${pos.symbol}): không thể lấy dữ liệu biểu đồ nến`);
          continue;
        }

        const caption = formatPositionStatusChartMessage(config, pos);
        const res = await sendTelegramPhotoToAll(config.botToken, chatIds, png, caption);
        if (res.success) {
          sent++;
        } else if (res.errors && res.errors.length > 0) {
          errors.push(`#${pos.ticket}: ${res.errors.join("; ")}`);
        }
      } catch (e: any) {
        errors.push(`#${pos.ticket}: ${e?.message || "render error"}`);
      }
    }

    if (sent === 0 && errors.length > 0) {
      return NextResponse.json(
        {
          success: false,
          error: errors.join(" | "),
        },
        { status: 500 }
      );
    }

    const scope = demo
      ? config.language === "vi"
        ? "vị thế DEMO"
        : "DEMO positions"
      : config.language === "vi"
      ? "vị thế thật (MT5 MCP)"
      : "real positions (MT5 MCP)";

    return NextResponse.json({
      success: true,
      message:
        config.language === "vi"
          ? `Đã gửi ảnh chart ${sent}/${positions.length} ${scope} tới ${chatIds.length} kênh.`
          : `Position chart photos sent for ${sent}/${positions.length} ${scope} to ${chatIds.length} channel(s).`,
      sent,
      skipped,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { getTelegramChatIds, sendTelegramPhotoToAll, formatTradeOpenedMessage } from "@/lib/telegram/bot";
import { buildDemoPosition, renderPositionChartPng, fetchChartBars } from "@/lib/telegram/chart-renderer";
import { fetchGateTicker } from "@/lib/forex/gate";
import { loadRuntimeMcpConfig } from "@/lib/mt5/runtime-config";
import { fetchMtMarketDataQuote } from "@/lib/mt5/market-data";
import type { TelegramNotificationConfig, Mt5Position } from "@/lib/mt5/types";

/**
 * Demo button — renders ONE position chart image (black theme, ENTRY/TP/SL
 * drawn) using REAL klines from Gate/MetaTrader MCP around a synthetic demo
 * position, and pushes it to Telegram with the standard trade-opened caption.
 * Lets the user judge the image quality without touching their MT5 account.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const config: TelegramNotificationConfig = body.config || body;
    const targetChatIds: string[] | undefined = body.targetChatIds;
    const targetChatId: string | undefined = body.targetChatId;

    let chatIds = config ? getTelegramChatIds(config) : [];
    if (Array.isArray(targetChatIds) && targetChatIds.length > 0) {
      chatIds = targetChatIds.map((c) => String(c).trim()).filter((c) => c.length > 0);
    } else if (targetChatId && targetChatId.trim().length > 0 && targetChatId !== "all") {
      chatIds = [targetChatId.trim()];
    }

    if (!config || !config.botToken || chatIds.length === 0) {
      return NextResponse.json(
        { success: false, error: "Bot token and Chat ID are required" },
        { status: 400 }
      );
    }

    const symbol = String(body.symbol || "XAUUSD").toUpperCase();
    const runtime = loadRuntimeMcpConfig();
    const mtKey = runtime.mtMarketDataKey;

    // Real anchor price: Gate ticker → MetaTrader MCP quote → last kline close.
    let anchorPrice = 0;
    const ticker = await fetchGateTicker(symbol);
    if ("price" in ticker && ticker.price > 0) {
      anchorPrice = ticker.price;
    } else if (mtKey) {
      const quote = await fetchMtMarketDataQuote(mtKey, symbol).catch(() => null);
      if (quote && quote.last > 0) anchorPrice = quote.last;
    }
    if (anchorPrice <= 0) {
      const data = await fetchChartBars(symbol, mtKey);
      const last = data?.bars[data.bars.length - 1]?.close;
      if (last && last > 0) anchorPrice = last;
    }
    if (anchorPrice <= 0) {
      return NextResponse.json(
        { success: false, error: `Không lấy được giá cho ${symbol} — không vẽ được chart demo.` },
        { status: 502 }
      );
    }

    const demo = buildDemoPosition(symbol, anchorPrice, {
      type: (body.type === "SELL" ? "SELL" : "BUY") as "BUY" | "SELL",
      volume: body.volume ? Number(body.volume) : undefined,
      openPrice: body.openPrice ? Number(body.openPrice) : undefined,
      sl: body.sl ? Number(body.sl) : undefined,
      tp: body.tp ? Number(body.tp) : undefined,
      ticket: 1000001,
    });

    const png = await renderPositionChartPng(
      symbol,
      demo,
      {
        language: config.language === "vi" ? "vi" : "en",
        mtMarketDataKey: mtKey,
      }
    );
    if (!png) {
      return NextResponse.json(
        { success: false, error: `Không có dữ liệu nến cho ${symbol}.` },
        { status: 502 }
      );
    }

    const demoPos: Mt5Position = {
      ticket: demo.ticket ?? 0,
      symbol,
      type: demo.type,
      volume: demo.volume ?? 0,
      openPrice: demo.openPrice,
      currentPrice: demo.currentPrice ?? demo.openPrice,
      sl: demo.sl,
      tp: demo.tp,
      profit: demo.profit ?? 0,
      swap: 0,
      commission: 0,
      openTime: new Date().toISOString(),
      comment: "DEMO",
    };
    const caption = formatTradeOpenedMessage(config, demoPos);
    const result = await sendTelegramPhotoToAll(config.botToken, chatIds, png, caption);

    if (!result.success) {
      const errMsg = result.errors && result.errors.length > 0
        ? result.errors.join("; ")
        : "Failed to send demo chart photo";
      return NextResponse.json({ success: false, error: errMsg }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: `Đã gửi ảnh chart demo ${symbol} (BUY/SELL demo) tới ${chatIds.length} kênh Telegram!`,
      symbol,
      messageIdMap: Array.from(result.messageIdMap.entries()),
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { sendTelegramPhotoToAll, formatPositionStatusChartMessage } from "@/lib/telegram/bot";
import { renderPositionChartPng, buildDemoPosition, fetchChartBars } from "@/lib/telegram/chart-renderer";
import { MOCK_DEMO_POSITIONS } from "@/lib/mt5/mock-data";
import { loadRuntimeMcpConfig } from "@/lib/mt5/runtime-config";
import { resolveTelegramRouteParams, getLiveWorkerAccountOrPoll } from "@/lib/telegram/route-helpers";
import { verifyLanAccess, forbiddenResponse } from "@/lib/auth/api-guard";
import type { Mt5Position } from "@/lib/mt5/types";

export async function POST(req: NextRequest) {
  const auth = verifyLanAccess(req);
  if (!auth.authorized) {
    return forbiddenResponse("Thao tác Telegram yêu cầu localhost hoặc LAN PIN.");
  }

  try {
    const body = await req.json();
    const { config, chatIds, errorResponse } = resolveTelegramRouteParams(body);
    if (errorResponse) return errorResponse;

    const demo: boolean = body.demo === true;
    let positions: Mt5Position[];

    if (demo) {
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
      const { workerResult, errorResponse: workerError } = await getLiveWorkerAccountOrPoll(config);
      if (workerError || !workerResult?.account) {
        return workerError || NextResponse.json({ ok: false, error: "MT5 Unavailable" }, { status: 503 });
      }
      positions = workerResult.positions ?? [];
    }

    if (positions.length === 0) {
      return NextResponse.json({
        ok: true,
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
          ok: false,
          success: false,
          error: errors.join(" | "),
          code: "TELEGRAM_SEND_FAILED",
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
      ok: true,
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
      { ok: false, success: false, error: error?.message || "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}

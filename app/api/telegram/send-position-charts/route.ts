import { NextRequest, NextResponse } from "next/server";
import {
  sendTelegramPhotoToAll,
  formatPositionStatusChartMessage,
  formatGroupedPositionStatusChartMessage,
} from "@/lib/telegram/bot";
import { renderPositionChartPng, buildDemoPosition, fetchChartBars } from "@/lib/telegram/chart-renderer";
import { MOCK_DEMO_POSITIONS } from "@/lib/mt5/mock-data";
import { loadRuntimeMcpConfig } from "@/lib/mt5/runtime-config";
import { resolveTelegramRouteParams, getLiveWorkerAccountOrPoll } from "@/lib/telegram/route-helpers";
import { verifyLanAccess, forbiddenResponse } from "@/lib/auth/api-guard";
import type { Mt5Position, Mt5AccountSummary } from "@/lib/mt5/types";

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
    let account: Mt5AccountSummary | undefined;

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
            profit: anchored.profit ?? 0,
            swap: 0,
            commission: 0,
            openTime: p.openTime,
            comment: p.comment,
          });
        } else {
          positions.push(p);
        }
      }
      account = {
        login: 888888,
        broker: "Gate TradFi Demo",
        server: "Demo-Server",
        currency: "USD",
        balance: 10000,
        equity: 10000 + positions.reduce((acc, p) => acc + (p.profit || 0), 0),
        margin: 120,
        freeMargin: 9880,
        marginLevel: 8333.3,
        floatingProfit: positions.reduce((acc, p) => acc + (p.profit || 0), 0),
        leverage: 100,
        isLive: false,
        lastUpdated: new Date().toISOString(),
      };
    } else {
      const { workerResult, errorResponse: workerError } = await getLiveWorkerAccountOrPoll(config);
      if (workerError || !workerResult?.account) {
        return workerError || NextResponse.json({ ok: false, error: "MT5 Unavailable" }, { status: 503 });
      }
      positions = workerResult.positions ?? [];
      account = workerResult.account;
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

    // Group positions by Symbol so multi-orders on the same symbol share 1 consolidated chart & report
    const symbolMap = new Map<string, Mt5Position[]>();
    for (const pos of positions) {
      const sym = pos.symbol;
      if (!symbolMap.has(sym)) {
        symbolMap.set(sym, []);
      }
      symbolMap.get(sym)!.push(pos);
    }
    const symbolGroups = Array.from(symbolMap.entries());

    const runtime = loadRuntimeMcpConfig();
    const mtKey = runtime.mtMarketDataKey;
    const language = config.language === "vi" ? "vi" : "en";

    let sent = 0;
    let skipped = 0;
    const errors: string[] = [];

    // Parallelize chart generation for all symbol groups
    const renderedGroups = await Promise.all(
      symbolGroups.map(async ([symbol, symPositions], gIdx) => {
        const validPositions = symPositions.filter((p) => p.openPrice > 0);
        if (validPositions.length === 0) {
          return {
            symbol,
            symPositions,
            validPositions,
            chartPng: null as Buffer | null,
            caption: "",
            error: "Không có vị thế nào có giá mở lệnh hợp lệ — bỏ qua",
          };
        }

        try {
          let chartPng: Buffer | null = null;
          let caption = "";

          if (validPositions.length === 1) {
            const pos = validPositions[0]!;
            chartPng = await renderPositionChartPng(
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

            caption = formatPositionStatusChartMessage(config, pos, {
              index: gIdx + 1,
              total: symbolGroups.length,
              account,
              symbolPositions: symPositions,
              allPositions: positions,
            });
          } else {
            // Multi-order chart for same symbol
            const subLevels = validPositions.map((p) => ({
              type: p.type,
              openPrice: p.openPrice,
              sl: p.sl,
              tp: p.tp,
              currentPrice: p.currentPrice,
              volume: p.volume,
              ticket: p.ticket,
              openTime: p.openTime,
              profit: p.profit,
            }));

            const primary = validPositions[0]!;
            const totalVol = validPositions.reduce((acc, p) => acc + (p.volume || 0), 0);
            const totalProf = validPositions.reduce((acc, p) => acc + (p.profit || 0), 0);

            chartPng = await renderPositionChartPng(
              symbol,
              {
                type: primary.type,
                openPrice: primary.openPrice,
                sl: primary.sl,
                tp: primary.tp,
                currentPrice: primary.currentPrice,
                volume: totalVol,
                profit: totalProf,
                positions: subLevels,
              },
              { language, mtMarketDataKey: mtKey }
            );

            caption = formatGroupedPositionStatusChartMessage(config, symbol, validPositions, {
              groupIndex: gIdx + 1,
              groupTotal: symbolGroups.length,
              account,
              allPositions: positions,
            });
          }

          return {
            symbol,
            symPositions,
            validPositions,
            chartPng,
            caption,
            error: chartPng ? null : "không thể lấy dữ liệu biểu đồ nến",
          };
        } catch (e: any) {
          return {
            symbol,
            symPositions,
            validPositions,
            chartPng: null as Buffer | null,
            caption: "",
            error: e?.message || "render error",
          };
        }
      })
    );

    // Broadcast rendered charts sequentially with small rate-limit delay
    for (let i = 0; i < renderedGroups.length; i++) {
      const item = renderedGroups[i]!;
      if (!item.chartPng) {
        skipped += item.symPositions.length;
        if (item.error) {
          errors.push(`${item.symbol}: ${item.error}`);
        }
        continue;
      }

      if (i > 0) {
        await new Promise((r) => setTimeout(r, 600));
      }

      const res = await sendTelegramPhotoToAll(config.botToken, chatIds, item.chartPng, item.caption);
      if (res.success) {
        sent += item.symPositions.length;
      } else if (res.errors && res.errors.length > 0) {
        errors.push(`${item.symbol}: ${res.errors.join("; ")}`);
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
          ? `Đã gửi ảnh chart cho ${sent}/${positions.length} ${scope} (${symbolGroups.length} cặp tiền) tới ${chatIds.length} kênh.`
          : `Position chart photos sent for ${sent}/${positions.length} ${scope} (${symbolGroups.length} symbols) to ${chatIds.length} channel(s).`,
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

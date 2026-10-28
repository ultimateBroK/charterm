import { buildDeskSeries, buildDeskCalendar } from "@/lib/desk";
import { apiError } from "@/lib/api/response";
import { getDb } from "@/lib/db/sqlite";
import {
  generatePriceActionSignal,
  type ExecutionModel,
} from "@/lib/signals/price-action-engine";
import { TIMEFRAME_MS } from "@/lib/forex/candle-aggregator";
import type { OhlcBar } from "@/lib/forex/analyze";
import type { NewsEventLite } from "@/lib/signals/news-window";
import { dispatchSignalForSymbol } from "@/lib/signals/dispatcher";
import { DEFAULT_AUTO_SIGNAL_CONFIG } from "@/lib/signals/config";
import { DEFAULT_TELEGRAM_CONFIG } from "@/lib/mt5/types";
import { callMt5Tool } from "@/lib/mt5/market-stream";
import { resolveForexSymbol } from "@/lib/forex/instruments";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawSymbol = String(body.symbol || "XAUUSD").toUpperCase();
    const symbol = resolveForexSymbol(rawSymbol) || rawSymbol;
    const timeframe = String(body.timeframe || "m15").toLowerCase();
    const htfTimeframe = String(body.htfTimeframe || "h4").toLowerCase();
    const executionModel: ExecutionModel =
      body.executionModel === "confirmation" || body.executionModel === "retest" || body.executionModel === "limit_ce"
        ? body.executionModel
        : "limit_ce";

    const accountBalance = typeof body.accountBalance === "number" ? body.accountBalance : 10_000;
    const riskPercent = typeof body.riskPercent === "number" ? body.riskPercent : 0.5;
    const sendTelegram = Boolean(body.sendTelegram);
    const executeMt5 = Boolean(body.executeMt5);
    const targetChatIds = Array.isArray(body.targetChatIds) ? body.targetChatIds : [];

    const now = Date.now();
    const tfMs = TIMEFRAME_MS[timeframe] ?? 900_000;

    // 1. Fetch LTF & HTF series
    const ltfData = await buildDeskSeries({
      symbol,
      timeframe,
      bypassCache: true,
    });

    let htfBars: OhlcBar[] | undefined = undefined;
    try {
      const htfData = await buildDeskSeries({
        symbol,
        timeframe: htfTimeframe,
        bypassCache: true,
      });
      if (htfData?.candle?.data && Array.isArray(htfData.candle.data)) {
        htfBars = htfData.candle.data.map((c) => ({
          timestamp: c.timestamp ?? (c.time ? c.time * 1000 : Date.now()),
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        }));
      }
    } catch {
      // Graceful fallback
    }

    const ltfCandles = ltfData?.candle?.data ?? [];
    if (!ltfCandles || ltfCandles.length === 0) {
      return apiError(`No candlestick data available for ${symbol}`, "NOT_FOUND", 404);
    }

    const ltfBars: OhlcBar[] = ltfCandles.map((c) => ({
      timestamp: c.timestamp ?? (c.time ? c.time * 1000 : Date.now()),
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));

    // 2. Fetch Calendar
    let calendarEvents: NewsEventLite[] = [];
    try {
      const cal = await buildDeskCalendar({
        scope: "next_24h",
        minImpact: "high",
        bypassCache: true,
      });
      if (cal?.events) {
        calendarEvents = cal.events.map((e) => ({
          title: e.title,
          currency: e.currency,
          impact: e.impact,
          at: e.at,
        }));
      }
    } catch {
      // Fail-open
    }

    const lastCandle = ltfCandles[ltfCandles.length - 1];
    const lastTs = lastCandle?.timestamp ?? (lastCandle?.time ? lastCandle.time * 1000 : 0);
    const isLiveBarUnclosed = Boolean(lastTs && now < lastTs + tfMs);

    const signal = generatePriceActionSignal({
      symbol,
      ltfBars,
      htfBars,
      timeframe,
      htfTimeframe,
      accountBalance,
      riskPercent,
      executionModel,
      calendarEvents,
      now,
      isLiveBarUnclosed,
      livePrice: lastCandle?.close,
    });

    const confirmedBarTime = signal.confirmedBarTime ?? lastTs;
    const db = getDb();

    // 3. Idempotency Check: if already registered, return existing
    const existing = db
      .prepare(
        "SELECT * FROM trading_signals WHERE symbol = ? AND timeframe = ? AND confirmed_bar_time = ?",
      )
      .get(symbol, timeframe, confirmedBarTime) as any;

    if (existing) {
      return Response.json({
        success: true,
        idempotent: true,
        message: "Tín hiệu của cây nến này đã được ghi nhận trước đó (Idempotency locked).",
        signal: existing,
      });
    }

    // 4. Generate unique signal ID and persist to SQLite
    const id = `sig_${confirmedBarTime}_${Math.random().toString(36).slice(2, 8)}`;
    const createdAt = new Date().toISOString();
    const scoreGrade = signal.scorecard.grade;
    const scoreTotal = signal.scorecard.totalScore;
    const scorecardJson = JSON.stringify(signal.scorecard?.items ?? signal.scorecard ?? []);
    const notesVi = JSON.stringify(signal.notesVi);

    let dispatchedToTelegram = false;
    let dispatchedToMt5 = false;
    let mt5Ticket: number | null = null;
    let executionNote = "";

    // 5. Telegram Dispatch if requested
    if (sendTelegram) {
      try {
        const tfValid: "m15" | "m5" | "m30" | "h1" =
          timeframe === "m5" || timeframe === "m30" || timeframe === "h1" ? timeframe : "m15";
        const autoConfig = {
          ...DEFAULT_AUTO_SIGNAL_CONFIG,
          timeframe: tfValid,
          minConfluenceScore: 7,
          sendChart: true,
        };
        const teleRes = await dispatchSignalForSymbol(
          symbol,
          autoConfig,
          DEFAULT_TELEGRAM_CONFIG,
          targetChatIds,
          calendarEvents,
        );
        dispatchedToTelegram = teleRes.dispatched;
        if (!teleRes.dispatched && teleRes.reason) {
          executionNote += ` [Telegram: ${teleRes.reason}]`;
        }
      } catch (teleErr) {
        console.error("[Dispatch] Telegram error:", teleErr);
        executionNote += ` [Telegram error: ${teleErr instanceof Error ? teleErr.message : String(teleErr)}]`;
      }
    }

    // 6. MT5 Auto-Execution if requested
    if (executeMt5 && signal.stance !== "wait" && signal.executable) {
      try {
        // Prepare order params
        const orderType =
          executionModel === "limit_ce"
            ? signal.stance === "buy"
              ? "BUY_LIMIT"
              : "SELL_LIMIT"
            : signal.stance === "buy"
              ? "BUY"
              : "SELL";

        const orderArgs = {
          symbol,
          action: orderType,
          volume: signal.lotSize,
          price: signal.entryPrice,
          sl: signal.stopLoss,
          tp: signal.takeProfit1,
          comment: `QSig_${signal.setup.slice(0, 10)}`,
        };

        const mt5Res = await callMt5Tool<any>("order_send", orderArgs, { timeoutMs: 5000 });
        if (mt5Res?.ticket || mt5Res?.order_id || mt5Res?.retcode === 0) {
          dispatchedToMt5 = true;
          mt5Ticket = parseInt(String(mt5Res.ticket || mt5Res.order_id || 0), 10) || null;
        } else {
          executionNote += ` [MT5: ${mt5Res?.comment || mt5Res?.error || "Order rejected"}]`;
        }
      } catch (mt5Err) {
        console.error("[Dispatch] MT5 auto-execution error:", mt5Err);
        executionNote += ` [MT5 error: ${mt5Err instanceof Error ? mt5Err.message : String(mt5Err)}]`;
      }
    }

    const insertStmt = db.prepare(`
      INSERT INTO trading_signals (
        id, symbol, timeframe, htf_timeframe, stance, setup, setup_name_vi,
        execution_model, confirmed_bar_time, entry_price, entry_min, entry_max,
        stop_loss, take_profit_1, take_profit_2, rr_ratio, lot_size,
        risk_usd, risk_percent, score_total, score_grade, scorecard_json,
        status, current_price, dispatched_to_telegram, dispatched_to_mt5,
        mt5_ticket, notes_vi, created_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?
      )
    `);

    insertStmt.run(
      id,
      symbol,
      timeframe,
      htfTimeframe,
      signal.stance,
      signal.setup,
      signal.setupNameVi,
      signal.executionModel,
      confirmedBarTime,
      signal.entryPrice,
      signal.entryMin,
      signal.entryMax,
      signal.stopLoss,
      signal.takeProfit1,
      signal.takeProfit2,
      signal.rrRatio,
      signal.lotSize,
      signal.riskUsd,
      signal.riskPercent,
      scoreTotal,
      scoreGrade,
      scorecardJson,
      "PENDING",
      lastCandle?.close ?? signal.entryPrice,
      dispatchedToTelegram ? 1 : 0,
      dispatchedToMt5 ? 1 : 0,
      mt5Ticket,
      notesVi,
      createdAt,
    );

    const inserted = db.prepare("SELECT * FROM trading_signals WHERE id = ?").get(id);

    return Response.json({
      success: true,
      idempotent: false,
      message: `Đã phát và lưu vết thành công tín hiệu ${symbol} (${signal.stance.toUpperCase()}).${executionNote}`,
      signal: inserted,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Signals dispatch failed";
    return apiError(message, "INTERNAL", 500);
  }
}

import { buildDeskSeries, buildDeskCalendar } from "@/lib/desk";
import { parseDeskRequestOptions } from "@/lib/desk/route-helpers";
import { apiError } from "@/lib/api/response";
import {
  generatePriceActionSignal,
  type ExecutionModel,
  type PriceActionSignal,
} from "@/lib/signals/price-action-engine";
import { activeWindows, ICT_KILLZONES, FOREX_SESSIONS } from "@/lib/forex/sessions";
import { isNewsSuppressed, currenciesForPair, type NewsEventLite } from "@/lib/signals/news-window";
import { TIMEFRAME_MS } from "@/lib/forex/candle-aggregator";
import type { OhlcBar } from "@/lib/forex/analyze";
import { getDb } from "@/lib/db/sqlite";
import { evaluateModelGate } from "@/lib/signals/gate";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const symbolsRaw = url.searchParams.get("symbols") || url.searchParams.get("symbol") || "XAUUSD,EURUSD,GBPUSD,USDJPY,BTCUSD";
    const symbols = symbolsRaw
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    const timeframe = url.searchParams.get("timeframe") || url.searchParams.get("tf") || "m15";
    const htfTimeframe = url.searchParams.get("htfTimeframe") || url.searchParams.get("htf") || "h4";
    const accountBalanceRaw = url.searchParams.get("accountBalance") || url.searchParams.get("balance");
    const accountBalance = accountBalanceRaw ? Number(accountBalanceRaw) : 10_000;
    const riskPercentRaw = url.searchParams.get("riskPercent") || url.searchParams.get("risk");
    const riskPercent = riskPercentRaw ? Number(riskPercentRaw) : 0.5;

    const execRaw = url.searchParams.get("executionModel") || url.searchParams.get("model");
    const executionModel: ExecutionModel =
      execRaw === "confirmation" || execRaw === "retest" || execRaw === "limit_ce"
        ? execRaw
        : "limit_ce";

    const bypassCache = url.searchParams.get("bypassCache") === "true";
    const now = Date.now();
    const tfMs = TIMEFRAME_MS[timeframe.toLowerCase()] ?? 900_000;

    // 1. Fetch Calendar Events for News Blackout check
    let calendarEvents: NewsEventLite[] = [];
    try {
      const cal = await buildDeskCalendar({
        scope: "next_24h",
        minImpact: "high",
        bypassCache,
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
      // Fail-open per playbook
    }

    // 2. Identify active Killzones & Sessions
    const currentKz = activeWindows(now, ICT_KILLZONES);
    const currentSessions = activeWindows(now, FOREX_SESSIONS);
    const activeSessions: string[] = currentSessions.map((s) => s.label);
    const inKillzone = currentKz.length > 0;
    const killzoneName: string | undefined = currentKz[0]?.label;

    const db = getDb();
    const existingSignalsStmt = db.prepare(
      "SELECT confirmed_bar_time, status FROM trading_signals WHERE symbol = ? AND timeframe = ?",
    );

    // 3. Scan each symbol
    const scanned = await Promise.all(
      symbols.map(async (sym) => {
        try {
          const ltfData = await buildDeskSeries({
            symbol: sym,
            timeframe,
            bypassCache,
          });

          let htfBars: OhlcBar[] | undefined = undefined;
          try {
            const htfData = await buildDeskSeries({
              symbol: sym,
              timeframe: htfTimeframe,
              bypassCache,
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
            return null;
          }

          const ltfBars: OhlcBar[] = ltfCandles.map((c) => ({
            timestamp: c.timestamp ?? (c.time ? c.time * 1000 : Date.now()),
            open: c.open,
            high: c.high,
            low: c.low,
            close: c.close,
          }));

          const lastCandle = ltfCandles[ltfCandles.length - 1];
          const lastTs = lastCandle?.timestamp ?? (lastCandle?.time ? lastCandle.time * 1000 : 0);
          const isLiveBarUnclosed = Boolean(lastTs && now < lastTs + tfMs);
          const nextBarCloseInSec = isLiveBarUnclosed
            ? Math.max(0, Math.floor((lastTs + tfMs - now) / 1000))
            : 0;

          const signal = generatePriceActionSignal({
            symbol: sym,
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

          // Check if news blackout is active for this pair
          const currencies = currenciesForPair(sym);
          const newsCheck = isNewsSuppressed(calendarEvents, currencies, now, 30);

          // Check if confirmed bar is already recorded in DB
          let alreadyRecorded = false;
          let recordedStatus: string | null = null;
          if (signal.confirmedBarTime) {
            const recordedRows = existingSignalsStmt.all(sym, timeframe) as Array<{
              confirmed_bar_time: number;
              status: string;
            }>;
            const match = recordedRows.find(
              (r) => r.confirmed_bar_time === signal.confirmedBarTime,
            );
            if (match) {
              alreadyRecorded = true;
              recordedStatus = match.status;
            }
          }

          // Model gate (shadow by default): scores the signal, never blocks unless
          // SIGNAL_GATE_SHADOW=0 is set in the environment.
          let modelGate: ReturnType<typeof evaluateModelGate> = null;
          try {
            modelGate = evaluateModelGate({ signal, bars: ltfBars });
          } catch (gateErr) {
            console.warn(`[Signals Desk Live] model gate failed for ${sym}:`, gateErr);
          }

          return {
            symbol: sym,
            signal,
            modelGate,
            sessionInfo: {
              activeSessions,
              inKillzone,
              killzoneName,
            },
            newsShield: {
              blocked: newsCheck.suppressed,
              reason: newsCheck.event ? `${newsCheck.event.title} (${newsCheck.event.currency})` : undefined,
              nearestEvent: newsCheck.event,
            },
            nextBarCloseInSec,
            alreadyRecorded,
            recordedStatus,
          };
        } catch (symErr) {
          console.error(`[Signals Desk Live] Error scanning ${sym}:`, symErr);
          return null;
        }
      }),
    );

    const validSignals = scanned.filter((s): s is NonNullable<typeof s> => s !== null);

    return Response.json(
      {
        success: true,
        data: {
          signals: validSignals,
          activeKillzone: killzoneName ?? null,
          serverTime: now,
          criteriaCount: 9,
        },
      },
      {
        headers: {
          "Cache-Control": bypassCache
            ? "no-store, no-cache, must-revalidate"
            : "private, max-age=5",
        },
      },
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Signals Live scanner failed";
    return apiError(message, "INTERNAL", 500);
  }
}

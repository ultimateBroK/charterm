import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import { analysisBarsOf } from "@/lib/forex/series-bars";
import {
  computeClassicPack,
  computeEmaPack,
  computePivotPoints,
  computeSupportResistance,
  defaultSwingLength,
} from "@/lib/forex/indicators";
import { analyzePriceAction } from "@/lib/forex/price-action";
import { analyzeMtfStructure, analyzeSmc, smcModelBrief } from "@/lib/forex/smc";
import { resolveForexSymbol, FOREX_PAIRS } from "@/lib/forex/instruments";
import { analyzeSessions } from "@/lib/forex/sessions";
import { activeSilverBullets } from "@/lib/forex/sessions/silver-bullet";
import { fetchEconomicCalendar } from "@/lib/forex/calendar";
import {
  currenciesForPair,
  isNewsSuppressed,
  type NewsEventLite,
} from "@/lib/signals/news-window";
import { scoreMarketConfluence, resolveSignalTier, type InterpretInput } from "@/lib/desk/interpret";
import type { DeskSmcResponse } from "@/lib/desk/smc";
import { evaluateShortTermTrend } from "@/lib/signals/short-term";
import type { AutoSignalConfig } from "@/lib/signals/config";
import type { TelegramNotificationConfig } from "@/lib/mt5/types";
import { sendTelegramMessage, sendTelegramPhoto } from "@/lib/telegram/bot";
import { renderPositionChartPng } from "@/lib/telegram/chart-renderer";
import { evaluateJevSignal, type JevDecisionResult } from "@/lib/signals/jev-bridge";

export type SignalDispatchResult = {
  symbol: string;
  timeframe: string;
  score: number;
  stance: "buy" | "sell" | "wait";
  tierLabel: string;
  dispatched: boolean;
  reason?: string;
  messageIdMap?: Record<string, number>;
  error?: string;
  jev?: JevDecisionResult;
};

// Global in-memory cache to prevent duplicate alerts for the exact same symbol & stance within 15 minutes (survives HMR reloads)
declare global {
  var __signal_dispatch_cache: Map<string, { stance: string; score: number; dispatchedAt: number }> | undefined;
}
if (!globalThis.__signal_dispatch_cache) {
  globalThis.__signal_dispatch_cache = new Map<string, { stance: string; score: number; dispatchedAt: number }>();
}
const DISPATCH_CACHE = globalThis.__signal_dispatch_cache;
const DUP_DISPATCH_TTL_MS = 15 * 60 * 1000;

/** Calendar events for the news blackout check (fetchEconomicCalendar has its
 * own RAM+TTL cache; this just avoids re-awaiting it per symbol). */
let calendarEventsCache: NewsEventLite[] | null = null;

async function loadCalendarEvents(): Promise<NewsEventLite[]> {
  if (calendarEventsCache) return calendarEventsCache;
  try {
    const res = await fetchEconomicCalendar({ preferredSource: "forexfactory" });
    if (!("error" in res)) {
      calendarEventsCache = res.events.map((e) => ({
        title: e.title,
        currency: e.currency,
        impact: e.impact,
        at: e.at,
      }));
    }
  } catch {
    /* fail-open: no calendar → no suppression */
  }
  calendarEventsCache ??= [];
  return calendarEventsCache;
}

export function computeSmcTradePlan(
  isBuy: boolean,
  lastPrice: number,
  atrVal: number,
  smcRaw: any,
  sr: any,
  decimals: number,
) {
  const atr = atrVal > 0 ? atrVal : lastPrice * 0.003;

  const activeObs = (smcRaw?.orderBlocks || []).filter(
    (o: any) => (o.status === "active" || o.status === "breaker") && o.direction === (isBuy ? "bull" : "bear")
  );
  const activeFvgs = (smcRaw?.fvg || []).filter(
    (f: any) => !f.mitigated && f.direction === (isBuy ? "bull" : "bear")
  );

  let entryMin = lastPrice;
  let entryMax = lastPrice;
  let slPrice = lastPrice;
  let smcNoteVi = "";
  let smcNoteEn = "";

  if (isBuy) {
    if (activeObs.length > 0) {
      const bestOb = activeObs[0];
      entryMin = Math.min(bestOb.bottom, lastPrice);
      entryMax = Math.max(bestOb.top, lastPrice);
      slPrice = Math.min(bestOb.bottom - atr * 0.15, lastPrice - atr * 0.8);
      smcNoteVi = `Vùng Bullish OB [${entryMin.toFixed(decimals)} - ${entryMax.toFixed(decimals)}]`;
      smcNoteEn = `Bullish OB Zone [${entryMin.toFixed(decimals)} - ${entryMax.toFixed(decimals)}]`;
    } else if (activeFvgs.length > 0) {
      const bestFvg = activeFvgs[0];
      entryMin = Math.min(bestFvg.bottom, lastPrice);
      entryMax = Math.max(bestFvg.top, lastPrice);
      slPrice = Math.min(bestFvg.bottom - atr * 0.15, lastPrice - atr * 0.8);
      smcNoteVi = `Vùng Bullish FVG [${entryMin.toFixed(decimals)} - ${entryMax.toFixed(decimals)}]`;
      smcNoteEn = `Bullish FVG Zone [${entryMin.toFixed(decimals)} - ${entryMax.toFixed(decimals)}]`;
    } else {
      entryMin = lastPrice - atr * 0.2;
      entryMax = lastPrice;
      slPrice = lastPrice - atr * 0.8;
      smcNoteVi = "Vùng Equilibrium & Cấu trúc nến hỗ trợ SMC";
      smcNoteEn = "Equilibrium Zone & SMC Support Structure";
    }

    const maxAllowedSlDist = atr * 1.0;
    if (lastPrice - slPrice > maxAllowedSlDist) {
      slPrice = lastPrice - maxAllowedSlDist;
    }

    const slDist = Math.max(lastPrice - slPrice, atr * 0.4);

    let tp1Dist = Math.max(slDist * 1.6, atr * 1.5);
    let tp2Dist = Math.max(slDist * 2.8, atr * 3.0);

    if (smcRaw?.nearestLevels?.resistance && smcRaw.nearestLevels.resistance > lastPrice) {
      const distToRes = smcRaw.nearestLevels.resistance - lastPrice;
      if (distToRes >= slDist * 1.5) {
        tp1Dist = distToRes;
      }
    }

    const tp1Price = lastPrice + tp1Dist;
    const tp2Price = lastPrice + tp2Dist;
    const rrRatio1 = (tp1Dist / slDist).toFixed(1);
    const rrRatio2 = (tp2Dist / slDist).toFixed(1);

    return {
      entryMin,
      entryMax,
      slPrice,
      tp1Price,
      tp2Price,
      rrRatio1,
      rrRatio2,
      smcNoteVi,
      smcNoteEn,
    };
  } else {
    if (activeObs.length > 0) {
      const bestOb = activeObs[0];
      entryMin = Math.min(bestOb.bottom, lastPrice);
      entryMax = Math.max(bestOb.top, lastPrice);
      slPrice = Math.max(bestOb.top + atr * 0.15, lastPrice + atr * 0.8);
      smcNoteVi = `Vùng Bearish OB [${entryMin.toFixed(decimals)} - ${entryMax.toFixed(decimals)}]`;
      smcNoteEn = `Bearish OB Zone [${entryMin.toFixed(decimals)} - ${entryMax.toFixed(decimals)}]`;
    } else if (activeFvgs.length > 0) {
      const bestFvg = activeFvgs[0];
      entryMin = Math.min(bestFvg.bottom, lastPrice);
      entryMax = Math.max(bestFvg.top, lastPrice);
      slPrice = Math.max(bestFvg.top + atr * 0.15, lastPrice + atr * 0.8);
      smcNoteVi = `Vùng Bearish FVG [${entryMin.toFixed(decimals)} - ${entryMax.toFixed(decimals)}]`;
      smcNoteEn = `Bearish FVG Zone [${entryMin.toFixed(decimals)} - ${entryMax.toFixed(decimals)}]`;
    } else {
      entryMin = lastPrice;
      entryMax = lastPrice + atr * 0.2;
      slPrice = lastPrice + atr * 0.8;
      smcNoteVi = "Vùng Equilibrium & Cấu trúc nến kháng cự SMC";
      smcNoteEn = "Equilibrium Zone & SMC Resistance Structure";
    }

    const maxAllowedSlDist = atr * 1.0;
    if (slPrice - lastPrice > maxAllowedSlDist) {
      slPrice = lastPrice + maxAllowedSlDist;
    }

    const slDist = Math.max(slPrice - lastPrice, atr * 0.4);

    let tp1Dist = Math.max(slDist * 1.6, atr * 1.5);
    let tp2Dist = Math.max(slDist * 2.8, atr * 3.0);

    if (smcRaw?.nearestLevels?.support && smcRaw.nearestLevels.support < lastPrice) {
      const distToSup = lastPrice - smcRaw.nearestLevels.support;
      if (distToSup >= slDist * 1.5) {
        tp1Dist = distToSup;
      }
    }

    const tp1Price = lastPrice - tp1Dist;
    const tp2Price = lastPrice - tp2Dist;
    const rrRatio1 = (tp1Dist / slDist).toFixed(1);
    const rrRatio2 = (tp2Dist / slDist).toFixed(1);

    return {
      entryMin,
      entryMax,
      slPrice,
      tp1Price,
      tp2Price,
      rrRatio1,
      rrRatio2,
      smcNoteVi,
      smcNoteEn,
    };
  }
}

export async function dispatchSignalForSymbol(
  symbol: string,
  autoConfig: AutoSignalConfig,
  telegramConfig: TelegramNotificationConfig,
  targetChatIds: string[],
  newsEvents?: NewsEventLite[],
): Promise<SignalDispatchResult> {
  const cleanSym = resolveForexSymbol(symbol) || symbol.toUpperCase();
  const tf = autoConfig.timeframe || "m15";
  const minScore = autoConfig.minConfluenceScore || 70;
  const isVi = telegramConfig.language !== "en";

  if (!telegramConfig.botToken) {
    return {
      symbol: cleanSym,
      timeframe: tf,
      score: 0,
      stance: "wait",
      tierLabel: "MISSING_TOKEN",
      dispatched: false,
      error: isVi ? "Telegram Bot Token chưa được cấu hình." : "Telegram Bot Token is not configured.",
    };
  }

  const validChatIds = targetChatIds.map((c) => c.trim()).filter((c) => c.length > 0);
  if (validChatIds.length === 0) {
    return {
      symbol: cleanSym,
      timeframe: tf,
      score: 0,
      stance: "wait",
      tierLabel: "NO_CHAT_ID",
      dispatched: false,
      error: isVi ? "Không có Chat ID Telegram nào được chọn." : "No Telegram Chat IDs selected.",
    };
  }

  // News blackout: a signal fired ±N minutes around a high-impact release has
  // no edge — skip the pair until the window passes.
  const events =
    newsEvents ?? (await loadCalendarEvents().catch(() => []));
  const suppress = isNewsSuppressed(
    events,
    currenciesForPair(cleanSym),
    Date.now(),
    autoConfig.newsWindowMinutes ?? 45,
  );
  if (suppress.suppressed && suppress.event) {
    const ev = suppress.event;
    return {
      symbol: cleanSym,
      timeframe: tf,
      score: 0,
      stance: "wait",
      tierLabel: "NEWS_BLACKOUT",
      dispatched: false,
      reason: isVi
        ? `Trong cửa sổ đen tin tức: ${ev.title} (${ev.currency}, còn ${suppress.minutesTo} phút). Bỏ qua để tránh bị quét khi tin ra.`
        : `Inside news blackout: ${ev.title} (${ev.currency}, ${suppress.minutesTo} min). Skipped to avoid release volatility.`,
    };
  }

  try {
    const series = await fetchForexSeries({
      symbol: cleanSym as any,
      timeframe: tf as ForexTimeframe,
      lookbackDays: 7,
    });

    if ("error" in series) {
      return {
        symbol: cleanSym,
        timeframe: tf,
        score: 0,
        stance: "wait",
        tierLabel: "FETCH_ERROR",
        dispatched: false,
        error: isVi ? `Không thể lấy dữ liệu nến cho ${cleanSym}: ${series.error}` : `Failed to fetch kline data for ${cleanSym}: ${series.error}`,
      };
    }

    const bars = analysisBarsOf(series);
    if (!bars || bars.length < 15) {
      return {
        symbol: cleanSym,
        timeframe: tf,
        score: 0,
        stance: "wait",
        tierLabel: "INSUFFICIENT_BARS",
        dispatched: false,
        error: isVi ? `Không đủ dữ liệu nến cho ${cleanSym}` : `Insufficient kline data for ${cleanSym}`,
      };
    }

    const resolved = resolveForexSymbol(cleanSym);
    const decimals = resolved ? FOREX_PAIRS[resolved].decimals : 5;
    const lastBar = bars[bars.length - 1]!;
    const lastPrice = lastBar.close;

    // Compute technical packs
    const ema = computeEmaPack(bars, { decimals });
    const classic = computeClassicPack(bars, { decimals });
    const pivot = computePivotPoints(bars, { method: "fibonacci", anchor: "auto", chartTimeframe: tf, decimals });
    const sr = computeSupportResistance(bars, { decimals });
    const pa = analyzePriceAction(bars, decimals);
    const smcRaw = analyzeSmc(bars, { decimals });
    const stTrend = evaluateShortTermTrend(bars, tf, decimals);

    // MTF layer — same wiring as the desk/forex-smc path (desk/smc.ts).
    // Auto-signals used to score WITHOUT the strongest layer (weight 2.0),
    // so the auto path could contradict the desk path on identical data.
    const htf =
      tf === "m5" || tf === "m15" || tf === "m30"
        ? "h1"
        : tf === "h1" || tf === "h2"
          ? "h4"
          : "d1";
    let mtf: DeskSmcResponse["mtf"] | undefined;
    if (htf !== tf) {
      const htfLb = htf === "d1" ? 60 : htf === "h4" ? 30 : 21;
      const htfSeries = await fetchForexSeries({
        symbol: cleanSym as any,
        timeframe: htf as ForexTimeframe,
        lookbackDays: htfLb,
      });
      if (!("error" in htfSeries)) {
        const m = analyzeMtfStructure({
          htfBars: analysisBarsOf(htfSeries),
          ltfBars: bars,
          htfTimeframe: htf,
          ltfTimeframe: tf,
          htfSwingLength: defaultSwingLength(htf as ForexTimeframe),
          ltfSwingLength: defaultSwingLength(tf as ForexTimeframe),
          decimals,
        });
        mtf = {
          htfTimeframe: htf,
          htfBias: m.htf.bias,
          ltfBias: m.ltf.bias,
          confluence: m.confluence,
          narrative: m.narrative,
          htfLastStructure: m.htf.lastStructure
            ? {
                type: m.htf.lastStructure.type,
                direction: m.htf.lastStructure.direction,
                level: m.htf.lastStructure.level,
              }
            : undefined,
          ltfLastStructure: m.ltf.lastStructure
            ? {
                type: m.ltf.lastStructure.type,
                direction: m.ltf.lastStructure.direction,
                level: m.ltf.lastStructure.level,
              }
            : undefined,
          htfZone: m.htf.premiumDiscount?.zone,
          htfPosition: m.htf.premiumDiscount?.position,
        };
      }
    }

    // Session context (killzones + Silver Bullet) — was never passed to the
    // score, so an entry at 2am scored identically to a London-open entry.
    let sessions: InterpretInput["sessions"] = null;
    try {
      const sess = analyzeSessions(bars, { decimals, lastDayOnly: true });
      sessions = {
        activeKillzones: sess.activeKillzones,
        silverBulletActive: activeSilverBullets().length > 0,
      };
    } catch {
      sessions = null;
    }

    let brief = smcModelBrief(smcRaw, cleanSym, tf, { last: lastPrice });
    if (mtf?.narrative) brief = `${brief} || MTF: ${mtf.narrative}`;

    const interpretInput: InterpretInput = {
      symbol: cleanSym,
      timeframe: tf,
      last: lastPrice,
      decimals,
      changePct: series.analysis.changePct,
      trend: series.analysis.trend,
      locale: telegramConfig.language || "vi",
      bars,
      priceAction: pa,
      indicators: {
        ema: { ...ema, overlay: [] },
        classic: { ...classic, overlay: [] },
        pivot,
        sr,
      },
      smc: {
        ...smcRaw,
        mtf,
        modelBrief: brief,
      },
      sessions,
    };

    const confluence = scoreMarketConfluence(interpretInput);
    const tierInfo = resolveSignalTier(confluence.score);
    const score = confluence.score;

    // Deduplication check
    const cacheKey = `${cleanSym}:${tf}`;
    const cached = DISPATCH_CACHE.get(cacheKey);
    if (cached && cached.stance === tierInfo.signal && Date.now() - cached.dispatchedAt < DUP_DISPATCH_TTL_MS) {
      return {
        symbol: cleanSym,
        timeframe: tf,
        score,
        stance: tierInfo.signal,
        tierLabel: isVi ? tierInfo.labelVi : tierInfo.labelEn,
        dispatched: false,
        reason: isVi
          ? `Tín hiệu ${tierInfo.signal.toUpperCase()} cho ${cleanSym} vừa được gửi gần đây (trong vòng 15p). Tránh gửi trùng lặp.`
          : `Signal ${tierInfo.signal.toUpperCase()} for ${cleanSym} was dispatched recently (within 15m). Skipped duplicate.`,
      };
    }

    // Check min score threshold
    const isBuySignal = tierInfo.signal === "buy" && score >= minScore;
    const isSellSignal = tierInfo.signal === "sell" && (100 - score) >= minScore || (tierInfo.signal === "sell" && score <= 35);
    
    if (!isBuySignal && !isSellSignal) {
      return {
        symbol: cleanSym,
        timeframe: tf,
        score,
        stance: tierInfo.signal,
        tierLabel: isVi ? tierInfo.labelVi : tierInfo.labelEn,
        dispatched: false,
        reason: isVi
          ? `Điểm đồng thuận (${score}/100) chưa đạt ngưỡng tối thiểu (${minScore}%).`
          : `Confluence score (${score}/100) does not meet minimum threshold (${minScore}%).`,
      };
    }

    // Jev AI (TypeSafe AI) Calibrated Meta-Filter Layer
    let jevResult: JevDecisionResult = {
      available: false,
      decision: null,
      winProbability: null,
      regime: null,
      regimeConfidence: null,
      qualityScore: null,
    };

    try {
      jevResult = await evaluateJevSignal({
        symbol: cleanSym,
        timeframe: tf,
        stance: tierInfo.signal,
        lastPrice,
        confluenceScore: score,
        tier: tierInfo.tier,
        indicators: {
          rsi: classic.rsi.value ?? null,
          emaTrend: ema.alignment ?? null,
          macdHist: classic.macd.histogram ?? null,
        },
        smc: {
          bias: stTrend.smc.bias ?? mtf?.ltfBias ?? null,
          zone: smcRaw.premiumDiscount?.zone ?? null,
          lastStructure: smcRaw.structure?.[smcRaw.structure.length - 1]?.type ?? null,
        },
        sessions: {
          killzones: sessions?.activeKillzones,
          silverBullet: sessions?.silverBulletActive,
        },
      });
    } catch {
      /* Fallback gracefully to classic confluence */
    }

    // Gatekeeper: If Jev evaluated and rejected the setup (e.g. low probability or pure chop):
    if (jevResult.available && jevResult.decision === false) {
      const probPct = Math.round((jevResult.winProbability ?? 0) * 100);
      return {
        symbol: cleanSym,
        timeframe: tf,
        score,
        stance: tierInfo.signal,
        tierLabel: isVi ? tierInfo.labelVi : tierInfo.labelEn,
        dispatched: false,
        reason: isVi
          ? `Jev AI Meta-Filter từ chối: Xác suất win ${probPct}% (<65%) hoặc Regime ${jevResult.regime}.`
          : `Jev AI Meta-Filter rejected: Win prob ${probPct}% (<65%) or Regime ${jevResult.regime}.`,
        jev: jevResult,
      };
    }

    // Formulate SMC Anchored Entry, TP, SL levels with high Risk:Reward Ratio
    const isBuy = tierInfo.signal === "buy";
    const atrVal = classic.atr.value || (lastPrice * 0.005);
    const plan = computeSmcTradePlan(isBuy, lastPrice, atrVal, smcRaw, sr, decimals);

    const entryMin = plan.entryMin;
    const entryMax = plan.entryMax;
    const slPrice = plan.slPrice;
    const tp1Price = plan.tp1Price;
    const tp2Price = plan.tp2Price;

    const fmtP = (num: number) => num.toFixed(decimals);

    // Format rich HTML Telegram Message with strict language selection
    const headerEmoji = isBuy ? "🟢 🚀" : "🔴 🔻";
    const stanceTitle = isBuy
      ? (score >= 80 ? (isVi ? "STRONG BUY (MUA MẠNH)" : "STRONG BUY") : (isVi ? "BUY (MUA)" : "BUY"))
      : (score <= 20 ? (isVi ? "STRONG SELL (BÁN MẠNH)" : "STRONG SELL") : (isVi ? "SELL (BÁN)" : "SELL"));

    const titleHeader = isVi ? "[TÍN HIỆU TỰ ĐỘNG MT5]" : "[MT5 AUTO SIGNAL]";
    const stanceLabel = isVi ? "TRẠNG THÁI" : "STANCE";
    const confluenceLabel = isVi ? "Điểm Đồng Thuận" : "Confluence Score";
    const smcNote = isVi ? plan.smcNoteVi : plan.smcNoteEn;
    const summaryText = isVi ? stTrend.summaryVi : stTrend.summaryEn;

    let htmlMsg = `${headerEmoji} <b>${titleHeader}</b> — <b>${cleanSym}</b> (${tf.toUpperCase()})\n`;
    htmlMsg += `----------------------------------------\n`;
    htmlMsg += `<b>${stanceLabel}: ${isBuy ? "🟢" : "🔴"} ${stanceTitle}</b>\n`;
    htmlMsg += `<b>${confluenceLabel}: ${score} / 100</b> (${isVi ? "Độ tin cậy" : "Confidence"}: <b>${tierInfo.confidence.toUpperCase()}</b>)\n\n`;

    if (jevResult.available && jevResult.winProbability !== null) {
      const probPct = Math.round((jevResult.winProbability ?? 0.5) * 100);
      const reg = jevResult.regime ?? "N/A";
      const qScore = jevResult.qualityScore ?? "N/A";
      htmlMsg += `🤖 <b>[Jev Calibrated]:</b> ${isVi ? "Xác suất win" : "Win Prob"}: <b>${probPct}%</b> | Regime: <b>${reg}</b> | ${isVi ? "Chất lượng" : "Quality"}: <b>${qScore}/100</b>\n\n`;
    }

    htmlMsg += `📍 <b>${isVi ? "Vùng Vào Lệnh (Entry Zone)" : "Entry Zone"}:</b> <code>${fmtP(entryMin)} - ${fmtP(entryMax)}</code>\n`;
    htmlMsg += `🎯 <b>${isVi ? "Chốt Lời (TP1)" : "Take Profit 1"}:</b> <code>${fmtP(tp1Price)}</code> | <b>(TP2):</b> <code>${fmtP(tp2Price)}</code>\n`;
    htmlMsg += `🛑 <b>${isVi ? "Cắt Lỗ (SL Tight)" : "Stop Loss"}:</b> <code>${fmtP(slPrice)}</code>\n`;
    htmlMsg += `📊 <b>${isVi ? "Tỷ Lệ R:R (Risk : Reward)" : "Risk:Reward Ratio"}:</b> <code>1 : ${plan.rrRatio1} (TP1)</code> | <code>1 : ${plan.rrRatio2} (TP2)</code>\n\n`;

    htmlMsg += `⚡ <b>${isVi ? "Tín Hiệu Cấu Trúc SMC & Kỹ Thuật" : "SMC Structure & Confluences"}:</b>\n`;
    if (smcNote) {
      htmlMsg += `• <b>${isVi ? "Vùng Cấu Trúc SMC" : "SMC Structure Zone"}:</b> ${smcNote}\n`;
    }

    htmlMsg += `• <b>${isVi ? "Biến Động ATR (SL Buffer)" : "ATR Volatility Buffer"}:</b> <code>${fmtP(atrVal)}</code>\n`;
    if (pa && pa.patterns.length > 0) {
      const paText = pa.patterns.map((p) => (isVi ? p.nameVi || p.name : p.name)).join(", ");
      htmlMsg += `• <b>Price Action:</b> ${paText}\n`;
    }
    htmlMsg += `• <b>${isVi ? "Cấu trúc & Dòng tiền" : "SMC Order Flow"}:</b> ${summaryText}\n\n`;

    htmlMsg += `⚠️ <i>${isVi ? "Tín hiệu phục vụ tham khảo giao dịch. Hãy tuân thủ quản lý vốn 1-2% tài khoản." : "Educational signal only. Maintain 1-2% risk management."}</i>`;

    const dispatchedMessageIds: Record<string, number> = {};
    let atLeastOneSent = false;

    // Render chart PNG if enabled
    let chartPng: Buffer | null = null;
    if (autoConfig.sendChart !== false) {
      try {
        chartPng = await renderPositionChartPng(cleanSym, {
          type: isBuy ? "BUY" : "SELL",
          openPrice: lastPrice,
          tp: tp1Price,
          sl: slPrice,
          currentPrice: lastPrice,
        }, {
          language: isVi ? "vi" : "en",
          sourceNote: isVi ? "Hệ thống Bắn Tín Hiệu Tự Động MT5" : "MT5 Auto Signal Dispatcher",
        });
      } catch (err) {
        console.warn(`[dispatcher] Chart render failed for ${cleanSym}:`, err);
      }
    }

    for (const chatId of validChatIds) {
      if (chartPng) {
        const photoRes = await sendTelegramPhoto(
          telegramConfig.botToken,
          chatId,
          chartPng,
          htmlMsg,
        );
        if (photoRes.success) {
          atLeastOneSent = true;
          if (photoRes.messageId) dispatchedMessageIds[chatId] = photoRes.messageId;
        }
      } else {
        const msgRes = await sendTelegramMessage(telegramConfig.botToken, chatId, htmlMsg);
        if (msgRes.success) {
          atLeastOneSent = true;
          if (msgRes.messageId) dispatchedMessageIds[chatId] = msgRes.messageId;
        }
      }
    }

    if (atLeastOneSent) {
      DISPATCH_CACHE.set(cacheKey, {
        stance: tierInfo.signal,
        score,
        dispatchedAt: Date.now(),
      });
    }

    return {
      symbol: cleanSym,
      timeframe: tf,
      score,
      stance: tierInfo.signal,
      tierLabel: isVi ? tierInfo.labelVi : tierInfo.labelEn,
      dispatched: atLeastOneSent,
      messageIdMap: dispatchedMessageIds,
      jev: jevResult.available ? jevResult : undefined,
    };
  } catch (err: any) {
    return {
      symbol: cleanSym,
      timeframe: tf,
      score: 0,
      stance: "wait",
      tierLabel: "ERROR",
      dispatched: false,
      error: err?.message || "Lỗi xử lý phát tín hiệu",
    };
  }
}

export async function scanAndDispatchAutoSignals(
  autoConfig: AutoSignalConfig,
  telegramConfig: TelegramNotificationConfig,
  targetChatIds: string[],
): Promise<SignalDispatchResult[]> {
  const results: SignalDispatchResult[] = [];
  const pairs = autoConfig.selectedPairs && autoConfig.selectedPairs.length > 0
    ? autoConfig.selectedPairs
    : ["XAUUSD", "EURUSD", "GBPUSD", "USDJPY", "BTCUSD"];

  // Fetch the calendar ONCE per scan — the blackout check is per-symbol
  // (currency-matched) but the calendar itself is symbol-independent.
  const newsEvents = await loadCalendarEvents().catch(() => []);

  for (const pair of pairs) {
    const res = await dispatchSignalForSymbol(pair, autoConfig, telegramConfig, targetChatIds, newsEvents);
    results.push(res);
  }

  return results;
}

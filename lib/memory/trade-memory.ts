/**
 * Tầng 1: Trade Memory & Auto-Evaluator (Ký Ức Thực Chiến & Tự Động Rút Bài Học)
 *
 * Lưu trữ mọi setup giao dịch, tự động đối soát nến thực tế (Ground Truth) để xác định
 * kết quả Thắng/Thua, phân tích nguyên nhân và đúc kết bài học hành động nạp vào AI Prompt.
 */

import { getDb } from "@/lib/db/sqlite";
import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import { analysisBarsOf } from "@/lib/forex/series-bars";
import { resolveForexSymbol } from "@/lib/forex/instruments";

export type TradeMemoryStatus = "PENDING" | "TP_HIT" | "SL_HIT" | "CANCELLED" | "EXPIRED";

export type TradeMemoryRecord = {
  id: string;
  symbol: string;
  timeframe: string;
  direction: "BUY" | "SELL";
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  status: TradeMemoryStatus;
  pnlPips?: number | null;
  pnlRr?: number | null;
  session?: string | null;
  pattern?: string | null;
  setupReason?: string | null;
  outcomeReason?: string | null;
  lesson?: string | null;
  createdAt: string;
  evaluatedAt?: string | null;
};

/**
 * Khởi tạo dữ liệu mẫu thực chiến ban đầu nếu bảng đang rỗng (Seed initial memory)
 */
export function seedInitialTradeMemoriesIfNeeded() {
  // Opt-in demo seed — only when TRADE_MEMORY_SEED=1 so demo data never pollutes
  // real trade stats/briefs by default.
  if (process.env.TRADE_MEMORY_SEED !== "1") return;
  try {
    const db = getDb();
    const countRow = db.prepare("SELECT COUNT(*) as cnt FROM trade_memories").get() as { cnt: number } | undefined;
    if (countRow && countRow.cnt > 0) return;

    const initialSeeds: Array<Omit<TradeMemoryRecord, "id">> = [
      {
        symbol: "XAUUSD",
        timeframe: "m15",
        direction: "BUY",
        entryPrice: 2335.5,
        stopLoss: 2331.0,
        takeProfit: 2346.5,
        status: "TP_HIT",
        pnlPips: 110,
        pnlRr: 2.44,
        session: "NY_AM",
        pattern: "NY_AM_JUDAS_SWEEP",
        setupReason: "Quét đáy phiên Á lúc 19:30 tin CPI + Nến M15 rút râu tạo FVG tăng.",
        outcomeReason: "Khớp lệnh chuẩn và bùng nổ chạm TP2 sau 45 phút trong phiên Mỹ.",
        lesson: "Mô hình quét đáy tin Mỹ + FVG M15 có xác suất thắng cực cao khi thuận xu hướng H4.",
        createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        evaluatedAt: new Date(Date.now() - 22 * 60 * 60 * 1000).toISOString(),
      },
      {
        symbol: "XAUUSD",
        timeframe: "m5",
        direction: "SELL",
        entryPrice: 2354.0,
        stopLoss: 2358.5,
        takeProfit: 2342.0,
        status: "SL_HIT",
        pnlPips: -45,
        pnlRr: -1.0,
        session: "NY_AM",
        pattern: "NY_SILVER_BULLET",
        setupReason: "Cố bắt đỉnh bán ngược xu hướng tăng mạnh H4 khi thấy FVG M5.",
        outcomeReason: "Dính Stop Loss do lực mua phiên Mỹ quá mạnh xuyên thủng FVG bán.",
        lesson: "Tuyệt đối không Sell ngược xu hướng tăng dốc H4 dù xuất hiện tín hiệu đảo chiều ngắn trên M5.",
        createdAt: new Date(Date.now() - 16 * 60 * 60 * 1000).toISOString(),
        evaluatedAt: new Date(Date.now() - 15 * 60 * 60 * 1000).toISOString(),
      },
      {
        symbol: "EURUSD",
        timeframe: "m15",
        direction: "BUY",
        entryPrice: 1.0845,
        stopLoss: 1.0832,
        takeProfit: 1.0875,
        status: "TP_HIT",
        pnlPips: 30,
        pnlRr: 2.3,
        session: "LONDON",
        pattern: "ASIAN_SWEEP_LONDON_EXPANSION",
        setupReason: "Quét đáy phiên Á lúc 14:15 + Nến Pinbar M15 tại vùng OTE 0.618.",
        outcomeReason: "Đạt trọn vẹn TP tại đỉnh ngày cũ (PDH).",
        lesson: "Asian Sweep mở phiên London trên EURUSD là setup có win rate cao nhất trong tuần.",
        createdAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
        evaluatedAt: new Date(Date.now() - 10 * 60 * 60 * 1000).toISOString(),
      },
    ];

    const insertStmt = db.prepare(`
      INSERT INTO trade_memories (
        id, symbol, timeframe, direction, entry_price, stop_loss, take_profit,
        status, pnl_pips, pnl_rr, session, pattern, setup_reason, outcome_reason, lesson, created_at, evaluated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (let i = 0; i < initialSeeds.length; i++) {
      const s = initialSeeds[i];
      insertStmt.run(
        `tm_seed_${i + 1}`,
        s.symbol,
        s.timeframe,
        s.direction,
        s.entryPrice,
        s.stopLoss,
        s.takeProfit,
        s.status,
        s.pnlPips ?? null,
        s.pnlRr ?? null,
        s.session ?? null,
        s.pattern ?? null,
        s.setupReason ?? null,
        s.outcomeReason ?? null,
        s.lesson ?? null,
        s.createdAt,
        s.evaluatedAt ?? null,
      );
    }
  } catch (err) {
    console.warn("[trade-memory] Error seeding initial memories:", err);
  }
}

/**
 * Lưu một kế hoạch hoặc lệnh giao dịch mới vào ký ức thực chiến
 */
export function saveTradeMemory(params: {
  id?: string;
  symbol: string;
  timeframe?: string;
  direction: "BUY" | "SELL";
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  session?: string;
  pattern?: string;
  setupReason?: string;
}): TradeMemoryRecord {
  const db = getDb();
  const id = params.id || `tm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const symbol = resolveForexSymbol(params.symbol) || params.symbol.toUpperCase();
  const timeframe = params.timeframe || "m15";
  const createdAt = new Date().toISOString();

  const stmt = db.prepare(`
    INSERT INTO trade_memories (
      id, symbol, timeframe, direction, entry_price, stop_loss, take_profit,
      status, session, pattern, setup_reason, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?, ?)
  `);

  stmt.run(
    id,
    symbol,
    timeframe,
    params.direction,
    params.entryPrice,
    params.stopLoss,
    params.takeProfit,
    params.session ?? null,
    params.pattern ?? null,
    params.setupReason ?? null,
    createdAt,
  );

  return {
    id,
    symbol,
    timeframe,
    direction: params.direction,
    entryPrice: params.entryPrice,
    stopLoss: params.stopLoss,
    takeProfit: params.takeProfit,
    status: "PENDING",
    session: params.session,
    pattern: params.pattern,
    setupReason: params.setupReason,
    createdAt,
  };
}

/**
 * Lấy danh sách ký ức giao dịch theo symbol hoặc toàn bộ
 */
export function getTradeMemories(options?: {
  symbol?: string;
  status?: TradeMemoryStatus;
  limit?: number;
}): TradeMemoryRecord[] {
  const db = getDb();

  let query = "SELECT * FROM trade_memories";
  const conditions: string[] = [];
  const params: any[] = [];

  if (options?.symbol) {
    const cleanSym = resolveForexSymbol(options.symbol) || options.symbol.toUpperCase();
    conditions.push("symbol = ?");
    params.push(cleanSym);
  }

  if (options?.status) {
    conditions.push("status = ?");
    params.push(options.status);
  }

  if (conditions.length > 0) {
    query += " WHERE " + conditions.join(" AND ");
  }

  query += " ORDER BY created_at DESC LIMIT ?";
  params.push(options?.limit || 20);

  const rows = db.prepare(query).all(...params) as any[];

  return rows.map((r) => ({
    id: r.id,
    symbol: r.symbol,
    timeframe: r.timeframe,
    direction: r.direction,
    entryPrice: r.entry_price,
    stopLoss: r.stop_loss,
    takeProfit: r.take_profit,
    status: r.status,
    pnlPips: r.pnl_pips,
    pnlRr: r.pnl_rr,
    session: r.session,
    pattern: r.pattern,
    setupReason: r.setup_reason,
    outcomeReason: r.outcome_reason,
    lesson: r.lesson,
    createdAt: r.created_at,
    evaluatedAt: r.evaluated_at,
  }));
}

function getPipSize(symbol: string): number {
  const s = symbol.toUpperCase();
  if (s.includes("XAU") || s.includes("GOLD")) return 0.1;
  if (s.includes("JPY")) return 0.01;
  if (s.includes("BTC") || s.includes("CRYPTO")) return 1.0;
  return 0.0001;
}

/**
 * Tự động đối soát các lệnh PENDING với nến thực tế (Auto-Evaluator)
 */
export async function evaluatePendingTrades(): Promise<{ evaluatedCount: number; updated: TradeMemoryRecord[] }> {
  const db = getDb();
  const pending = getTradeMemories({ status: "PENDING", limit: 30 });
  if (pending.length === 0) return { evaluatedCount: 0, updated: [] };

  const updated: TradeMemoryRecord[] = [];

  for (const trade of pending) {
    try {
      const tf = (trade.timeframe || "m15") as ForexTimeframe;
      const cleanSym = (resolveForexSymbol(trade.symbol) || "XAUUSD") as any;
      const series = await fetchForexSeries({ symbol: cleanSym, timeframe: tf });
      if (!series || !("bars" in series) || !series.bars || series.bars.length === 0) continue;

      const candles = analysisBarsOf(series).filter(
        (c) => c.timestamp >= new Date(trade.createdAt).getTime(),
      );
      if (candles.length === 0) continue;
      const pip = getPipSize(trade.symbol);
      const riskPips = Math.abs(trade.entryPrice - trade.stopLoss) / pip;
      const rewardPips = Math.abs(trade.takeProfit - trade.entryPrice) / pip;
      const riskRewardRatio = riskPips > 0 ? Number((rewardPips / riskPips).toFixed(2)) : 1.0;

      let newStatus: TradeMemoryStatus = "PENDING";
      let pnlPips = 0;
      let pnlRr = 0;
      let outcomeReason = "";
      let lesson = "";

      for (const c of candles) {
        if (trade.direction === "BUY") {
          if (c.low <= trade.stopLoss) {
            newStatus = "SL_HIT";
            pnlPips = -riskPips;
            pnlRr = -1.0;
            outcomeReason = `Dính Stop Loss tại ${trade.stopLoss.toFixed(2)} (Rủi ro -${riskPips.toFixed(1)} pips).`;
            lesson = `Lệnh Buy ${trade.symbol} bị quét SL: Cần chờ tín hiệu ChoCH M5 rõ ràng và kiểm tra cản đối diện H4 trước khi kích hoạt.`;
            break;
          } else if (c.high >= trade.takeProfit) {
            newStatus = "TP_HIT";
            pnlPips = rewardPips;
            pnlRr = riskRewardRatio;
            outcomeReason = `Chạm Take Profit tại ${trade.takeProfit.toFixed(2)} (+${rewardPips.toFixed(1)} pips, R:R 1:${riskRewardRatio}).`;
            lesson = `Lệnh Buy ${trade.symbol} đạt trọn mục tiêu: Setup thuận sóng H4 và quét thanh khoản phiên diễn biến rất chính xác.`;
            break;
          }
        } else {
          // SELL
          if (c.high >= trade.stopLoss) {
            newStatus = "SL_HIT";
            pnlPips = -riskPips;
            pnlRr = -1.0;
            outcomeReason = `Dính Stop Loss tại ${trade.stopLoss.toFixed(2)} (Rủi ro -${riskPips.toFixed(1)} pips).`;
            lesson = `Lệnh Sell ${trade.symbol} bị quét SL: Lưu ý nới SL tối thiểu khi giao dịch vào các khung giờ biến động mạnh phiên Mỹ.`;
            break;
          } else if (c.low <= trade.takeProfit) {
            newStatus = "TP_HIT";
            pnlPips = rewardPips;
            pnlRr = riskRewardRatio;
            outcomeReason = `Chạm Take Profit tại ${trade.takeProfit.toFixed(2)} (+${rewardPips.toFixed(1)} pips, R:R 1:${riskRewardRatio}).`;
            lesson = `Lệnh Sell ${trade.symbol} đạt mục tiêu TP hoàn hảo theo mẫu hình SMC.`;
            break;
          }
        }
      }

      if (newStatus !== "PENDING") {
        const evaluatedAt = new Date().toISOString();
        db.prepare(`
          UPDATE trade_memories
          SET status = ?, pnl_pips = ?, pnl_rr = ?, outcome_reason = ?, lesson = ?, evaluated_at = ?
          WHERE id = ?
        `).run(newStatus, pnlPips, pnlRr, outcomeReason, lesson, evaluatedAt, trade.id);

        trade.status = newStatus;
        trade.pnlPips = pnlPips;
        trade.pnlRr = pnlRr;
        trade.outcomeReason = outcomeReason;
        trade.lesson = lesson;
        trade.evaluatedAt = evaluatedAt;
        updated.push(trade);
      }
    } catch (err) {
      console.warn(`[trade-memory] Error evaluating trade ${trade.id}:`, err);
    }
  }

  return { evaluatedCount: updated.length, updated };
}

/**
 * Trả về bản tóm tắt Ký ức bài học của cặp tiền để nạp vào AI Prompt Context
 */
export function getSymbolMemoryBrief(rawSymbol: string): string {
  const symbol = resolveForexSymbol(rawSymbol) || rawSymbol.toUpperCase();
  const memories = getTradeMemories({ symbol, limit: 5 });

  if (memories.length === 0) {
    return `[KÝ ỨC THỰC CHIẾN - ${symbol}] Chưa có dữ liệu lệnh cũ được ghi nhận. Bắt đầu ghi nhớ từ setup hôm nay.`;
  }

  const evaluated = memories.filter((m) => m.status === "TP_HIT" || m.status === "SL_HIT");
  const wins = evaluated.filter((m) => m.status === "TP_HIT").length;
  const losses = evaluated.filter((m) => m.status === "SL_HIT").length;
  const winRate = evaluated.length > 0 ? ((wins / evaluated.length) * 100).toFixed(1) : "N/A";

  const recentLessons = memories
    .slice(0, 3)
    .map((m) => {
      const icon = m.status === "TP_HIT" ? "✅ [WIN]" : m.status === "SL_HIT" ? "❌ [LOSS]" : "⏳ [PENDING]";
      const pnl = m.pnlPips !== null && m.pnlPips !== undefined ? ` (${m.pnlPips > 0 ? "+" : ""}${m.pnlPips}p)` : "";
      return `• ${icon} ${m.direction} ${m.symbol} ${m.timeframe.toUpperCase()}${pnl}: ${m.lesson || m.setupReason || "Tuân thủ kế hoạch"}`;
    })
    .join("\n");

  return `[KÝ ỨC THỰC CHIẾN & BÀI HỌC ĐÚC KẾT - ${symbol}]
- Thống kê lịch sử gần đây: ${wins} Thắng / ${losses} Thua (Tỷ lệ thắng: ${winRate}%)
- Các bài học từ lệnh gần nhất:
${recentLessons}
* Chỉ dẫn: Tham chiếu bài học trên để tránh các bẫy giá và sai lầm tương tự trong phân tích mới.`;
}

/**
 * Trích xuất symbol từ câu chat của người dùng (hỗ trợ cả tiếng Việt và mã quốc tế)
 */
export function detectSymbolFromText(userMessageText: string): string | null {
  if (!userMessageText || typeof userMessageText !== "string") return null;
  const lower = userMessageText.toLowerCase();
  if (lower.includes("vàng") || lower.includes("gold") || lower.includes("xau")) return "XAUUSD";
  if (lower.includes("bitcoin") || lower.includes("btc")) return "BTCUSD";
  if (lower.includes("ethereum") || lower.includes("eth")) return "ETHUSD";
  if (lower.includes("dầu") || lower.includes("oil") || lower.includes("wti")) return "XTIUSD";
  if (lower.includes("bạc") || lower.includes("silver") || lower.includes("xag")) return "XAGUSD";

  const words = userMessageText.match(/[A-Za-z]{3,6}/g);
  if (!words) return null;

  for (const rawWord of words) {
    const sym = resolveForexSymbol(rawWord);
    if (sym) return sym;
  }
  return null;
}



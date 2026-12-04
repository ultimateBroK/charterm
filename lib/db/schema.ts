import { sqliteTable, text, integer, real, uniqueIndex, index } from "drizzle-orm/sqlite-core";

export const kv = sqliteTable("kv", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const tradeMemories = sqliteTable("trade_memories", {
  id: text("id").primaryKey(),
  symbol: text("symbol").notNull(),
  timeframe: text("timeframe").notNull(),
  direction: text("direction").notNull(), // 'BUY' | 'SELL'
  entryPrice: real("entry_price").notNull(),
  stopLoss: real("stop_loss").notNull(),
  takeProfit: real("take_profit").notNull(),
  status: text("status").notNull().default("PENDING"), // 'PENDING' | 'TP_HIT' | 'SL_HIT' | 'CANCELLED' | 'EXPIRED'
  pnlPips: real("pnl_pips"),
  pnlRr: real("pnl_rr"),
  session: text("session"), // 'ASIAN' | 'LONDON' | 'NY_AM' | 'NY_PM' | 'OTHER'
  pattern: text("pattern"), // 'NY_AM_JUDAS_SWEEP' | 'NY_SILVER_BULLET' | 'LONDON_CLOSE_REVERSAL' | 'ASIAN_SWEEP' | 'HTF_POI_CHOCH' | 'OTE_RETRACEMENT'
  setupReason: text("setup_reason"),
  outcomeReason: text("outcome_reason"),
  lesson: text("lesson"),
  createdAt: text("created_at").notNull(),
  evaluatedAt: text("evaluated_at"),
});

export const tradingSignals = sqliteTable(
  "trading_signals",
  {
    id: text("id").primaryKey(), // UUID format: "sig_<timestamp>_<rand>"
    symbol: text("symbol").notNull(), // "XAUUSD", "EURUSD", etc.
    timeframe: text("timeframe").notNull(), // "m15", "m5", "h1"
    htfTimeframe: text("htf_timeframe").notNull().default("h4"),
    stance: text("stance").notNull(), // "buy" | "sell"
    setup: text("setup").notNull(), // "smc_a_sequence" | "trend_pullback" | "breakout_retest" | "liquidity_sweep_reversal" | "range_fade" | "false_breakout"
    setupNameVi: text("setup_name_vi").notNull(),
    setupNameEn: text("setup_name_en").notNull().default(""),
    executionModel: text("execution_model").notNull(), // "confirmation" | "retest" | "limit_ce"
    confirmedBarTime: integer("confirmed_bar_time").notNull(), // Timestamp ms of confirmed bar (No-Repaint anchor)
    entryPrice: real("entry_price").notNull(),
    entryMin: real("entry_min").notNull(),
    entryMax: real("entry_max").notNull(),
    stopLoss: real("stop_loss").notNull(),
    activeStopLoss: real("active_stop_loss"), // Moves to entryPrice (BE) after TP1_HIT
    takeProfit1: real("take_profit_1").notNull(),
    takeProfit2: real("take_profit_2").notNull(),
    rrRatio: real("rr_ratio").notNull(),
    lotSize: real("lot_size").notNull(),
    riskUsd: real("risk_usd").notNull(),
    riskPercent: real("risk_percent").notNull(),
    accountBalance: real("account_balance").notNull().default(10000),
    scoreTotal: integer("score_total").notNull(),
    scoreGrade: text("score_grade").notNull(), // "A" | "B" | "C"
    scorecardJson: text("scorecard_json").notNull(), // JSON detail for 9 criteria
    source: text("source").notNull().default("live"), // "live" (ranking winner) | "shadow" (Grade A setup that lost ranking; stats only, never dispatched)
    status: text("status").notNull().default("PENDING"), // "PENDING" | "ACTIVE" | "TP1_HIT" | "TP2_HIT" | "BE_HIT" | "SL_HIT" | "INVALIDATED" | "CHASED" | "EXPIRED" | "CANCELLED"
    entryFilledAt: integer("entry_filled_at"),
    entryFilledPrice: real("entry_filled_price"),
    tp1HitAt: integer("tp1_hit_at"),
    invalidationReason: text("invalidation_reason"),
    barsElapsed: integer("bars_elapsed").notNull().default(0),
    maxPendingBars: integer("max_pending_bars").notNull().default(10),
    currentPrice: real("current_price"),
    hitPrice: real("hit_price"),
    hitTime: text("hit_time"),
    pnlPips: real("pnl_pips"),
    realizedRr: real("realized_rr"),
    maxFavorablePips: real("max_favorable_pips"),
    maxAdversePips: real("max_adverse_pips"),
    dispatchedToTelegram: integer("dispatched_to_telegram", { mode: "boolean" }).notNull().default(false),
    dispatchedToMt5: integer("dispatched_to_mt5", { mode: "boolean" }).notNull().default(false),
    mt5Ticket: integer("mt5_ticket"),
    notesVi: text("notes_vi"), // JSON string array
    snapshotJson: text("snapshot_json"), // JSON SignalSnapshotBundle captured at TP1/TP2/BE/SL milestones
    createdAt: text("created_at").notNull(),
    evaluatedAt: text("evaluated_at"),
  },
  (table) => [
    uniqueIndex("trading_signals_symbol_tf_bar_idx").on(
      table.symbol,
      table.timeframe,
      table.confirmedBarTime,
      table.source,
      table.setup,
    ),
    index("trading_signals_status_idx").on(table.status),
  ],
);

export const gateEquitySnapshots = sqliteTable(
  "gate_equity_snapshots",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    accountUid: integer("account_uid").notNull(),
    recordedAt: integer("recorded_at").notNull(),
    bucketMinute: integer("bucket_minute").notNull(),
    totalUsdt: real("total_usdt").notNull(),
    totalBtc: real("total_btc").notNull(),
    unrealizedPnlUsdt: real("unrealized_pnl_usdt").notNull().default(0),
    stocksEquityUsdt: real("stocks_equity_usdt").notNull().default(0),
    earnUsdt: real("earn_usdt").notNull().default(0),
    spotUsdt: real("spot_usdt").notNull().default(0),
    futuresUsdt: real("futures_usdt").notNull().default(0),
    todayPnlUsdt: real("today_pnl_usdt").notNull().default(0),
    cumulativeDividendsUsdt: real("cumulative_dividends_usdt").notNull().default(0),
  },
  (table) => [
    uniqueIndex("gate_equity_uid_bucket_idx").on(table.accountUid, table.bucketMinute),
    index("gate_equity_recorded_idx").on(table.accountUid, table.recordedAt),
  ],
);

export const algoStrategies = sqliteTable(
  "algo_strategies",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    symbol: text("symbol").notNull(),
    timeframe: text("timeframe").notNull(),
    htfTimeframe: text("htf_timeframe").notNull().default("h1"),
    specJson: text("spec_json").notNull(),
    metricsJson: text("metrics_json"),
    pinnedToTerminal: integer("pinned_to_terminal", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("algo_strategies_symbol_idx").on(table.symbol),
    index("algo_strategies_pinned_idx").on(table.pinnedToTerminal),
  ],
);


import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

export const userPreferences = sqliteTable("user_preferences", {
  id: text("id").primaryKey(),
  theme: text("theme").default("dark"),
  brandId: text("brand_id").default("fx-desk"),
  updatedAt: text("updated_at").notNull(),
});

export const watchlistItems = sqliteTable("watchlist_items", {
  id: text("id").primaryKey(),
  symbol: text("symbol").notNull().unique(),
  sortOrder: integer("sort_order").notNull().default(0),
  addedAt: text("added_at").notNull(),
});

export const chatSessions = sqliteTable("chat_sessions", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  provider: text("provider").notNull(),
  modelId: text("model_id").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const chatMessages = sqliteTable("chat_messages", {
  id: text("id").primaryKey(),
  sessionId: text("session_id")
    .notNull()
    .references(() => chatSessions.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // 'user' | 'assistant' | 'tool'
  content: text("content").notNull(),
  toolCalls: text("tool_calls"), // JSON array string
  createdAt: text("created_at").notNull(),
});

export const backtestRuns = sqliteTable("backtest_runs", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  symbol: text("symbol").notNull(),
  timeframe: text("timeframe").notNull(),
  winRate: integer("win_rate"),
  profitFactor: text("profit_factor"),
  totalTrades: integer("total_trades"),
  createdAt: text("created_at").notNull(),
});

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


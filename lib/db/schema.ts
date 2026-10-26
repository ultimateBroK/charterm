import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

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


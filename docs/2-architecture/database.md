# Quản lý Database & Kiến trúc Dual SQLite

Tài liệu chi tiết về kiến trúc 2 cơ sở dữ liệu SQLite độc lập, Drizzle ORM schemas, Key-Value persistence và cơ chế lưu trữ nến lịch sử hiệu năng cao trong dự án.

---

## 1. Tổng quan Kiến Trúc Dual SQLite

Để giải quyết triệt để vấn đề xung đột khóa ghi (database lock contention) khi lưu trữ dữ liệu nến tần số cao song song với các thao tác của người dùng, hệ thống tách rời thành **2 cơ sở dữ liệu SQLite độc lập**:

```text
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                                 RESEARCH DESK BACKEND                                   │
├───────────────────────────────────────────┬─────────────────────────────────────────────┤
│ 1. MAIN APPLICATION DB                    │ 2. DEDICATED CANDLE DB                      │
│ File: data/chat-lab.sqlite                │ File: data/market-history.sqlite            │
│ Engine: Drizzle ORM + node:sqlite         │ Engine: node:sqlite (WAL Mode)              │
│ Schema: 3 bảng Drizzle ORM cốt lõi        │ Schema: historical_candles (High Throughput)│
│ - kv (Key-Value persistence)              │ - PRAGMA journal_mode = WAL                 │
│ - trade_memories (AI Trade Journal)       │ - PRAGMA synchronous = NORMAL               │
│ - trading_signals (Signal Engine State)   │ - PK: (symbol, timeframe, timestamp)        │
│                                           │ - Isolated from UI lock contention          │
│ - node:sqlite LRU Cache (200 statements)  │ - Auto-switches to :memory: in tests        │
│ - PRAGMA journal_mode = WAL               │                                             │
└───────────────────────────────────────────┴─────────────────────────────────────────────┘
```

> [!NOTE]
> **Cơ chế WAL & LRU Cache chống nghẽn:**  
> Cả hai database đều chạy ở chế độ **Write-Ahead Logging (`PRAGMA journal_mode = WAL`)** với `synchronous = NORMAL`. Lớp kết nối `lib/db/sqlite.ts` tích hợp bộ đệm `getCachedStatement` (LRU capacity: 200 statements) giúp tái sử dụng hoàn toàn prepared statements và triệt tiêu độ trễ phân tích cú pháp SQL.

---

## 2. Main Application DB Schema (`lib/db/schema.ts`)

Cơ sở dữ liệu chính `data/chat-lab.sqlite` được quản lý chặt chẽ qua Drizzle ORM với **3 bảng dữ liệu cốt lõi** (`lib/db/schema.ts`):

```typescript
import { sqliteTable, text, integer, real, uniqueIndex, index } from "drizzle-orm/sqlite-core";

// 1. Bảng Key-Value Store linh hoạt (Lưu trữ cấu hình client, state assistant-ui theo clientId)
export const kv = sqliteTable("kv", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// 2. Bộ nhớ giao dịch AI (AI Trade Memories & Lessons)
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

// 3. Bảng Tín hiệu Chiến lược (Strategy Signal Engine — No-Repaint Anchor)
export const tradingSignals = sqliteTable(
  "trading_signals",
  {
    id: text("id").primaryKey(), // UUID định dạng: "sig_<timestamp>_<rand>"
    symbol: text("symbol").notNull(), // "XAUUSD", "EURUSD", etc.
    timeframe: text("timeframe").notNull(), // "m15", "m5", "h1"
    htfTimeframe: text("htf_timeframe").notNull().default("h4"),
    stance: text("stance").notNull(), // "buy" | "sell"
    setup: text("setup").notNull(), // "smc_a_sequence" | "trend_pullback" | "breakout_retest" | "liquidity_sweep_reversal" | "range_fade" | "false_breakout"
    setupNameVi: text("setup_name_vi").notNull(),
    executionModel: text("execution_model").notNull(), // "confirmation" | "retest" | "limit_ce"
    confirmedBarTime: integer("confirmed_bar_time").notNull(), // Epoch ms của nến đóng xác nhận (No-Repaint anchor)
    entryPrice: real("entry_price").notNull(),
    entryMin: real("entry_min").notNull(),
    entryMax: real("entry_max").notNull(),
    stopLoss: real("stop_loss").notNull(),
    takeProfit1: real("take_profit_1").notNull(),
    takeProfit2: real("take_profit_2").notNull(),
    rrRatio: real("rr_ratio").notNull(),
    lotSize: real("lot_size").notNull(),
    riskUsd: real("risk_usd").notNull(),
    riskPercent: real("risk_percent").notNull(),
    scoreTotal: integer("score_total").notNull(),
    scoreGrade: text("score_grade").notNull(), // "A" | "B" | "C"
    scorecardJson: text("scorecard_json").notNull(), // JSON chi tiết 9 tiêu chuẩn A+ Scorecard
    status: text("status").notNull().default("PENDING"), // "PENDING" | "ACTIVE" | "TP1_HIT" | "TP2_HIT" | "SL_HIT" | "EXPIRED" | "CANCELLED"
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
    notesVi: text("notes_vi"), // Mảng JSON ghi chú phân tích tiếng Việt
    createdAt: text("created_at").notNull(),
    evaluatedAt: text("evaluated_at"),
  },
  (table) => [
    // Chống repaint tuyệt đối: Mỗi (cặp tiền, khung thời gian, nến đóng) chỉ có duy nhất 1 tín hiệu
    uniqueIndex("trading_signals_symbol_tf_bar_idx").on(
      table.symbol,
      table.timeframe,
      table.confirmedBarTime,
    ),
    // Index tăng tốc truy vấn lọc theo trạng thái (PENDING / ACTIVE / TP / SL)
    index("trading_signals_status_idx").on(table.status),
  ],
);
```

---

## 3. Dedicated Candle DB (`lib/forex/candle-storage.ts`)

File cơ sở dữ liệu chuyên biệt `data/market-history.sqlite` được tối ưu hóa riêng cho việc lưu trữ và truy vấn nến OHLCV lịch sử:

### 3.1. Thiết lập PRAGMA Hiệu Năng Cao
```sql
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA page_size = 4096;
PRAGMA cache_size = -16000; -- 16MB cache
```

### 3.2. Cấu trúc Bảng `historical_candles`
```sql
CREATE TABLE IF NOT EXISTS historical_candles (
  symbol TEXT NOT NULL,
  timeframe TEXT NOT NULL,
  timestamp INTEGER NOT NULL,
  open REAL NOT NULL,
  high REAL NOT NULL,
  low REAL NOT NULL,
  close REAL NOT NULL,
  volume REAL DEFAULT 0,
  PRIMARY KEY (symbol, timeframe, timestamp)
);

CREATE INDEX IF NOT EXISTS idx_candles_range
  ON historical_candles(symbol, timeframe, timestamp DESC);
```

### 3.3. Đặc điểm Kỹ thuật
- **Khóa chính tổng hợp:** `(symbol, timeframe, timestamp)` đảm bảo tính toàn vẹn, chống trùng lặp nến khi nạp nến nối tiếp từ nhiều nguồn (MT5 / Gate).
- **Chế độ WAL (Write-Ahead Logging):** Cho phép các luồng đọc (Queries cho biểu đồ UI) và luồng ghi (Streaming updates từ WebSocket/MCP) diễn ra đồng thời mà không bao giờ gây khóa bảng.
- **Tự động chuyển `:memory:` khi Test:** Khi phát hiện biến môi trường `NODE_ENV === "test"` hoặc Vitest, module tự động chuyển sang cơ sở dữ liệu bộ nhớ ảo để tăng tốc độ kiểm thử và không làm rác file dữ liệu thật.
- **Tự động làm sạch dữ liệu nến lỗi (Auto Sanitization):** Khi khởi động, cơ sở dữ liệu tự động quét và loại bỏ các mốc thời gian ngoài giới hạn hoặc nến giả lập bị lỗi.

---

## 4. Thao tác Key-Value Store (`lib/db/sqlite.ts`)

Cung cấp các hàm API thao tác dữ liệu cấu hình phi cấu trúc kết hợp bộ đệm `getCachedStatement` (LRU Cache tối đa 200 statements) để tối ưu hiệu năng:
- `kvGet(key: string)`: Đọc giá trị chuỗi theo key.
- `kvSet(key: string, value: string)`: Thêm hoặc cập nhật giá trị kèm mốc thời gian `updated_at`.
- `kvRemove(key: string)`: Xóa một key khỏi hệ thống.
- `kvList(prefix: string)`: Liệt kê các cặp key-value có tiền tố chung.
- `checkpointMainDb()`: Chủ động ép SQLite ghi checkpoint WAL về database chính khi cần bảo toàn dữ liệu.

**Các Key KV cốt lõi trong hệ thống:**
- `desk:watchlist:symbols` — Mảng JSON danh sách symbol trong watchlist.
- `desk:dataSource` — Nguồn dữ liệu hiện tại (`"mt5"` | `"gate"` | `"auto"`).
- `mt5:account:snapshot` — Dữ liệu tài khoản MT5 (Balance, Equity, Margin, Positions) mới nhất.
- `mt5:risk-guard:config` — Cấu hình hạn mức rủi ro quỹ Prop Firm (Goat, FTMO, The5ers, E8).
- `chat-lab:threads:*` — Danh sách các luồng hội thoại AI và tin nhắn tương ứng (phân tách theo `X-Client-ID`).
- `desk:trade-journal:trades` — Dữ liệu nhật ký giao dịch và backtesting cá nhân.
---

## 5. Các Lệnh Quản Trị Database Thường Dùng

```bash
# Xóa sạch SQLite database & tái thiết lập danh sách Watchlist mặc định (ưu tiên XAUUSD)
bun run db:clean

# Tạo migration Drizzle ORM mới khi có thay đổi trong schema.ts
bun run db:generate

# Mở Drizzle Studio trực quan trên nền web để xem và quản lý dữ liệu
bun run db:studio

# Seed nạp dữ liệu nến mẫu cho XAUUSD và các cặp ngoại hối chính
bun run seed:forex
```

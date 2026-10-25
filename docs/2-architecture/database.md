# Quản lý Database & Kiến trúc Dual SQLite

Tài liệu chi tiết về kiến trúc 2 cơ sở dữ liệu SQLite độc lập, Drizzle ORM schemas, Key-Value persistence và cơ chế lưu trữ nến lịch sử hiệu năng cao trong dự án.

---

## 1. Tổng quan Kiến Trúc Dual SQLite

Để giải quyết triệt để vấn đề xung đột khóa ghi (database lock contention) khi lưu trữ dữ liệu nến tần số cao song song với các thao tác của người dùng, hệ thống tách rời thành **2 cơ sở dữ liệu SQLite độc lập**:

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                                 RESEARCH DESK BACKEND                                   │
├───────────────────────────────────────────┬─────────────────────────────────────────────┤
│ 1. MAIN APPLICATION DB                    │ 2. DEDICATED CANDLE DB                      │
│ File: data/chat-lab.sqlite                │ File: data/market-history.sqlite            │
│ Engine: Drizzle ORM + node:sqlite         │ Engine: node:sqlite (WAL Mode)              │
│ Schema: 6 bảng nghiệp vụ                  │ Schema: historical_candles (High Throughput)│
│ - user_preferences                       │ - PRAGMA journal_mode = WAL                 │
│ - watchlist_items                         │ - PRAGMA synchronous = NORMAL               │
│ - chat_sessions                           │ - PK: (symbol, timeframe, timestamp)        │
│ - chat_messages                           │ - Isolated from UI lock contention          │
│ - kv (Key-Value store)                    │ - Auto-switches to :memory: in tests        │
│ - trade_memories (AI Trade Journal)       │                                             │
└───────────────────────────────────────────┴─────────────────────────────────────────────┘
```

Module `lib/db/suppress-sqlite-warning.ts` tự động lọc các thông báo thử nghiệm của Node.js (`ExperimentalWarning: SQLite is an experimental feature`) để giữ output terminal luôn sạch sẽ.

---

## 2. Main Application DB Schema (`lib/db/schema.ts`)

Cơ sở dữ liệu chính `data/chat-lab.sqlite` được quản lý chặt chẽ qua Drizzle ORM với **6 bảng dữ liệu**:

```typescript
import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

// 1. Tùy chọn người dùng (Theme, Brand ID)
export const userPreferences = sqliteTable("user_preferences", {
  id: text("id").primaryKey(),
  theme: text("theme").default("dark"),
  brandId: text("brand_id").default("fx-desk"),
  updatedAt: text("updated_at").notNull(),
});

// 2. Danh sách Watchlist tùy chỉnh
export const watchlistItems = sqliteTable("watchlist_items", {
  id: text("id").primaryKey(),
  symbol: text("symbol").notNull().unique(),
  sortOrder: integer("sort_order").notNull().default(0),
  addedAt: text("added_at").notNull(),
});

// 3. Các phiên trò chuyện AI Chat
export const chatSessions = sqliteTable("chat_sessions", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  provider: text("provider").notNull(),
  modelId: text("model_id").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// 4. Các tin nhắn trong phiên chat (hỗ trợ lưu toolCalls)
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

// 5. Bảng Key-Value Store linh hoạt
export const kv = sqliteTable("kv", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// 6. Bộ nhớ giao dịch AI (AI Trade Memories & Lessons)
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
  pattern: text("pattern"), // 'NY_AM_JUDAS_SWEEP' | 'NY_SILVER_BULLET' | 'LONDON_CLOSE_REVERSAL' ...
  setupReason: text("setup_reason"),
  outcomeReason: text("outcome_reason"),
  lesson: text("lesson"),
  createdAt: text("created_at").notNull(),
  evaluatedAt: text("evaluated_at"),
});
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

Cung cấp các hàm API thao tác dữ liệu cấu hình phi cấu trúc:
- `kvGet(key: string)`: Đọc giá trị chuỗi theo key.
- `kvSet(key: string, value: string)`: Thêm hoặc cập nhật giá trị kèm mốc thời gian `updated_at`.
- `kvRemove(key: string)`: Xóa một key khỏi hệ thống.
- `kvList(prefix: string)`: Liệt kê các cặp key-value có tiền tố chung.

**Các Key KV cốt lõi trong hệ thống:**
- `desk:watchlist:symbols` — Mảng JSON danh sách symbol trong watchlist.
- `desk:dataSource` — Nguồn dữ liệu hiện tại (`"mt5"` | `"gate"` | `"auto"`).
- `mt5:account:snapshot` — Dữ liệu tài khoản MT5 (Balance, Equity, Margin, Positions) mới nhất.
- `mt5:risk-guard:config` — Cấu hình hạn mức rủi ro quỹ Prop Firm (Goat, FTMO, The5ers, E8).
- `chat-lab:threads:*` — Danh sách các luồng hội thoại AI và tin nhắn tương ứng.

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

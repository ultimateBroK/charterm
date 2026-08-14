# Quản lý Database & Drizzle ORM Schema

Tài liệu chi tiết về cấu trúc cơ sở dữ liệu SQLite, Drizzle ORM schemas, Key-Value persistence và các phương thức thao tác dữ liệu trong dự án.

---

## 1. Cơ sở dữ liệu SQLite

- **File CSDL:** `data/chat-lab.sqlite` (tự động tạo khi chạy app, được gitignore).
- **Engine:** Trực tiếp sử dụng module tích hợp sẵn `node:sqlite` (`DatabaseSync`).
- **Warning Suppressor:** Module `lib/db/suppress-sqlite-warning.ts` tự động lọc các cảnh báo thử nghiệm (`ExperimentalWarning: SQLite is an experimental feature`) khi chạy ứng dụng.

---

## 2. Cấu trúc Drizzle ORM Schema (`lib/db/schema.ts`)

Ứng dụng quản lý 6 bảng cơ sở dữ liệu chính:

```typescript
import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

// 1. Tùy chọn người dùng (Theme, Brand preset...)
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

// 4. Các tin nhắn trong phiên chat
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

// 5. Kết quả các lượt Backtest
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

// 6. Bảng Key-Value Store linh hoạt
export const kv = sqliteTable("kv", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull(),
});
```

---

## 3. Thao tác Key-Value (`lib/db/sqlite.ts`)

Hỗ trợ các API thao tác KV linh hoạt:

- `kvGet(key: string)` — Lấy giá trị chuỗi theo key.
- `kvSet(key: string, value: string)` — Thêm/Cập nhật giá trị với thời gian `updated_at` ISO.
- `kvRemove(key: string)` — Xóa key.
- `kvList(prefix: string)` — Liệt kê danh sách các cặp key-value theo tiền tố prefix.

**Các Key KV ứng dụng thực tế:**
- `desk:watchlist:symbols` — Lưu mảng JSON danh sách symbol watchlist.
- `desk:dataSource` — Lưu nguồn dữ liệu active (`"gate"` | `"dukascopy"`).
- `mt5:account:snapshot` — Lưu snapshot thông tin tài khoản và lệnh mở MT5 mới nhất từ Webhook.
- `chat-lab:threads:*` — Lưu trữ nội dung và danh sách thread của Chat Workspace.

---

## 4. Các Lệnh Quản trị Database

```bash
# Xóa sạch SQLite database & tái thiết lập danh sách Watchlist mặc định (ưu tiên XAUUSD)
bun run db:clean

# Khởi tạo migration mới với drizzle-kit
bun run db:generate

# Mở Drizzle Studio trực quan trên nền web để xem và sửa dữ liệu
bun run db:studio

# Seed lịch sử dữ liệu OHLC cho XAUUSD và các cặp chính
bun run seed:forex
```

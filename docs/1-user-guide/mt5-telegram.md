# Hướng dẫn MT5 Native MCP, Risk Guard & Telegram Suite

Tài liệu hướng dẫn chi tiết cách kết nối tài khoản **MetaTrader 5 (MT5)** qua giao thức Native MCP Server, thiết lập hệ thống quản trị rủi ro quỹ **Prop Firm Reset Guard**, và cấu hình tự động hóa thông báo, phát tín hiệu qua **Telegram Bot**.

---

## 1. Tổng quan Kiến trúc MT5 & Telegram

```text
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│ MetaTrader 5 Terminal (Desktop Local)                                                   │
│ ├─ Built-in Native MCP Server (JSON-RPC HTTP · Candidate Ports: 22345 – 22350)          │
│ └─ MetaTrader MarketData MCP (Official Feed via mtMarketDataKey)                        │
└────────────────────────────────────────────┬────────────────────────────────────────────┘
                                             │ JSON-RPC 2.0 (<5ms Latency)
                                             ▼
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│ Research Desk Server (TanStack Start · Bun Runtime)                                     │
│ ├─ MT5 MCP Client & Auto-Detector (mcp-detector.ts · Background Worker 24/7)            │
│ ├─ Prop Firm Reset Guard (Goat 17:00 EST · FTMO 00:00 CEST · The5ers · E8)              │
│ ├─ Trade Chart Renderer (Sharp PNG Candle Chart Generation)                             │
│ └─ Webhook Fallback (/api/mt5/webhook)                                                  │
└────────────────────────────────────────────┬────────────────────────────────────────────┘
                                             │ HTTP REST
                                             ▼
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│ Telegram Notification Suite (grammy Bot Engine)                                         │
│ ├─ Signal Dispatcher: Gửi tín hiệu Trade kèm mốc SL/TP, R:R và ảnh nến                  │
│ ├─ Account Growth & Snapshot: Báo cáo số dư, Equity, Drawdown & Biểu đồ tăng trưởng vốn  │
│ └─ Position Charts: Tự động chụp và gửi ảnh chart từng lệnh đang mở                     │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Kết nối MT5 Native MCP Client (Cổng 22345–22350)

### 2.1. Cơ chế Tự động Dò Cổng (Auto-Detection)
Khác với phương pháp webhook thụ động cũ, hệ thống tích hợp **MT5 Native MCP Client** (`lib/mt5/mcp-client.ts`) giao tiếp trực tiếp với tiến trình MetaTrader 5 trên máy nội bộ:
- **Dải cổng ứng viên:** `22345`, `22346`, `22347`, `22348`, `22349`, `22350`.
- **Bộ dò cổng thông minh (`lib/mt5/mcp-detector.ts`):** Tự động gửi frame JSON-RPC kiểm tra và bắt tay với cổng đang mở của MT5 terminal.
- **Cache phiên làm việc (`mcpSessionCache`):** Duy trì `sessionId` để tránh việc khởi tạo lại phiên trên mỗi tick giá, giảm tải CPU xuống dưới 1%.
- **Official MarketData Key:** Hỗ trợ cấu hình `mtMarketDataKey` (dạng `mq-...`) để truy vấn trực tiếp nến lịch sử từ máy chủ chính thức của MetaQuotes khi sàn không hỗ trợ đủ symbol.

> [!TIP]
> **Tự động bắt tay cổng MT5:** Bộ dò cổng (`mcp-detector.ts`) sẽ tự động thăm dò các cổng ứng viên từ `22345` đến `22350`. Bạn chỉ cần mở MT5 Terminal với cờ Native MCP bật sẵn, hệ thống sẽ tự động kết nối trong vòng chưa đầy 1 giây (<5ms latency) mà không cần cấu hình thủ công.
### 2.2. Thiết lập Cấu hình Môi trường
Thêm vào file `.env.local`:
```bash
# MT5 Native MCP Configuration
MT5_MCP_ENDPOINT="http://127.0.0.1:22345/mcp"
MT5_MCP_API_KEY=""              # Khóa API nếu MT5 terminal yêu cầu bảo mật
MT5_MARKET_DATA_KEY="mq-..."    # Tùy chọn: Khóa MetaTrader MarketData chính thức
```

### 2.3. Quản lý trên Giao diện Portfolio (`/portfolio`)
Vào hub **Portfolio & Quant** (`/portfolio`), chọn phần **Cấu hình MT5 / MCP**:
- Kiểm tra trạng thái kết nối thời gian thực (Connected / Disconnected).
- Bật/tắt chế độ tự động quét cổng.
- Thiết lập portKeys riêng biệt nếu bạn mở nhiều terminal MT5 trên cùng một máy tính.

---

## 3. Hệ Thống Quản Trị Quỹ Prop Firm Reset Guard (`lib/mt5/prop-firm-reset.ts`)

Đối với trader thi quỹ cấp vốn (Prop Firm), việc vi phạm quy tắc Daily Drawdown là nguyên nhân số một dẫn đến mất tài khoản. Hệ thống cung cấp động cơ tính toán drawdown theo thời gian thực sát với từng quỹ:

### 3.1. Quy tắc Reset của 4 Quỹ Phổ Biến
| Quỹ Prop Firm | Múi giờ Reset | Giờ Reset | Phương thức tính Chuẩn ngày (Base Capital) |
|:---|:---|:---:|:---|
| **Goat Funded Trader** | `America/New_York` | 17:00 EST/EDT | Giá trị cao hơn giữa Balance và Equity lúc 17:00 EST. Ngưỡng DD trừ cố định từ điểm xuất phát ngày. |
| **FTMO** | `Europe/Prague` | 00:00 CE(S)T | Balance lúc nửa đêm Prague trừ đi % vốn gốc ban đầu (Fixed dollar cap). |
| **The 5%ers** | `Europe/Athens` | 00:00 EET | Midnight Balance lúc 00:00 giờ server trừ đi % vốn ban đầu. |
| **E8 Markets** | `Europe/Athens` | 00:00 EET | Midnight Balance lúc 00:00 giờ server UTC+3/UTC+2 trừ đi % vốn ban đầu. |

### 3.2. Phân cấp Cảnh báo Kỷ luật
- **Soft Pause (Cảnh báo Dừng Mềm):** Kích hoạt khi mức lỗ trong ngày chạm 70% hạn mức Daily Drawdown. Khuyến cáo đóng các lệnh rủi ro cao và ngưng vào lệnh mới cho đến chu kỳ reset tiếp theo.
- **Hard Breach (Cảnh báo Nguy cơ Trượt Quỹ):** Kích hoạt khi tài khoản chạm ngưỡng 95% drawdown hoặc tổng drawdown vi phạm quy định sàn.
- **PnL Ngày Đã Chốt:** Tự động tổng hợp lợi nhuận/thua lỗ từ danh sách lệnh đóng (`closedTrades`) có thời gian đóng sau mốc reset ngày gần nhất.

---

## 4. Cấu hình Telegram Bot Suite

### 4.1. Thiết lập Biến Môi trường
Thêm vào file `.env.local`:
```bash
# Telegram Alerting Suite
TELEGRAM_BOT_TOKEN="1234567890:ABCdefGhIJKlmNoPQRstuVWXyz"
TELEGRAM_CHAT_ID="-1001234567890"  # ID của group, channel hoặc cá nhân
```

### 4.2. Danh mục Toàn Bộ REST APIs Telegram (`app/api/telegram/*`)

| Endpoint | Method | Payload / Query | Chức năng kỹ thuật |
|:---|:---:|:---|:---|
| `/api/telegram/test` | `GET`/`POST` | — | Kiểm tra kết nối bot Telegram và token xác thực. |
| `/api/telegram/dispatch-signal` | `POST` | `{ symbol, type, entry, sl, tp, riskReward, reasoning }` | Bắn thẻ tín hiệu phân tích định dạng HTML chuẩn lên kênh Telegram. |
| `/api/telegram/send-positions` | `POST` | — | Gửi danh sách các vị thế đang mở kèm lãi/lỗ thời gian thực. |
| `/api/telegram/send-direct-positions` | `POST` | — | Gửi danh sách lệnh mở dạng tin nhắn văn bản thuần túy (không đính kèm biểu đồ). |
| `/api/telegram/send-position-charts` | `POST` | — | Tự động sinh ảnh biểu đồ kỹ thuật (Sharp) cho từng lệnh đang mở và gửi về Telegram. |
| `/api/telegram/send-account-growth` | `POST` | — | Báo cáo toàn diện tài khoản kèm ảnh biểu đồ tăng trưởng vốn (Growth Chart) định kỳ. |
| `/api/telegram/send-account-snapshot` | `POST` | — | Đồng bộ dữ liệu tài khoản và gửi snapshot nhanh về Telegram. |
| `/api/telegram/test-chart` | `GET`/`POST` | — | Test chức năng vẽ biểu đồ nến máy chủ bằng Sharp và gửi qua bot. |

### 4.3. Ví dụ Gửi Tín hiệu Giao dịch Tự động (`dispatch-signal`)
```bash
curl -X POST http://localhost:3000/api/telegram/dispatch-signal \
  -H "Content-Type: application/json" \
  -d '{
    "symbol": "XAUUSD",
    "timeframe": "M15",
    "type": "BUY_LIMIT",
    "entry": 2650.00,
    "sl": 2642.00,
    "tp": 2670.00,
    "riskReward": "1:2.5",
    "reasoning": "HTF H1 Bullish Trend + M15 NY AM Silver Bullet FVG Rejection."
  }'
```
Tin nhắn Telegram trả về sẽ có giao diện trực quan, rõ ràng từng mức giá, tỷ lệ R:R và cảnh báo quản trị rủi ro vốn.

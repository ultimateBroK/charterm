# Hướng dẫn MT5 Webhook & Telegram Bot Suite

Tài liệu hướng dẫn chi tiết cách kết nối tài khoản **MetaTrader 5 (MT5)** và tích hợp hệ thống thông báo, phát tín hiệu tự động qua **Telegram Bot**.

---

## 1. Tổng quan Luồng Kết nối MT5 & Telegram

```
┌─────────────────┐       HTTP Webhook (JSON)       ┌───────────────────────────────┐
│ MetaTrader 5 EA ├────────────────────────────────►│ Research Desk Backend (Next.js)│
│ (MQL5 Script)   │                                 │ app/api/mt5/webhook           │
└─────────────────┘                                 └──────────────┬────────────────┘
                                                                   │
                                            Dispatch Signal /      │
                                            Account Snapshot Chart │
                                                                   ▼
                                                    ┌───────────────────────────────┐
                                                    │ Telegram Bot (grammy)         │
                                                    │ @YourForexAlertsBot           │
                                                    └───────────────────────────────┘
```

---

## 2. Kết nối MetaTrader 5 qua Webhook

### 2.1 Cấu hình Webhook Endpoint
Endpoint nhận dữ liệu lệnh MT5:
```
POST http://your-domain-or-ip:3000/api/mt5/webhook
```

Header bắt buộc (nếu có cấu hình secret):
```http
Content-Type: application/json
```

### 2.2 Payload định dạng chuẩn gửi từ MT5
Khi tài khoản có biến động (mở lệnh, đóng lệnh, cập nhật balance/equity), EA trên MT5 gửi payload:

```json
{
  "account": {
    "accountNumber": "12345678",
    "broker": "ICMarkets-Live",
    "balance": 10540.50,
    "equity": 10820.20,
    "margin": 450.00,
    "freeMargin": 10370.20,
    "marginLevel": 2404.49,
    "currency": "USD"
  },
  "positions": [
    {
      "ticket": 98765432,
      "symbol": "XAUUSD",
      "type": "BUY",
      "volume": 0.25,
      "openPrice": 2382.40,
      "currentPrice": 2386.90,
      "sl": 2376.00,
      "tp": 2400.00,
      "profit": 112.50,
      "openTime": "2026-08-14T14:30:00Z"
    }
  ]
}
```

### 2.3 Xem dữ liệu trên MT5 Live Dashboard (`/mt5`)
- Mở trang `/mt5` để xem bảng giám sát trực quan:
  - Thông số tổng quan: Balance, Equity, Float PnL, Margin Level.
  - Bảng Open Positions với lãi/lỗ thời gian thực.
  - Lịch sử tài khoản và biểu đồ tăng trưởng vốn.

---

## 3. Cấu hình Telegram Bot Suite

### 3.1 Thiết lập Biến Môi trường
Thêm vào file `.env.local`:

```bash
# Telegram Bot Configuration
TELEGRAM_BOT_TOKEN="1234567890:ABCdefGhIJKlmNoPQRstuVWXyz"
TELEGRAM_CHAT_ID="-1001234567890"  # ID của group hoặc channel hoặc cá nhân
```

### 3.2 Các API Endpoints Tự động hóa Telegram

| Endpoint | Method | Chức năng |
|----------|--------|-----------|
| `/api/telegram/test` | `GET`/`POST` | Kiểm tra kết nối bot Telegram |
| `/api/telegram/dispatch-signal` | `POST` | Phát thẻ tín hiệu phân tích giao dịch (kèm mốc Entry, SL, TP, RR) |
| `/api/telegram/send-positions` | `POST` | Gửi danh sách các lệnh đang mở (Open Positions) |
| `/api/telegram/send-account-growth` | `POST` | Gửi báo cáo toàn diện & biểu đồ tăng trưởng vốn (Snapshot & Growth Report kèm PNG Chart) |
| `/api/telegram/send-account-snapshot` | `POST` | Alias đồng bộ cho báo cáo toàn diện & biểu đồ tăng trưởng |
| `/api/telegram/test-chart` | `GET`/`POST` | Kiểm tra tính năng tạo ảnh chart và gửi qua Telegram |

### 3.3 Ví dụ Gửi Tín hiệu Giao dịch (`dispatch-signal`)

Gửi request bằng `curl` hoặc từ script automation:

```bash
curl -X POST http://localhost:3000/api/telegram/dispatch-signal \
  -H "Content-Type: application/json" \
  -d '{
    "symbol": "XAUUSD",
    "timeframe": "M15",
    "type": "BUY_LIMIT",
    "entry": 2385.00,
    "sl": 2378.00,
    "tp": 2405.00,
    "riskReward": "1:2.85",
    "reasoning": "HTF H1 Bullish Confluence + M15 NY AM Silver Bullet FVG Rejection."
  }'
```

Tin nhắn nhận được trên Telegram sẽ có format markdown đẹp mắt kèm icon trực quan và cảnh báo quản trị vốn.

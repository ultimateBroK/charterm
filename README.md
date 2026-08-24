<div align="center">

# 📊 Chart Lab — Research Desk
### Nền Tảng Nghiên Cứu Forex Chuyên Sâu · Multi-Provider AI (DeepSeek / OpenAI / Gemini)

<p align="center">
  <a href="./PLAN.md"><b>📋 Kế hoạch Triển khai</b></a> •
  <a href="./docs/README.md"><b>📚 Mục lục Tài liệu</b></a> •
  <a href="./docs/1-user-guide/overview.md"><b>📖 Hướng dẫn Sử dụng</b></a> •
  <a href="./docs/2-architecture/system-spec.md"><b>🏗️ Kiến trúc Hệ thống</b></a> •
  <a href="./docs/3-operations/branding-packaging.md"><b>🎨 Thương hiệu & Đóng gói</b></a>
</p>

---

</div>

**Research Desk** chuyên sâu cá nhân: Overview / Watchlist / Analyze / Backtest / Correlation / Calendar / Sessions / Forecast / MT5 / Academy / Blog / Zen / Canvas / Notebook + **AI Chat** (assistant-ui + Generative tool-ui + **Multi-Provider AI** — DeepSeek, OpenAI, Google Gemini, Custom — thinking **ON**, `reasoningEffort: max`).

---

## ⚡ Tech Stack

| Tầng | Công nghệ / Thư viện chính |
|:-----|:---------------------------|
| **Framework** | Next.js 16 (App Router) + React 19 + TypeScript 5.9 |
| **Package Manager** | **Bun** (JS/TS) + **Pixi** (Python scripts) |
| **Chat UI & Gen UI** | `@assistant-ui/react` + `@assistant-ui/react-ai-sdk` + AI SDK **v7** + `@tool-ui/*` |
| **AI Providers** | Multi-Provider: DeepSeek (`deepseek-v4-flash`), LM Studio (Local LLM), OpenAI (`gpt-4o-mini`), Google Gemini (`gemini-3.6-flash`), Custom Endpoints |
| **Charts & Flows** | Lightweight Charts 5, Recharts 3, `@xyflow/react` 12 (Canvas), Mermaid 11 |
| **Database** | Drizzle ORM + `node:sqlite` (SQLite persistence) |
| **Data Feeds** | Gate TradFi / Dukascopy (Forex OHLC), Forex Factory / FXEmpire (Calendar), Open-Meteo |
| **MT5 & Automation** | MT5 Webhooks, Live Ticks Bridge, Telegram Bot (`grammy`) Notification Suite |
| **OCR** | MinerU OCR — Tự động phân tích & đọc thông số lệnh từ ảnh đính kèm MT4/MT5 |
| **Styling & Effects** | Tailwind CSS 4 + Liquid Glass tokens + Framer Motion + OGL WebGL |

---

## 🚀 Cài đặt & Khởi chạy

```bash
# 1. Cài đặt dependencies (Sử dụng Bun)
bun install

# 2. Tạo file cấu hình môi trường
cp .env.example .env.local

# Cấu hình API keys & bảo mật trong .env.local:
# DEEPSEEK_API_KEY=sk-...     (chính)
# LMSTUDIO_BASE_URL=http://127.0.0.1:1234/v1 (chạy local offline)
# LAN_ACCESS_PIN=...         (bảo vệ truy cập nhạy cảm qua mạng LAN)
# MT5_MCP_API_KEY=...        (khóa bảo mật MT5 MCP server)
# MT5_WEBHOOK_SECRET=...     (khóa xác thực webhook từ MT5 EA)
# OPENAI_API_KEY=sk-...       (tùy chọn / fallback)
# GEMINI_API_KEY=...         (tùy chọn / fallback)
# TELEGRAM_BOT_TOKEN=...     (tùy chọn - Telegram alert)
# TELEGRAM_CHAT_ID=...       (tùy chọn - Telegram alert)

# 3. Chạy server phát triển
bun dev
```

Mở trình duyệt tại [http://localhost:3000](http://localhost:3000) để vào **Overview Desk**.  
Chat trực tiếp: [http://localhost:3000/chat](http://localhost:3000/chat).

---

## 🧭 Danh mục Desk Routes

| Đường dẫn | Tên phân hệ | Mô tả & Chức năng chính |
|:----------|:------------|:-------------------------|
| `/` | **Overview** | Hero XAUUSD, Session pulse 24h, Market board, Status rail & Lịch tin vắn |
| `/watchlist` | **Watchlist** | Bảng tỷ giá đa cặp tiền (H1), tùy chỉnh danh sách & lưu cấu hình SQLite |
| `/analyze` | **Analyze** | Biểu đồ TradingChart + Presets (Clean / Trend / SMC) + AI Educational Signal Card |
| `/backtest` | **Backtest** | Kiểm thử chiến lược giao dịch tự động, báo cáo Winrate & Profit Factor |
| `/correlation` | **Correlation** | Ma trận hệ số tương quan log-return Pearson giữa 2–6 cặp tiền |
| `/calendar` | **Calendar** | Lịch kinh tế tài chính — Sự kiện thực tế / Dự báo / Kỳ trước & bộ lọc tác động |
| `/sessions` | **Sessions** | Đồng hồ kép UTC/UTC+7, phiên Forex (UTC), ICT Killzones (NY DST) & Silver Bullet |
| `/forecast` | **Forecast** | Dự báo xu hướng giá đa khung thời gian & phân tích kịch bản kỹ thuật |
| `/mt5` | **MT5 Live** | Theo dõi tài khoản MT5, bảng lệnh mở, lịch sử giao dịch và kết nối Webhook |
| `/academy` | **Academy** | Thư viện khóa học & cẩm nang đào tạo kỹ năng phân tích kỹ thuật / SMC |
| `/blog` | **Blog** | Chuyên trang bài viết khảo cứu vĩ mô, trực quan hóa biểu đồ Evil Charts, phân tích thể chế & tâm lý |
| `/zen` | **Zen Garden** | Trạng thái thiền định, âm thanh thư giãn, đồng hồ Pomodoro & bài tập thở |
| `/mirrors-edge` | **Mirror's Edge** | Giao diện Cyberpunk high-adrenaline aesthetic dashboard độc đáo |
| `/canvas` | **Canvas** | Sơ đồ tư duy & Canvas nghiên cứu luồng giao dịch dạng node kéo thả |
| `/notebook` | **Notebook** | Sổ tay ghi chép Markdown & nghiên cứu chiến lược cá nhân |
| `/chat` | **AI Chat** | Trợ lý phân tích thông minh, hỗ trợ 16 tools chuyên sâu & đọc ảnh MinerU OCR |

---

## 🛠️ Danh mục 16 AI Tools (`lib/tools/`)

| # | Tool | UI Component | Chức năng & Nguồn dữ liệu |
|---|:-----|:-------------|:--------------------------|
| 1 | `analyze_forex` | Candle + Snapshot + Levels | Truy vấn OHLC, EMA 21/34/89, Fib Auto Pivots, Cản S/R AIO |
| 2 | `compare_forex` | Normalized Chart | So sánh tương quan giá chuẩn hóa base 100 giữa 2–4 cặp tiền |
| 3 | `economic_calendar` | Calendar Panel | Lịch tin Forex Factory / FXEmpire (scopes: today/tomorrow/next_24h/upcoming_high) |
| 4 | `forex_session` | Session Panel | Phiên giao dịch UTC, ICT Killzones (NY) & Silver Bullet windows |
| 5 | `forex_smc` | SMC Panel | Nhận diện FVG, Order Block, BOS/CHOCH, Liquidity, Premium/Discount + OTE |
| 6 | `forex_full` | SMC + Session + Calendar | Phân tích One-shot ICT toàn diện chạy song song đa module |
| 7 | `forex_correlation` | Correlation Matrix | Ma trận tương quan Pearson log-returns căn chỉnh timestamp |
| 8 | `forex_web_analysis` | News Card | Cào & phân tích 13 cổng tin tức chuyên gia + 7 kênh hot news thị trường |
| 9 | `calculate_position_size` | Position Size Card | Tính toán khối lượng vào lệnh (lot size) theo mức chịu rủi ro vốn (%) |
| 10 | `evaluate_plan` | Plan Evaluator Card | Đánh giá tính khả thi, điểm vào lệnh, RR và rủi ro của kế hoạch trading |
| 11 | `export_trade_journal` | Journal Card | Trích xuất nhật ký giao dịch và lịch sử lệnh ra định dạng Markdown/JSON |
| 12 | `forex_forecast` | Forecast Card | Dự báo kịch bản biến động giá theo phân kỳ và cấu trúc thị trường |
| 13 | `get_risk_exposure` | Risk Exposure Card | Đo lường và cảnh báo tổng mức độ rủi ro của toàn bộ vị thế đang mở |
| 14 | `get_trade_analytics` | Analytics Card | Báo cáo phân tích chuyên sâu hiệu suất giao dịch và hành vi giao dịch |
| 15 | `show_plan` | Plan Card | Hiển thị luồng thực thi kế hoạch trước khi chạy các tác vụ phức hợp |
| 16 | `get_weather` | WeatherWidget | Tra cứu thông tin thời tiết địa phương qua Open-Meteo API |

---

## 🤖 Telegram Bot Automation & MT5 Webhooks

Hệ thống cung cấp sẵn bộ API webhook và tự động hóa với Telegram:
- **MT5 Webhook (`/api/mt5/webhook`):** Tiếp nhận dữ liệu vị thế, balance, equity trực tiếp từ MetaTrader 5 EA.
- **Telegram Dispatch Signal (`/api/telegram/dispatch-signal`):** Gửi tín hiệu phân tích kèm biểu đồ và mốc giá SL/TP lên kênh Telegram.
- **Telegram Snapshot & Growth (`/api/telegram/send-account-growth`):** Gửi báo cáo toàn diện tài khoản MT5 (Snapshot) kết hợp ảnh biểu đồ tăng trưởng vốn (Growth Chart) định kỳ.

👉 *Chi tiết xem tại:* [Hướng dẫn MT5 & Telegram](./docs/1-user-guide/mt5-telegram.md).

---

## 🌿 Zen Garden & Trading Wellness

Giao diện `/zen` hỗ trợ quản trị cảm xúc và tâm lý trader:
- **Focus Timer:** Đồng hồ Pomodoro tập trung phân tích, hạn chế over-trading.
- **Soundscape:** 6 âm thanh tự nhiên chất lượng cao (mưa rào, sóng biển, rừng thông, quán cà phê...).
- **4-7-8 Breathing:** Bài tập hít thở khoa học giúp ổn định nhịp tim và giữ kỷ luật giao dịch.

👉 *Chi tiết xem tại:* [Hướng dẫn Zen Garden & Wellness](./docs/1-user-guide/zen-wellness.md).

---

## 📜 Các Lệnh Scripts Thường Dùng

### Phát triển & Kiểm thử (Bun)
```bash
bun dev              # Chạy dev server Next.js
bun run build        # Build production bundle
bun run typecheck    # Kiểm tra TypeScript toàn bộ dự án
bun run test         # Chạy toàn bộ unit & integration tests
bun run test:forex   # Chạy test suite riêng cho domain Forex
bun run test:gate    # Kiểm tra kết nối Gate TradFi data feed
bun run db:clean     # Reset SQLite database & seed lại dữ liệu mặc định
bun run db:generate  # Tạo migration Drizzle ORM
bun run db:studio    # Mở Drizzle Studio trực quan trên web
bun run seed:forex   # Nạp dữ liệu lịch sử nến mẫu
```

### Đóng gói & Branding
```bash
bun run package:brand  # Xem danh sách 6 logo/brand presets có sẵn
bun run package:check  # Kiểm tra chuẩn hóa code, model & brand hygiene
bun run package:dist   # Build gói phân phối production + metadata
```

### Python Scripts & Pipelines (Pixi Environment)
```bash
pixi run fetch-news    # Chạy script cào tin tức thị trường tự động (scripts/fetch_forex_news.py)
pixi run mineru-server # Khởi chạy MinerU OCR server cổng 8020
pixi run scrape        # Chạy script cào & xử lý bài viết Substack (scripts/scrape_article.py)
# Hoặc truyền URL trực tiếp:
pixi run python scripts/scrape_article.py https://viettalk.substack.com/p/<slug>
```

### Docker Container
```bash
docker build -t chat-lab:local .
docker run --rm -p 3000:3000 --env-file .env.local chat-lab:local
```

---

## 📚 Hệ thống Tài liệu

| Phân loại | Tài liệu | Nội dung tóm tắt |
|:----------|:---------|:-----------------|
| **Tổng quan** | [docs/README.md](./docs/README.md) | Sơ đồ và cây thư mục toàn bộ tài liệu |
| **Người dùng** | [docs/1-user-guide/overview.md](./docs/1-user-guide/overview.md) | Hướng dẫn thao tác chi tiết từng trang Desk & Blog Space |
| **Người dùng** | [docs/1-user-guide/mt5-telegram.md](./docs/1-user-guide/mt5-telegram.md) | Cấu hình MT5 Webhook & Telegram Bot Alerts |
| **Người dùng** | [docs/1-user-guide/zen-wellness.md](./docs/1-user-guide/zen-wellness.md) | Hướng dẫn quản trị tâm lý giao dịch & Zen Garden |
| **Người dùng** | [docs/1-user-guide/prompts.md](./docs/1-user-guide/prompts.md) | Công thức đặt câu hỏi & kho prompt mẫu |
| **Người dùng** | [docs/1-user-guide/concepts.md](./docs/1-user-guide/concepts.md) | Giải thích các thuật ngữ ICT, Killzone, OTE, Fib |
| **Kiến trúc** | [docs/2-architecture/system-spec.md](./docs/2-architecture/system-spec.md) | Phân tầng kiến trúc, Content Pipeline & Hydration rules |
| **Kiến trúc** | [docs/2-architecture/tools-api.md](./docs/2-architecture/tools-api.md) | Zod Schema 16 AI tools & 20+ REST APIs |
| **Kiến trúc** | [docs/2-architecture/database.md](./docs/2-architecture/database.md) | Chi tiết Drizzle ORM SQLite & Key-Value persistence |
| **Vận hành** | [docs/3-operations/workflows.md](./docs/3-operations/workflows.md) | Các chuỗi tác vụ A–K & Anti-patterns |
| **Vận hành** | [docs/3-operations/branding-packaging.md](./docs/3-operations/branding-packaging.md) | 6 Brand presets, Pixi tasks & Packaging |

---

> ⚠️ **Tuyên bố miễn trừ trách nhiệm:** Toàn bộ công cụ và thông tin phân tích được sinh ra chỉ nhằm mục đích nghiên cứu, học tập và hỗ trợ góc nhìn kỹ thuật cá nhân. Đây hoàn toàn **không phải lời khuyên đầu tư tài chính**.

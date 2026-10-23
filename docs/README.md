<div align="center">

# 📚 Hệ Thống Tài Liệu: Chart Lab · Research Desk
### Trung Tâm Kiến Trúc, Hướng Dẫn Vận Hành & Hợp Đồng Kỹ Thuật

<p align="center">
  <a href="../README.md"><b>🏠 Trang chủ</b></a> •
  <a href="../PLAN.md"><b>📋 Kế hoạch</b></a> •
  <a href="./1-user-guide/overview.md"><b>📖 Hướng dẫn Sử dụng</b></a> •
  <a href="./2-architecture/system-spec.md"><b>🏗️ Kiến trúc</b></a>
</p>

---

</div>

Bộ tài liệu được tổ chức theo các nhóm đối tượng và chuyên đề:

```
docs/
├── 1-user-guide/              # 👤 Dành cho Người dùng / Trader
│   ├── overview.md            # Hướng dẫn sử dụng giao diện Research Desk (14+ trang) & Khảo Cứu Blog
│   ├── mt5-telegram.md        # Hướng dẫn kết nối MT5 Webhook & Cấu hình Telegram Alerts
│   ├── zen-wellness.md        # Hướng dẫn Zen Garden, Focus Timer & Quản trị cảm xúc
│   ├── prompts.md             # Thư viện Prompt & Công thức đặt câu hỏi AI
│   └── concepts.md            # Giải thích thuật ngữ Forex & ICT (SMC, Killzone, Fib...)
│
├── 2-architecture/            # 🏗️ Dành cho Developer & Contributor
│   ├── system-spec.md         # Đặc tả kiến trúc, Layout Shell, Liquid Glass, Blog Shell & Content Pipeline
│   ├── tools-api.md           # Hợp đồng 17 AI tools, REST Desk APIs, MT5 & Telegram Endpoints
│   └── database.md            # SQLite + Drizzle ORM Schema, Key-Value store & Migration
│
└── 3-operations/              # 🚀 Dành cho Vận hành & Đóng gói
    ├── workflows.md           # Pipeline phối hợp tools (A–K), Substack ingestion & Anti-patterns
    └── branding-packaging.md  # Brand presets, CLI scripts (Bun), Pixi environment & Docker
```

### Chuyên đề Giao dịch & Thiết kế (đặt trong `docs/trading-guide/`)

```
docs/trading-guide/
├── prop-firm-playbook-2026.md       # 📕 Bản đồ 4 quỹ prop firm: sản phẩm, luật, drawdown, sizing
├── prop-firm-playbook-2026.html     #   bản đọc một-file (font nhúng, mở offline)
├── price-action-playbook-2026.md    # 📗 Cẩm nang Price Action: nến, cấu trúc, vùng giá, chờ lệnh
├── price-action-playbook-2026.html  #   bản đọc một-file, sinh từ file .md cùng tên
├── vest-markets-guide-2026.md       # 📘 Toàn tập Vest Markets: perp, cross margin, funding, Vest Capital
└── vest-markets-guide-2026.html     #   bản đọc một-file, sinh từ file .md bằng scripts/build_vest_guide_page.py
```

---

## 📑 Mục lục Chi tiết

### 1. Hướng dẫn Người dùng (User Guide)
- **[HDSD Research Desk & Khảo Cứu Blog](./1-user-guide/overview.md)** — Chi tiết các trang Desk (Overview, Watchlist, Analyze, Backtest, Correlation, Calendar, Sessions, MT5, Academy, Blog, Zen), tùy chỉnh Theme, Data Source, Fib Auto Pivots và bộ đọc bài viết trực quan.
- **[MT5 Webhook & Telegram Bot](./1-user-guide/mt5-telegram.md)** — Hướng dẫn kết nối Expert Advisor MT5 với hệ thống, kích hoạt live ticks và cấu hình thông báo, bắn tín hiệu qua Telegram.
- **[Zen Garden & Trading Wellness](./1-user-guide/zen-wellness.md)** — Quản lý tâm lý giao dịch, kích hoạt đồng hồ tập trung Pomodoro, âm thanh thư giãn và các bài tập thở điều hòa nhịp tim.
- **[Thư viện Prompt & Hướng dẫn hỏi AI](./1-user-guide/prompts.md)** — Công thức câu hỏi 4 mảnh và bộ prompt mẫu copy-paste theo từng tình huống (TA, ICT, Quản trị vốn, Đánh giá kế hoạch, Tin tức, So sánh).
- **[Thuật ngữ & Khái niệm Forex/ICT](./1-user-guide/concepts.md)** — Giải thích các khái niệm SMC (PD, FVG, OB, Liquidity), Timing (Killzones NY, Silver Bullet) và nguyên lý vùng giá (Pattern S/R, Fib Pivot).

### 2. Kiến trúc & Kỹ thuật (Architecture)
- **[Đặc tả Kiến trúc & Giao diện](./2-architecture/system-spec.md)** — Sơ đồ kiến trúc phân lớp, Dual-Theme palette (`globals.css`), hệ thống hiệu ứng Liquid Glass, Blog Article Shell, Content Pipeline, PWA Offline Service Worker và Quy chuẩn Hydration Safety (`useIsMounted`).
- **[Hợp đồng Tools & Desk REST APIs](./2-architecture/tools-api.md)** — Zod Schema của 16 AI tools (`analyze_forex`, `forex_smc`, `calculate_position_size`, `evaluate_plan`, `export_trade_journal`...), 20+ REST APIs `/api/desk/*`, `/api/mt5/*`, `/api/telegram/*` và System Prompt rules.
- **[Quản lý Database & Drizzle ORM Schema](./2-architecture/database.md)** — Cấu trúc các bảng SQLite Drizzle ORM (`user_preferences`, `watchlist_items`, `chat_sessions`, `chat_messages`, `trade_memories`, `kv`) và các lệnh seed/clean.

### 3. Vận hành & Đóng gói (Operations)
- **[Quy trình Phối hợp Tools & Content Ingestion (Workflows)](./3-operations/workflows.md)** — Các chuỗi Pipeline A–K (phân tích Top-down, đánh giá rủi ro, xuất nhật ký, bắn tín hiệu Telegram, cào & xuất bản Substack), mẫu cấu trúc câu trả lời tiêu chuẩn và các Anti-patterns cần tránh.
- **[Brand, Packaging & Môi trường](./3-operations/branding-packaging.md)** — 6 Brand presets (`chat-lab`, `fx-desk`...), các lệnh CLI `package-product.mts`, quản lý môi trường Python Pixi (`pixi.toml`) và Docker containerization.

### 4. Chuyên đề & Playbook Giao dịch
- **[Cẩm nang Price Action 2026](./trading-guide/price-action-playbook-2026.md)** — 14 chương: giải phẫu cây nến, cấu trúc thị trường (BOS/CHoCH/MSS), vùng giá & thanh khoản (FVG/OB/BSL/SSL), killzone theo giờ Việt Nam, bộ 6 setup cốt lõi, ba cách vào lệnh, stop & sizing XAUUSD theo bảng số, chương kiên nhẫn canh lệnh (checklist A+ 9 điểm, luật nhịp giao dịch, chỉ số đo sự kiên nhẫn), SOP trước–trong–sau phiên, ví dụ XAUUSD có số cụ thể, nhật ký & kiểm chứng. Bản đọc trực quan (animation, sơ đồ nến, thanh thời gian killzone): **[price-action-playbook-2026.html](./trading-guide/price-action-playbook-2026.html)** — sinh tự động từ file `.md` bằng `scripts/build_price_action_page.py`.
- **[Bản đồ 4 Quỹ Prop Firm 2026](./trading-guide/prop-firm-playbook-2026.md)** — So sánh sản phẩm, luật drawdown, consistency rule và giá của 4 quỹ, kèm công thức sizing và bản đọc HTML.
- **[Cẩm nang Vest Markets 2026](./trading-guide/vest-markets-guide-2026.md)** — 15 chương + 3 phụ lục dựng từ 24 trang docs chính thức và 63 câu FAQ: mô hình cross margin, đòn bẩy từng thị trường, công thức funding có ví dụ số, hai con đường Vest Capital (bảng giá 12 tổ hợp + 4 size Instant), cơ chế MDD static / DLL reset 20:00 ET, claim → withdraw 2 bước, luật chơi, và chương rủi ro nêu rõ phần "mọi tài khoản là mô phỏng" trong Prop ToS cùng lịch sử sự cố giá. Bản đọc trực quan (gantt giờ giao dịch, thước hai sàn rủi ro, 2 máy tính DLL/size, FAQ lọc theo nhóm): **[vest-markets-guide-2026.html](./trading-guide/vest-markets-guide-2026.html)** — sinh tự động từ file `.md` bằng `scripts/build_vest_guide_page.py`.



---


## 🛠️ Lệnh Cài đặt & Chạy Nhanh

```bash
bun install
cp .env.example .env.local
bun dev
```

Setup tổng quan: [README.md](../README.md) · Lộ trình triển khai: [PLAN.md](../PLAN.md)

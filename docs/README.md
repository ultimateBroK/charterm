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
│   ├── overview.md            # Hướng dẫn sử dụng 4 Hubs cốt lõi (Terminal, Macro, Portfolio, Chat) & Playbooks
│   ├── mt5-telegram.md        # Hướng dẫn MT5 Native MCP (cổng 22345–22350), Risk Guard & Telegram Alerts
│   ├── zen-wellness.md        # Hướng dẫn ADHD Performance HUD, Quản trị kỷ luật & Tâm lý giao dịch
│   ├── prompts.md             # Thư viện Prompt & Công thức đặt câu hỏi cho 16 AI Tools
│   └── concepts.md            # Giải thích thuật ngữ Forex, ICT, Lịch thị trường & 3 chế độ ngắt cuối tuần
│
├── 2-architecture/            # 🏗️ Dành cho Developer & Contributor
│   ├── system-spec.md         # Đặc tả kiến trúc AuroraChart WebGL2 (Canvas 2D fallback), Streaming & Market Schedule
│   ├── tools-api.md           # Hợp đồng 16 AI tools, REST Desk APIs, MT5 Native MCP & Telegram Suite
│   └── database.md            # Kiến trúc Dual SQLite: Drizzle ORM (chat-lab) + WAL Dedicated Candle DB
│
└── 3-operations/              # 🚀 Dành cho Vận hành & Đóng gói
    ├── workflows.md           # Pipeline phối hợp tools, kiểm thử MT5 MCP, Telegram alerting & Anti-patterns
    └── branding-packaging.md  # Brand presets, Pixi tasks, Playbook HTML offline builds & Docker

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
- **[HDSD 4 Hubs Research Desk & Playbooks](./1-user-guide/overview.md)** — Chi tiết 4 phân hệ chính (Trading Terminal `/`, Macro & Intelligence `/macro`, Portfolio & Quant `/portfolio`, AI Copilot `/chat`), tùy biến nến & chỉ báo (Clean / Trend / SMC), Fib Auto Pivots, ADHD HUD và các cẩm nang trading chuyên sâu.
- **[MT5 Native MCP & Telegram Bot](./1-user-guide/mt5-telegram.md)** — Hướng dẫn kết nối MT5 Native MCP Client (ports 22345–22350), thiết lập quy tắc Prop Firm Reset Guard (Goat, FTMO, The5ers, E8), nhận cảnh báo Soft Pause/Hard Breach và bắn tín hiệu Telegram.
- **[Kỷ Luật Giao Dịch & ADHD HUD](./1-user-guide/zen-wellness.md)** — Quản lý tâm lý giao dịch, kích hoạt bảng chỉ số ADHD Performance HUD trực tiếp trên Canvas, kiểm soát overtrading và bảo vệ an toàn vốn.
- **[Thư viện Prompt & Hướng dẫn hỏi AI](./1-user-guide/prompts.md)** — Công thức câu hỏi 4 mảnh và bộ prompt mẫu copy-paste cho 16 AI tools (TA, ICT, Quản trị vốn, Đánh giá kế hoạch, Tin tức, So sánh, Trade Memory).
- **[Thuật ngữ & Khái niệm Forex/ICT](./1-user-guide/concepts.md)** — Giải thích các khái niệm SMC (PD, FVG, OB, Liquidity), Lịch thị trường (Market Schedule), 3 chế độ ngắt cuối tuần (Weekend Breaks), phiên CME và nguyên lý vùng giá (Pattern S/R, Fib Pivot).

### 2. Kiến trúc & Kỹ thuật (Architecture)
- **[Đặc tả Kiến trúc & Giao diện](./2-architecture/system-spec.md)** — Phân tầng TanStack Start (Rsbuild) + React 19, Động cơ biểu đồ Aurora Institutional (WebGL2 GPU shader & Canvas 2D fallback), Hạ tầng streaming đa tầng (`MarketFeedHub` + SSE), Symbol Market Schedule và AMOLED Obsidian design tokens.
- **[Hợp đồng Tools & Desk REST APIs](./2-architecture/tools-api.md)** — Zod Schema của 16 AI tools (`analyze_forex`, `forex_smc`, `calculate_position_size`, `evaluate_plan`, `trade_memory`...), 25+ REST APIs `/api/desk/*`, `/api/mt5/*`, `/api/telegram/*` và System Prompt rules.
- **[Quản lý Database & Kiến trúc Dual SQLite](./2-architecture/database.md)** — Cấu trúc 2 cơ sở dữ liệu SQLite độc lập: Main App DB (`data/chat-lab.sqlite` qua Drizzle ORM) và Dedicated Candle DB (`data/market-history.sqlite` chế độ WAL) cùng các lệnh seed/clean.

### 3. Vận hành & Đóng gói (Operations)
- **[Quy trình Phối hợp Tools & Workflows](./3-operations/workflows.md)** — Các chuỗi Pipeline tác vụ AI tools, kiểm thử MT5 MCP, tự động hóa Telegram (kèm ảnh Sharp chart), quy trình tạo playbook HTML offline và các Anti-patterns cần tránh.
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

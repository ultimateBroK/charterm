# Tài Liệu Đặc Tả: Cải Tổ Kiến Trúc Layout Dashboard

- **Ngày khởi tạo:** 17-10-2026
- **Trạng thái:** Dự thảo đánh giá (Review Draft)
- **Tập tin prototype trực quan:** [`public/prototypes/layout-showcase.html`](file:///home/ultimatebrok/Projects/chat-test/public/prototypes/layout-showcase.html)

---

## 1. Bối cảnh & Vấn đề hiện tại

### 1.1 Hiện trạng
- Layout hiện tại của [`UnifiedTerminalPage`](file:///home/ultimatebrok/Projects/chat-test/components/terminal/unified-terminal-page.tsx) và [`DashboardShell`](file:///home/ultimatebrok/Projects/chat-test/components/layout/dashboard-shell.tsx) xếp các khối theo dạng **cuộn dọc dài (Vertical Stack)**:
  - Header (`PageHeader` + `AnalyzeHero`)
  - Biểu đồ nến (`TradingChart` cố định 540px)
  - Thẻ tín hiệu AI (`AiSignalCard`)
  - Lịch sử dự báo (`AiPredictionHistory`)
  - Thẻ chi tiết SMC 3 tab (`AnalysisDetail`)
  - Khung dự báo xu hướng AI (`ForecastPageComponent`)
- Cột bên trái (`WatchlistSidebar`) có độ rộng cố định `w-72` (288px) nhưng chỉ hiển thị khi bật toggle; khi tắt thì biểu đồ phình ngang quá rộng trong khi các thông tin phân tích quan trọng vẫn nằm tít phía dưới.

### 1.2 Nhược điểm chính
1. **Lãng phí không gian hiển thị:** Trên màn hình 1080p, 2K hoặc Ultra-wide (2560px), hơn 40% diện tích hai bên và phía dưới bị bỏ trống hoặc buộc người dùng phải cuộn chuột liên tục.
2. **Mất dấu biến động giá:** Khi người dùng cuộn xuống đọc phân tích AI hoặc cấu trúc Order Block / FVG, biểu đồ giá bị trôi khỏi màn hình.
3. **Chưa đạt chuẩn Institutional Terminal:** Các nền tảng tài chính cao cấp (Bloomberg Terminal, TradingView Pro, Thinkorswim) luôn ưu tiên **Zero-Scroll Viewport** (tất cả chỉ số nằm trọn trong 1 màn hình `100vh`).

---

## 2. Mục tiêu thiết kế mới

1. **Tận dụng 100% diện tích màn hình:** Không có khoảng trống chết, layout thích ứng theo chiều ngang và dọc.
2. **Fancy & Institutional Aesthetics:** Giao diện tối sang trọng (Obsidian / Emerald / Cyber Slate), viền kính mỏng (`border: rgba(255,255,255,0.08)`), font monospace số chuẩn tài chính (`JetBrains Mono`).
3. **Phân tách luồng thông tin khoa học:**
   - **Luồng 1 (Thị trường):** Bảng giá, biến động 24h, phiên giao dịch ICT.
   - **Luồng 2 (Hành động giá trung tâm):** Biểu đồ nến, công cụ vẽ và SMC Overlays.
   - **Luồng 3 (Trí tuệ nhân tạo):** Tín hiệu xác suất, giải thích SMC lý do vào lệnh.
   - **Luồng 4 (Thực thi & Quản trị):** Vị thế mở MT5, nhật ký giao dịch, đòn bẩy.

---

## 3. Ba Hướng Kiến Trúc Layout (Đã có Prototype HTML/CSS)

### Hướng 1: Institutional 3-Column Workstation (Khuyến nghị cao nhất)
* **Khung nhìn:** Cố định `100vh` (không cuộn trang chính).
* **Cột trái (18% - 280px):** Watchlist đa cặp tiền, tích hợp thanh tìm kiếm và nút thu gọn thành thanh icon 48px.
* **Cột giữa (57% - Linh hoạt):** Biểu đồ nến SMC chiếm trọn chiều cao, thanh chọn Timeframe (M1 - D1) và nút toggle chỉ báo gắn dính ở đỉnh biểu đồ.
* **Cột phải (25% - 340px):**
  - Card tín hiệu AI (Setup Buy/Sell, Entry, Stoploss, Take Profit, R:R).
  - Ma trận SMC (Order Block, FVG, BSL, SSL, Multi-TF Bias).
* **Bottom Panel (Dock 110px có thể co giãn):**
  - Quản lý lệnh MT5 trực tiếp, số dư Live, nút dời SL hòa vốn.

### Hướng 2: Modular Bento Cockpit
* **Cấu trúc:** Lưới CSS Grid 12 cột tự động co giãn.
* **Ưu điểm:** Bố cục hiện đại, dạng ô thẻ kính (Glassmorphism), trực quan hóa cao.
* **Phù hợp:** Người dùng thích xem dashboard tổng quan, nhiều widget bổ trợ (Lịch kinh tế, Radar phiên, Quản lý rủi ro quỹ Prop Firm).

### Hướng 3: Dual-Engine Split (65% Tech / 35% AI Desk)
* **Cấu trúc:** Chia đôi màn hình 65% - 35%.
* **Ưu điểm:** Khai thác tối đa thế mạnh AI Copilot (DeepSeek reasoning). Người dùng vừa soi biểu đồ vừa chat trực tiếp với AI để hỏi setup mà không cần mở drawer che khuất màn hình.

---

## 4. Kế hoạch di chuyển kỹ thuật (Technical Migration)

1. **Giai đoạn 1:** Dựng component khung [`InstitutionalWorkstation`](file:///home/ultimatebrok/Projects/chat-test/components/terminal/institutional-workstation.tsx) dựa trên Concept 1.
2. **Giai đoạn 2:** Tái cấu trúc [`AnalyzePage`](file:///home/ultimatebrok/Projects/chat-test/components/desk/analyze-page.tsx) để tách rời 3 cụm: Chart Canvas, AI Sidebar, và Bottom Execution Dock.
3. **Giai đoạn 3:** Thêm toggle chuyển đổi linh hoạt giữa giao diện "Classic (Cuộn dọc)" và "Pro Terminal (3 Cột 100vh)" trong Settings để người dùng chọn theo thói quen.

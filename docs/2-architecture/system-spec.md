# Đặc tả Kiến trúc & Giao diện Hệ thống

Tài liệu kỹ thuật tổng quan về kiến trúc phần mềm, động cơ đồ họa biểu đồ, hạ tầng streaming dữ liệu, lịch thị trường và design tokens của **Chart Lab — Research Desk**.

---

## 1. Tổng quan Kiến trúc Đa Tầng

Dự án được xây dựng trên nền tảng **TanStack Start (Rsbuild / Rspack) + React 19 + TypeScript 5.9 + Bun runtime**, áp dụng mô hình phân tách độc lập giữa **Desk REST APIs** (phục vụ dữ liệu tài chính không qua LLM), **Dual Charting Engine** (WebGL2 & Canvas), **Vela Bar Replay & Interactive Drawings**, **Rust FFI SMC Acceleration**, **Hạ tầng Streaming Đa Tầng** (`MarketFeedHub` + SSE), **MT5 Native MCP Bridge**, **Behavioral Bias Engine** và **AI Copilot Workspace** (Assistant-UI + Generative Tool-UI + 17 Tools + PtcRunner):

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│ Browser Client (Responsive Workstation · AMOLED Obsidian Tokens · Dual Clock UTC/UTC+7) │
│ ├─ Core Hubs (4): Terminal (/) · Macro (/macro) · Portfolio (/portfolio) · Chat (/chat) │
│ │   GET /api/desk/*     → lib/desk → lib/forex & Rust FFI Core (crates/chartlab_core)   │
│ │   SSE /api/desk/candle-stream → useCandleStream (rAF micro-batching)                  │
│ │   POST /api/desk/signals/* → Signal Reconciler & No-Repaint Anchor Storage            │
│ │   POST /api/mt5/*     → MT5 MCP Client & Risk Guard Storage                           │
│ │   POST /api/telegram/* → Telegram Alerting & Sharp Chart Rendering                    │
│ └─ Charting: Aurora Institutional Engine (Instanced WebGL2) + Lightweight Charts 5      │
│    ├─ Vela Bar Replay (No-Lookahead historical tape reading)                            │
│    ├─ Interactive Drawing Tools (Magnet snap OHLC, Trendline, FVG Box, Fib Retracement) │
│    └─ Zero-Obstruction Strategy Dock (6 Setups · 3 Execution Models · 9-Point Scorecard)│
└────────────────────────────────────────────┬────────────────────────────────────────────┘
                                             │ POST /api/chat
┌────────────────────────────────────────────▼────────────────────────────────────────────┐
│ TanStack Start API Route Multiplexer (src/routes/api.$.ts → app/api/chat/route.ts)      │
│ Provider Router: DeepSeek (deepseek-chat / deepseek-reasoner) | LM Studio (local)       │
│ AI Workflow: PtcRunner (Plan-Then-Commit) · Task DAG · Grounding Gate · Swarm Committee │
│ Message Sanitizer + Dynamic Context Injection + MT5 DST Time Offset                     │
│                                                                                         │
│ 17 AI Tools Suite (lib/tools/*.ts):                                                     │
│ ├─ Market & TA: analyze_forex, compare_forex, forex_correlation, forex_interpret        │
│ ├─ Timing & ICT: forex_session, forex_smc, forex_full, economic_calendar                │
│ ├─ News & Planning: forex_web_analysis, show_plan, evaluate_plan, batch_scan_workflow   │
│ └─ Risk & Memory: calculate_position_size, get_risk_exposure, get_trade_analytics,       │
│                   export_trade_journal, trade_memory                                    │
└──────────────────────┬─────────────────────────────┬───────────────────┬────────────────┘
                       │                             │                   │
         MarketFeedHub 3-Tier Streaming       Forex Factory / FXEmpire  MT5 Native MCP
     (MT5 MCP ➔ Gate WS ➔ Gate REST)          Web Portals Ingestion     (JSON-RPC :22345)
     SMC Acceleration: Rust FFI (<0.2ms) ➔ TS In-Memory (~1ms) ➔ Python Subprocess (~600ms)
```

---

## 2. Phân lớp Thành phần (Architectural Layers)

| Lớp (Layer) | Thư mục / File chính | Trách nhiệm kỹ thuật |
|:------------|:---------------------|:---------------------|
| **Core Routes** | `src/routes/*` | Cấu hình định tuyến TanStack Router: 4 Hubs (`_desk.index.tsx`, `_desk.macro.tsx`, `_desk.portfolio.tsx` kèm subtab `?tab=shadow`, `_desk.chat*.tsx`), API Splat (`api.$.ts`) và Bảng chuyển hướng vĩnh viễn (`$.tsx`). |
| **Terminal Workstation** | `components/terminal/*`, `components/desk/*`, `components/panels/terminal-canvas/*` | Bàn làm việc hợp nhất gồm Biểu đồ, Vela Bar Replay, Interactive Drawing Tools, Zero-Obstruction Strategy Dock, Khay MT5 dưới đáy, `CommandPalette` (Ctrl+K), `AdhdPerformanceHud` và `DeskCard`. |
| **Aurora Institutional Chart Engine** | `components/charts/aurora/*` | Động cơ WebGL2 GPU instanced shader (`AuroraChart`) với chế độ Canvas 2D fallback chuẩn cho các lớp chỉ báo và nến. |
| **Rust FFI SMC Core** | `crates/chartlab_core`, `lib/forex/smc/` | Động cơ SMC viết bằng Rust (CDYLIB) qua Bun FFI dlopen, quét FVG/OB/Swings/BOS/CHOCH <0.2ms với 3 tầng fallback. |
| **Market Schedule** | `lib/forex/market-schedule.ts` | Lịch giao dịch theo từng lớp tài sản (Forex, Metals, Crypto, Indices), tính toán ngắt cuối tuần 3 chế độ và countdown đếm ngược. |
| **Streaming Hub** | `lib/forex/market-feed-hub.ts`, `lib/forex/gate-tradfi-ws.ts` | Server singleton điều phối luồng dữ liệu 3 tầng (MT5 MCP <5ms ➔ Gate TradFi WS ➔ Gate REST token-bucket). |
| **Desk REST & Signals** | `src/routes/api.$.ts`, `lib/desk/*` | 35 REST APIs phục vụ dữ liệu tài chính, nến lịch sử, lịch kinh tế, tín hiệu (`/api/desk/signals/*`), storage KV và SSE candle stream. |
| **Behavioral Bias Engine** | `lib/desk/behavioral-bias-engine.ts` | Động cơ phát hiện 6 thiên kiến tâm lý (EarlyExit, Revenge, FOMO...) và dựng đường cong vốn counterfactual cho `/portfolio?tab=shadow`. |
| **MT5 MCP & Guard** | `lib/mt5/mcp-client.ts`, `lib/mt5/prop-firm-reset.ts` | JSON-RPC HTTP Client kết nối MT5 Native MCP (cổng 22345–22350), tự động dò cổng, và engine tính toán drawdown reset quỹ prop firm. |
| **Telegram Suite** | `app/api/telegram/*`, `lib/telegram/*` | Điều hướng tín hiệu phân tích, báo cáo snapshot tài khoản, và vẽ biểu đồ PNG qua thư viện Sharp. |
| **Chat & AI Tools** | `app/api/chat/*`, `lib/tools/*`, `lib/ai/*` | StreamText AI SDK v7, 17 Zod Tools, AI Workflow (PtcRunner, Task DAG, Grounding Gate), prompt router và bộ nhớ giao dịch `trade_memory`. |
| **Dual Database** | `lib/db/*`, `lib/forex/candle-storage.ts` | 2 cơ sở dữ liệu SQLite độc lập: `data/chat-lab.sqlite` (`kv`, `trade_memories`, `trading_signals`) và `data/market-history.sqlite` (`historical_candles` WAL mode). |

---

## 3. Đặc tả Động cơ Biểu đồ Kép (Dual Charting Engine)

Hệ thống tích hợp hai động cơ biểu đồ phục vụ hai mục đích chuyên biệt:

### 3.1. AuroraChart WebGL2 GPU Engine (`components/charts/aurora/`)
Động cơ đồ họa hiệu năng cao viết bằng WebGL2 thuần túy, tối ưu hóa để hiển thị hàng trăm ngàn nến với tần số quét 60–120 FPS:
- **GPU Instanced Rendering:** Render toàn bộ thân nến (body), bấc nến (wick) và cột khối lượng (volume) chỉ trong một lệnh gọi vẽ duy nhất `gl.drawArraysInstanced()`, loại bỏ hoàn toàn chi phí CPU overhead.
- **Signed Distance Fields (SDF):** Shader sử dụng hàm khoảng cách có hướng `sdRoundedBox` trong fragment shader để bo góc nến mượt mà và khử răng cưa (anti-aliasing) dưới 1 pixel:
  ```glsl
  float sdRoundedBox(vec2 p, vec2 b, vec4 r) {
    r.xy = (p.x > 0.0) ? r.xy : r.zw;
    r.x  = (p.y > 0.0) ? r.x  : r.y;
    vec2 q = abs(p) - b + r.x;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r.x;
  }
  ```
- **Uniform Offsets & Frustum Culling:** Biến đổi tọa độ thời gian và giá thông qua các ma trận đồng nhất `uClipScale` và `uXTranslate`. Thuật toán culling tự động loại bỏ các nến nằm ngoài khung nhìn (viewport) trước khi nạp vào buffer.
- **Precision Floating-Point Safeguard:** WebGL thông thường chỉ hỗ trợ số thực 24-bit (`highp float`), dễ gây méo tọa độ khi xử lý epoch timestamps millisecond (> $1.7 \times 10^{12}$). AuroraChart giải quyết bằng cách lưu mốc thời gian trong mảng `Float64Array` (`CandleDataBuffer.times`) và truyền vào shader dưới dạng tọa độ tương đối so với gốc viewport $T_0$.
- **Zero-Allocation Candle Animator (`candle-animator.ts`):** Hoạt họa nến mới hình thành bằng hàm suy giảm hàm mũ (exponential decay) không cấp phát bộ nhớ rác (zero GC):
  $$\alpha = 1.0 - \exp(-k \cdot \Delta t)$$
  với hệ số tốc độ $k = 26.0$ và hệ số tiêu tán dao động (dissipation) $3.5$, giúp nến co giãn mượt mà theo từng tick giá mà không giật cục.

### 3.2. Lightweight Charts 5 Engine (`components/charts/trading-chart.tsx`)
Thư viện biểu đồ chuẩn công nghiệp phục vụ phân tích kỹ thuật sâu với hệ thống plugin mở rộng:
- **Custom Primitives (`components/charts/box-primitive.ts`):** Hiện thực interface `ISeriesPrimitive` để vẽ trực tiếp các khối vùng giá (Fair Value Gap, Order Block, Retracement Boxes) lên canvas 2D.
- **Thứ tự Phân tầng Hiển thị (Layered Z-Index):**
  1. *Layer 1 (Đáy):* Bands & Volatility Envelopes (Keltner Channels, ATR Volatility Envelopes — Tuân thủ Gate 6 Pure Price Action).
  2. *Layer 2:* Khối vùng phiên giao dịch (Asian, London, New York Session Boxes).
  3. *Layer 3:* Vùng SMC & Fibonacci (FVG, Order Blocks, OTE Retracement Boxes, Daily/Weekly Auto Pivots).
  4. *Layer 4:* Đường cấu trúc Swing & Zigzag Polylines (BOS, CHoCH, Market Structure Shifts).
  5. *Layer 5 (Đỉnh):* Mũi tên tín hiệu lệnh, điểm vào lệnh (Entry/SL/TP Markers) và nhãn giá hiện tại.
- **Cập nhật Nến $O(1)$:** Khi nhận tick giá thời gian thực từ SSE stream, biểu đồ chỉ gọi `series.update(lastBar)` thay vì nạp lại toàn bộ mảng dữ liệu, giữ CPU client dưới 2% khi nhận dữ liệu tần số cao.

### 3.3. Vela Bar Replay Engine (`components/panels/terminal-canvas/use-bar-replay.ts`)
Động cơ tua lại nến lịch sử không có lookahead bias phục vụ luyện đọc tape và backtest thủ công:
- **Nguyên tắc No-Lookahead Bias:** Nạp buffer toàn bộ nến lịch sử vào bộ nhớ cục bộ, chỉ hiển thị tập nến $[0..T_{\text{replay}}]$. Mọi tính toán cấu trúc (SMC, Swings, Pivots) chỉ được tính trên tập con nến nhìn thấy, ngăn chặn hoàn toàn rò rỉ dữ liệu tương lai.
- **Thanh điều khiển ReplayToolbar (`replay-toolbar.tsx`):** Cung cấp các thao tác Play/Pause, tua tiến từng nến (`Step Forward`), thanh trượt tiến độ thời gian (Scrubber Slider) và chuyển đổi tốc độ phát (0.5x, 1x, 2x, 5x, 10x).
- **Đồng bộ Đa Động cơ:** Đồng bộ trạng thái tua nến giữa Lightweight Charts và AuroraChart WebGL2 mà không cần re-fetch từ server.

### 3.4. Interactive Drawing Tools Engine (`components/panels/terminal-canvas/drawing-tools.ts`)
Hệ thống công cụ vẽ tương tác người dùng tích hợp trực tiếp trên bề mặt biểu đồ:
- **Chế độ Nam Châm Thông Minh (Magnet Mode):** Tự động bắt dính điểm vẽ (snap) vào các mốc giá cực trị của nến (High, Low, Open, Close) trong phạm vi bán kính pixel định sẵn.
- **Tập Công cụ Vẽ Đa dạng:**
  - `trendline` & `ray`: Đường xu hướng và tia phân tích cấu trúc.
  - `horizontal_line` & `horizontal_ray`: Mốc cản then chốt và đỉnh/đáy phiên.
  - `fvg_box` & `order_block`: Khối chữ nhật đánh dấu vùng mất cân bằng thanh khoản và khối lệnh SMC.
  - `fib_retracement`: Thước đo tỷ lệ Fibonacci (0.0, 0.5, 0.618, 0.705, 0.786, 1.0) với vùng OTE (Optimal Trade Entry) nổi bật.
  - `long_position` & `short_position`: Khung đo tỷ lệ R:R trực quan với vùng Entry, Stop Loss và Take Profit.
- **Chuyển đổi Primitive Tự động:** Các hình vẽ `UserDrawing` được chuyển đổi thành custom series primitives (`TradingBoxPrimitive`, `TradingPolylinePrimitive`, `TradingSegmentPrimitive`) vẽ mượt mà trên canvas.

### 3.5. Zero-Obstruction Strategy Dock & Signal Reconciler
Không gian tương tác chiến lược tinh gọn đặt nổi trên Canvas (`components/panels/terminal-canvas/strategy-dock.tsx`, `strategy-toolbar.tsx`, `strategy-header-popover.tsx`):
- **Bộ 6 Setups Price Action Cốt Lõi:** `trend_pullback`, `breakout_retest`, `liquidity_sweep_reversal`, `range_fade`, `false_breakout`, `smc_a_sequence`.
- **3 Execution Models:** `confirmation` (chờ nến đóng), `retest` (chạm biên POI), `limit_ce` (limit tại 50% Consequent Encroachment).
- **Neo Nến Đóng Cửa (`confirmed_bar_time`):** Tất cả tín hiệu chỉ được kích hoạt và lưu vết khi cây nến đã đóng hoàn toàn, chống repaint vĩnh viễn trên database và giao diện.
- **Signal Reconciler (`POST /api/desk/signals/reconcile`):** Cơ chế định kỳ hoặc theo tick nến đối chiếu giá hiện tại với các mốc Entry, TP1, TP2, SL để cập nhật trạng thái tín hiệu (`ACTIVE`, `TP1_HIT`, `TP2_HIT`, `SL_HIT`, `EXPIRED`) và tính toán PnL pips, realized R:R.
---

## 4. Lịch Thị Trường & Động Cơ Ngắt Cuối Tuần 3 Chế Độ (`lib/forex/market-schedule.ts`)

Khác với các nền tảng thông thường coi thị trường hoạt động 24/7 hoặc fix cứng giờ Forex, hệ thống xây dựng mô hình lịch giao dịch chuyên biệt theo từng lớp tài sản:

### 4.1. Phân loại Lớp Tài sản (Asset Classes)
- **`crypto` (BTCUSD, ETHUSD):** Giao dịch liên tục 24/7/365, không nghỉ ngày, không nghỉ cuối tuần, không ngày lễ.
- **`metals` (XAUUSD, XAGUSD):** Sàn CME/COMEX 23/5. Mở cửa Chủ Nhật 18:00 New York, đóng cửa Thứ Sáu 17:00 New York. Nghỉ bảo trì kỹ thuật hàng ngày 17:00–18:00 New York.
- **`forex` (EURUSD, GBPUSD, USDJPY...):** Thị trường liên ngân hàng 24/5. Mở cửa Chủ Nhật 17:00 New York, đóng cửa Thứ Sáu 17:00 New York.
- **`commodities` & `indices_us` (US30, NAS100, SPX500, USOIL):** Sàn CME Globex 23/5 kèm quãng nghỉ hàng ngày 17:00–18:00 New York.
- **`indices_eu` & `indices_asia`:** Khung giờ sàn sở tại (GER40 02:15–22:00 CET, UK100 01:00–21:00 London, JPN225 CME schedule).

### 4.2. Động cơ Ngắt Cuối Tuần 3 Chế Độ (3-Mode Weekend Break Engine)
Để giải quyết bài toán biểu đồ bị đứt gãy hoặc nến ảo cuối tuần, hệ thống cung cấp 3 chế độ trực quan:
1. **Historical Separator (Đường chia lịch sử):**
   - Xác định khoảng cách giữa nến đóng cửa Thứ Sáu và nến mở cửa đầu tiên của tuần kế tiếp (Thứ Hai / Chủ Nhật tối).
   - Vẽ một đường nét đứt thanh lịch tại tọa độ trung trực:
     $$X_{\text{sep}} = \frac{x_{\text{left}} + x_{\text{right}}}{2}$$
   - Đính kèm một chip nhỏ hiển thị độ lớn chênh lệch giá (Gap pip difference).
2. **Live Active Halt Projection (Chiếu vùng dừng giao dịch trực tiếp):**
   - Khi phát hiện thị trường đang trong trạng thái đóng cửa (`weekend_closed` hoặc `daily_break`), hệ thống tự động chiếu một dải màu bóng mờ từ cây nến cuối cùng kéo dài đến sát mép phải của canvas.
   - Hiển thị nhãn trạng thái thị trường (`ChartMarketStatusBadge`) và đồng hồ đếm ngược chính xác thời gian mở cửa trở lại theo giờ Việt Nam (UTC+7).
3. **Timeframe Adaptation (Thích ứng theo khung thời gian):**
   - Khung thời gian nhỏ (**M1 – H4**): Kích hoạt đầy đủ đường chia, chip chênh lệch và vùng chiếu dừng nến.
   - Khung thời gian ngày (**D1**): Tự động ẩn vùng chiếu, chỉ giữ lại đường phân cách tuần mỏng nhẹ.
   - Khung tuần & tháng (**W1, MN1**) và nhóm tài sản **Crypto**: Ẩn hoàn toàn toàn bộ thành phần ngắt cuối tuần để giữ biểu đồ sạch và chính xác.

---

## 5. Hạ Tầng Dữ Liệu Đa Tầng & Streaming Thời Gian Thực

### 5.1. Mô hình 3 Tầng Dữ liệu (`MarketFeedHub`)
Server singleton `lib/forex/market-feed-hub.ts` tự động quản trị và định tuyến nguồn cấp nến:
- **Tier 1 (Ưu tiên cao nhất — MT5 Local MCP):** Kết nối trực tiếp vào máy chủ MCP của MT5 chạy trên máy nội bộ qua giao thức JSON-RPC HTTP (<5ms latency, không giới hạn rate limit). Đồng bộ lịch sử nến khi chuyển nến phút mới. Nếu mất kết nối 3 lần liên tiếp hoặc quá 15 giây không có dữ liệu, hệ thống tự động failover sang Tier 2.
- **Tier 2 (Primary FX/CFD — Gate TradFi WebSocket):** Kết nối WebSocket bảo mật `wss://fx-ws.gateio.ws/v4/ws/tradfi`, lắng nghe kênh `tradfi.candlesticks`. Gate đẩy gói tin nến mỗi 250ms kèm cờ xác nhận đóng nến `w: true`. Duy trì kết nối bằng cơ chế heartbeat ping định kỳ 20 giây.
- **Tier 3 (Fallback & Backfills — Gate TradFi REST):** Gọi endpoint `/api/v4/tradfi/symbols/{symbol}/klines` khi WebSocket gián đoạn. Tích hợp bộ điều tiết **Token Bucket Rate Limiter** khắt khe đảm bảo không vượt quá $2$ request/giây, ngăn chặn hoàn toàn nguy cơ bị khóa IP.

### 5.2. Endpoint SSE Streaming `/api/desk/candle-stream`
- Phục vụ luồng dữ liệu thời gian thực theo chuẩn `text/event-stream` cho trình duyệt.
- Tự động kiểm tra trạng thái mở cửa thị trường (`isSymbolMarketClosed`) để tạm dừng đẩy nến rác khi thị trường đóng.
- Tự động gửi frame keepalive định kỳ mỗi 15 giây (`: ping <timestamp>`) để chống ngắt kết nối bởi các reverse proxy hoặc firewall mạng.
- **Client Hook `useCandleStream`:**
  - Sử dụng hàng đợi vi mô `pendingQueueRef` rút tuần tự trong vòng lặp `requestAnimationFrame`, đảm bảo không bao giờ block luồng render chính của React.
  - Tự động kích hoạt cơ chế vá khoảng trống thời gian (**Gap Healing**) khi người dùng chuyển tab và quay lại (`visibilitychange`) hoặc phát hiện chênh lệch mốc thời gian nến.


### 5.3. Rust FFI SMC Acceleration (`crates/chartlab_core`)
Động cơ tính toán Smart Money Concepts hiệu năng cao được viết bằng ngôn ngữ Rust trong thư mục `crates/chartlab_core`, biên dịch thành thư viện động (`libchartlab_core.so` trên Linux, `.dylib` trên macOS):
- **Cơ chế Nạp Bun FFI:** Sử dụng API `dlopen` của Bun runtime để gọi trực tiếp các hàm C ABI từ TypeScript:
  - `scan_fvg_c`: Quét Fair Value Gaps (Bullish & Bearish).
  - `scan_order_blocks_c`: Nhận diện Order Blocks có cấu trúc bẻ gãy thanh khoản.
  - `scan_swings_c`: Phát hiện Swing Highs / Swing Lows theo thuật toán nến lân cận.
  - `scan_bos_choch_c`: Xác định Break of Structure (BOS) và Change of Character (CHoCH).
  - `scan_liquidity_c`: Định vị Buy-side Liquidity (BSL) và Sell-side Liquidity (SSL).
- **Hiệu năng & 3 Tầng Fallback:**
  - **Tầng 1 (Rust FFI):** Thời gian quét <0.2ms cho 1000 nến, tối ưu hóa zero-copy và SIMD.
  - **Tầng 2 (TypeScript In-Memory):** Fallback trong ~1ms nếu không tìm thấy binary Rust.
  - **Tầng 3 (Python Subprocess):** Fallback qua Python bridge (`scripts/calc_smc.py`, ~600ms) đảm bảo tính sẵn sàng 100%.

### 5.4. Behavioral Bias & Counterfactual Engine (`lib/desk/behavioral-bias-engine.ts`)
Hệ thống phân tích hành vi định lượng và dựng đường cong vốn giả định, phục vụ **Shadow Audit Dashboard (`/portfolio?tab=shadow`)**:
- **Nhận diện 6 Thiên Kiến Tâm Lý:**
  1. `EarlyExit`: Đóng lệnh non trước khi giá chạm TP kế hoạch do sợ mất lãi.
  2. `Revenge`: Vào lệnh trả thù trong vòng <15 phút sau một lệnh thua với khối lượng tăng bất thường.
  3. `FOMO`: Đuổi lệnh khi giá đã chạy xa khỏi POI / FVG hợp lệ.
  4. `Disposition`: Giữ lệnh lỗ quá lâu, dời SL xa dần nhưng chốt lời lệnh xanh vội vã.
  5. `Anchoring`: Bị neo tâm lý vào một mức giá cố định bất chấp cấu trúc thị trường đã thay đổi.
  6. `ProtectiveExit`: Dời SL về Breakeven quá sớm khiến lệnh bị quét trước khi chạm TP.
- **Dựng Đường Cong Vốn Giả Định (Counterfactual Equity):**
  - Mô phỏng lại diễn biến tài khoản trong kịch bản giả định nếu trader tuân thủ 100% kế hoạch (giữ đúng SL/TP gốc, không revenge trade).
  - Tính toán chỉ số tổn thất ròng:
    $$\Delta_{\text{counterfactual}} = \text{Equity}_{\text{ideal}} - \text{Equity}_{\text{actual}}$$
  - Trực quan hóa chi tiết từng lệnh vi phạm qua hộp thoại `ShadowTradeInspectionDialog`.
---

## 6. Design System & Design Tokens (AMOLED Obsidian)

### 6.1. AMOLED Obsidian Palette
Hệ thống sử dụng bảng màu tối ưu độ tương phản cho trading chuyên nghiệp:

| Token | Dark Mode (AMOLED Obsidian) | Light Mode (Cool Paper) | Mục đích sử dụng |
|:------|:----------------------------|:------------------------|:-----------------|
| `--background` | `oklch(0.08 0.005 240)` (#000000) | `oklch(0.98 0.005 240)` (#f8fafc) | Nền chính của ứng dụng |
| `--surface` | `oklch(0.12 0.008 240)` | `oklch(0.95 0.005 240)` | Thẻ chứa nội dung và panels |
| `--primary` | `oklch(0.78 0.14 168)` (Mint) | `oklch(0.40 0.12 170)` (Teal) | Điểm nhấn chính và nút tương tác |
| `--bull` | `oklch(0.75 0.16 150)` (Emerald) | `oklch(0.55 0.18 150)` | Nến tăng, lệnh Buy, Take Profit |
| `--bear` | `oklch(0.68 0.20 25)` (Crimson) | `oklch(0.52 0.22 25)` | Nến giảm, lệnh Sell, Stop Loss |

### 6.2. Phân cấp Bề mặt Kính mờ (Liquid Glass Hierarchy)
- `glass-surface`: Thẻ nội dung tiêu chuẩn (`DeskCard`), độ mờ 12px.
- `glass-elevated`: Hộp thoại Modal, AI Signal Card, Sheet trượt và Command Palette.
- `glass-nav`: Thanh Topbar, Sidebar bảng giá và Mobile Navigation.
- `glass-solid`: Nền đồ họa biểu đồ nến, duy trì độ tối tuyệt đối để đọc rõ bấc nến.

---

## 7. Quy chuẩn Chống Lỗi Hydration Mismatch

Dưới nền tảng TanStack Start (SSR) và React 19:
1. **Không đọc Storage trong giai đoạn Render:** Tuyệt đối không gọi `localStorage`, `sessionStorage`, `window` hoặc `document` trực tiếp trong thân hàm component hoặc câu lệnh JSX.
2. **Khởi tạo State an toàn:** Luôn sử dụng state mặc định đồng nhất giữa Server và Client, sau đó cập nhật dữ liệu từ cache trình duyệt trong `useEffect`.
3. **Hook bảo vệ `useIsMounted()`:** Đối với các thành phần phụ thuộc hoàn toàn vào môi trường Client (như WebGL Canvas hoặc Audio Context), bọc bằng hook `useIsMounted()` và trả về Skeleton fallback trước khi mount hoàn tất:
   ```tsx
   import { useIsMounted } from "@/hooks/use-mounted";

   export function Visualizer() {
     const isMounted = useIsMounted();
     if (!isMounted) return <Skeleton className="h-[460px] w-full" />;
     return <AuroraCanvas />;
   }
   ```

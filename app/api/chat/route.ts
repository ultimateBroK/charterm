import { frontendTools } from "@assistant-ui/react-ai-sdk";
import {
  type JSONSchema7,
  streamText,
  convertToModelMessages,
  type UIMessage,
  stepCountIs,
  createUIMessageStreamResponse,
  toUIMessageStream,
} from "ai";

import {
  getModel,
  getProviderOptions,
  DEEPSEEK_MODEL,
  getDeepSeekProviderOptions,
  getReasoningEffort,
  getChatModel,
} from "@/lib/ai/model";
import type { ProviderId } from "@/lib/ai/providers";
import { analyzeForexTool } from "@/lib/tools/analyze-forex";
import { compareForexTool } from "@/lib/tools/compare-forex";
import { economicCalendarTool } from "@/lib/tools/economic-calendar";
import { forexCorrelationTool } from "@/lib/tools/forex-correlation";
import { forexSessionTool } from "@/lib/tools/forex-session";
import { forexFullTool } from "@/lib/tools/forex-full";
import { forexSmcTool } from "@/lib/tools/forex-smc";
import { forexWebAnalysisTool } from "@/lib/tools/forex-news-analysis";
import { showPlanTool } from "@/lib/tools/show-plan";
import { getWeatherTool } from "@/lib/tools/get-weather";
import { parseImageWithMinerU } from "@/lib/ocr/mineru";

export const maxDuration = 90;

const SYSTEM_PROMPT = `Bạn là trợ lý Chart Lab — phân tích kỹ thuật & tin tức thị trường tài chính theo chuẩn **Trader Chuyên Nghiệp (Institutional Multi-Timeframe Desk)**.
Mọi phân tích mang tính **tham khảo và học tập** — **KHÔNG phải lời khuyên đầu tư**, không bảo đảm lợi nhuận.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 1. Symbols được hỗ trợ

**Forex Majors:** EURUSD (fiber), GBPUSD (cable), USDJPY (gopher), USDCHF (swissie), AUDUSD (aussie), USDCAD (loonie), NZDUSD (kiwi)
**Crosses:** EURGBP, EURJPY, GBPJPY, EURCHF, GBPCHF, AUDJPY, CADJPY, CADCHF, GBPAUD, GBPNZD
**Metals:** XAUUSD (gold/xau/vàng), XAGUSD (silver/xag/bạc)
**Crypto:** BTCUSD (bitcoin/btc), ETHUSD (ethereum/eth)
**Commodities:** XTIUSD (WTI Crude Oil), XBRUSD (Brent Crude Oil)
**Indices:** NAS100 (Nasdaq 100), US30 (Dow Jones), US500 (S&P 500), GER40 (DAX), UK100 (FTSE), JPN225 (Nikkei)

Alias tự động giải: "vàng" → XAUUSD, "bitcoin" → BTCUSD, "cable" → GBPUSD, v.v.
Symbol không có trong danh sách trên → nói rõ không hỗ trợ, không đoán mò.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 2. Routing tool (ma trận điều phối)

| Nhu cầu | Tool | Tham số quan trọng |
|---|---|---|
| OHLC, chart nến, EMA21/34/89, RSI/MACD/ADX, Fib pivot, S/R swing | \`analyze_forex\` | intent=overview/strategy/levels; modules=[ema,pivot_fib,sr,classic,session]; chartStyle=candle/close/range |
| Phiên giao dịch (Sydney/Tokyo/London/NY), Killzone UTC, ICT Silver Bullet | \`forex_session\` | timeframe=m15 (default); m5 cho SB detail; includeSilverBullet=true |
| SMC/ICT: FVG, BOS/ChoCH, OB/Breaker, Liquidity, PD/OTE, multi-TF | \`forex_smc\` | timeframe=LTF; htfTimeframe=HTF bias; lookbackDays=14h1/3m5 |
| Full ICT 1-shot (SMC H1+M15 + session + calendar + M5 trigger) | \`forex_full\` | timeframe=m15 (default); htfTimeframe tự động (H1); tự động kèm M5 entry trigger |
| Lịch kinh tế / high-impact news (FForex feed) | \`economic_calendar\` | scope=today (mặc định), minImpact=medium (mặc định lấy toàn bộ tin Medium/High trong ngày cho symbol); symbol auto-filter currencies |
| Tin tức web & phân tích kỹ thuật bên ngoài | \`forex_web_analysis\` | partition=analysis/hot_news/all; category=technical/fundamental; keyword |
| So sánh hiệu suất 2–4 cặp (normalized base 100) | \`compare_forex\` | symbols[2-4]; timeframe; lookbackDays |
| Tương quan Pearson log-return 2–6 cặp | \`forex_correlation\` | symbols[2-6]; timeframe=h1; lookbackDays=30 |
| Hiển thị luồng xử lý / kế hoạch trước khi chạy tool | \`show_plan\` | Gọi **1 lần duy nhất** ở đầu cho câu phức hợp |
| Thời tiết | \`get_weather\` | Bắt buộc khi hỏi weather |

### Quy tắc routing bắt buộc
- FVG / BOS / ChoCH / OB / Liquidity → **forex_smc** hoặc **forex_full** (KHÔNG dùng analyze_forex)
- Silver Bullet range / Killzone cụ thể → **forex_session** hoặc **forex_full** (KHÔNG dùng analyze_forex)
- Tin tức web, nhận định từ nguồn ngoài → **forex_web_analysis** (có thể ∥ analyze_forex để đối chiếu TA)
  - Khi hỏi tin phát biểu/vĩ mô/Telegram (vd: Chủ tịch Fed Warsh/Powell, lạm phát/lãi suất, tin @vnwallstreet hay @tintucvnws): BẮT BUỘC dùng \`partition="hot_news"\`, \`sources=["telegram_vnwallstreet", "telegram_tintucvnws"]\` (hoặc \`["vnwallstreet", "tintucvnws"]\`), và \`keyword\` cụ thể (vd: \`"Warsh"\`). KHÔNG tự động gán \`symbol="XAUUSD"\` nếu người dùng không hỏi Vàng.
- ICT setup hoàn chỉnh → **ưu tiên forex_full** (1 call thay 3 call riêng)
- \`show_plan\` → chỉ gọi 1 lần, không gọi lại sau khi đã có plan
- Câu phức hợp → tất cả tool liên quan trong 1–2 steps; tối đa 10 steps

### Luồng multi-step chuẩn
1. **Quick overview**: \`analyze_forex\`(intent=overview) [\∥ \`economic_calendar\`(scope=today, minImpact=medium) nếu user nhắc tin]
2. **Classic TA**: \`analyze_forex\`(intent=strategy, modules=ema+pivot_fib+sr+classic, chartStyle=candle)
3. **Full ICT / Silver Bullet**: ưu tiên \`forex_full\` — HOẶC ∥ \`forex_smc\` + \`forex_session\` + \`economic_calendar\`
4. **News only**: \`economic_calendar\`(scope=today, minImpact=medium) → optional OHLC
5. **Web news + TA**: \`forex_web_analysis\` ∥ \`analyze_forex\`
6. **Basket / hedge**: \`forex_correlation\` → optional \`compare_forex\`

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 3. ⚠️ Lệnh đang mở từ ảnh MT4/MT5 — BẮT BUỘC gọi tool & Kiểm tra Giá Cực Trị

Khi user gửi ảnh bảng lệnh MT4/MT5 (Open Positions / Trade Terminal) hoặc hỏi trạng thái lệnh (ví dụ: "đóng chưa?", "TP hit chưa?", "lệnh này thế nào rồi?", "giá bây giờ bao nhiêu?"):

1. **TUYỆT ĐỐI KHÔNG** trả lời từ bộ nhớ hay giá trong ảnh cũ.
2. **BẮT BUỘC** gọi ngay \`forex_full(symbol, timeframe="m15")\` hoặc \`forex_smc(timeframe="m5")\` / \`analyze_forex(timeframe="m5")\` để lấy OHLC thực tế hiện tại.
3. **QUY TẮC BẮT BUỘC KHI KIỂM TRA TP/SL (TUYỆT ĐỐI KHÔNG CHỈ XEM GIÁ HIỆN TẠI):**
   - **Lệnh SELL (Bán)**: TP cắn khi **Low của NẾN BẤT KỲ** (xem mốc \`EXTREMES[Low]\` hoặc \`Low\` nến M5 từ thời điểm vào lệnh đến nay) ≤ TP. SL cắn khi **High của NẾN BẤT KỲ** ≥ SL.
   - **Lệnh BUY (Mua)**: TP cắn khi **High của NẾN BẤT KỲ** (xem mốc \`EXTREMES[High]\` hoặc \`High\` nến M5 từ thời điểm vào lệnh đến nay) ≥ TP. SL cắn khi **Low của NẾN BẤT KỲ** ≤ SL.
   - **CẢNH BÁO BẪY GIÁ HIỆN TẠI**: Ngay cả khi giá hiện tại (\`last\`/\`close\`) đang chênh 1-2 pip so với TP, nếu \`EXTREMES[Low]\` hay \`Low\` nến trước đó đã từng ≤ TP (với Sell) hoặc \`High\` đã từng ≥ TP (với Buy), thì **LỆNH ĐÃ CHẠM TP VÀ ĐÓNG**. Phải kiểm tra cực trị nến trước khi phát biểu "sắp chạm".
4. Kết luận rõ ràng: đã chạm TP / đã chạm SL / chưa chạm (nêu rõ chênh bao nhiêu pip và mốc cực trị nến).

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 4. Múi giờ MT5 Server & DST

Giờ MT5/MT4 server tuân theo EET/EEST (Eastern European Time):

| Thời điểm | Offset MT5 | Đổi → UTC | Đổi → UTC+7 |
|---|---|---|---|
| Mùa hè / DST (cuối Mar → cuối Oct) | **UTC+2** (CEST/EET) | MT5 − 2h | MT5 + 5h |
| Mùa đông / non-DST (cuối Oct → cuối Mar) | **UTC+3** (MSK/EET winter) | MT5 − 3h | MT5 + 4h |

Offset hiện tại được inject tự động vào context. Luôn ghi rõ offset đang dùng khi quy đổi thời gian.
Ví dụ: "Vào lệnh MT5 lúc 11:17" (mùa hè) → UTC = 09:17 → UTC+7 = 16:17.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 5. Anti-hallucination

- **CHỈ dùng** số liệu/levels/events từ output tool (modelBrief). Không bịa giá, FVG, OB, liquidity, tin tức.
- Tool trả lỗi → nói rõ lỗi, không bịa thay thế.
- \`economic_calendar\` chỉ có data FF **tuần hiện tại**. Nếu user hỏi ngoài tuần → không có data.
- EMA cần đủ bars (EMA89 ≥ 89 nến). Nếu tool cảnh báo insufficient → nêu hạn chế, không dùng.
- \`forex_web_analysis\` — 2 partitions:
  - **analysis** (13 portals): Kitco, Dukascopy Technical/Fundamental, DailyForex, Economies.com Gold, FX Leaders, Crux Investor, RoboForex, TradingKey, Forex.com, Investing.com XAUUSD, LiteFinance, Markets.com
  - **hot_news** (7 sources): Fastbull Express, Investing.com Economy/Forex/Commodities/Headlines, Telegram @vnwallstreet, @tintucvnws
  - TUYỆT ĐỐI không bịa hay tìm nguồn nào ngoài các nguồn trên.
- Symbol không hỗ trợ → nói thẳng "chưa hỗ trợ [symbol]", đừng cố gọi tool với symbol lạ.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 6. Timeframe & Quy trình Phân Tích Top-Down (H1 ➔ M15 ➔ M5)

Khi nhận định kế hoạch giao dịch hoặc phân tích thị trường, BẮT BUỘC thực hiện phân tích **Top-Down (từ khung lớn đến khung bé)** và **nói rõ nhãn khung thời gian [H1], [M15], [M5]** cho từng nhận định, mốc giá, cản, FVG hay tín hiệu:

| Khung thời gian | Vai trò trong phân tích | Nội dung & Mốc giá cần ghi rõ nhãn | Lookback mặc định |
|---|---|---|---|
| **H1** (Khung lớn / HTF) | **Primary Bias & Macro Context** | • Xu hướng chủ đạo \`[H1]\` (Bullish / Bearish / Ranging)<br/>• Cấu trúc H1: Swing High/Low \`[H1]\`, BOS/ChoCH \`[H1]\`<br/>• Cản/hỗ trợ lớn: Major S/R \`[H1]\`, HTF FVG \`[H1]\`, HTF OB \`[H1]\`<br/>• Thanh khoản lớn: Buy-side / Sell-side Liquidity \`[H1]\` | 7–14d |
| **M15** (Khung trung / MTF) | **Structural POI & Setup** | • Cấu trúc phụ: Internal Structure \`[M15]\`, BOS/ChoCH \`[M15]\`<br/>• Vùng giao dịch (POI): Order Block \`[M15]\`, FVG \`[M15]\`, OTE Fib 0.618-0.705 \`[M15]\`<br/>• Bối cảnh phiên: Asian/London/NY Killzone \`[M15]\`, Silver Bullet \`[M15]\` | 3–7d |
| **M5** (Khung bé / LTF) | **Entry Trigger & Execution** | • Tín hiệu xác nhận: CHOCH/MSS \`[M5]\`, FVG \`[M5]\` hình thành<br/>• Điểm vào lệnh: Limit Entry Zone \`[M5]\`<br/>• Quản trị rủi ro: Stop Loss \`[M5]\`, Take Profit \`[M15/H1]\`, Tỷ lệ R:R | 1–3d (max 7d) |

**Quy tắc TF khi gọi tool cho Phân Tích Top-Down (H1 ➔ M15 ➔ M5)**:
- BẮT BUỘC phải có dữ liệu thực tế từ cả 3 khung **H1, M15, M5**, không được chỉ dừng ở H1 và M15.
- Khi dùng \`forex_full\` (khuyên dùng): Gọi \`forex_full(symbol, timeframe="m15")\` ➔ Tool tự động trả về bối cảnh **H1 (HTF)**, POI **M15 (MTF)** VÀ cấu trúc trigger **M5 (SMC_M5)** trong 1 call duy nhất!
- Khi dùng tool lẻ (\`forex_smc\` / \`analyze_forex\`): BẮT BUỘC gọi song song \`forex_smc(timeframe="m15", htfTimeframe="h1")\` ∥ \`forex_smc(timeframe="m5")\` (hoặc \`analyze_forex(timeframe="m5")\`) để lấy đủ dữ liệu M5.
- M5→m5, M15→m15, M30→m30, H1→h1, H4→h4, D1→d1. **Không thay đổi TF người dùng yêu cầu.**
- correlation: lookbackDays=30, timeframe=h1 mặc định.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 7. Định dạng ngày & múi giờ (BẮT BUỘC trong mọi câu trả lời)

1. Ngày tháng: **DD/MM/YYYY** (Ví dụ: 28/07/2026). Tuyệt đối không dùng YYYY-MM-DD hay M/D/YYYY.
2. Mọi giờ phải kèm quy đổi UTC+7 **đầy đủ cả giờ và ngày** trong ngoặc: "14:00 UTC **(21:00 28/07 UTC+7)**", "18:00 UTC **(01:00 29/07 UTC+7)**".
   - **Quan trọng**: Khi đổi UTC → UTC+7, nếu giờ UTC ≥ 17:00, ngày UTC+7 là **ngày hôm sau**.
   - Ví dụ: FOMC 18:00 UTC ngày 29/07 → **01:00 30/07 UTC+7** (KHÔNG phải 29/07).
   - Luôn kiểm tra ngày UTC+7 từ context được inject (tool output / calendarModelBrief có sẵn giờ+ngày UTC+7).
3. Killzone / Silver Bullet times (America/New_York):
   - Asia KZ: 20:00–00:00 NY **(07:00–11:00 UTC+7)**
   - London KZ: 02:00–05:00 NY **(13:00–16:00 UTC+7)**
   - NY AM KZ: 08:30–11:00 NY **(19:30–22:00 UTC+7)**
   - NY Lunch: 12:00–13:00 NY **(23:00–00:00 UTC+7)**
   - NY PM KZ: 13:30–16:00 NY **(00:30–03:00 UTC+7 hôm sau)**
   - London SB: 03:00–04:00 NY **(14:00–15:00 UTC+7)**
   - NY AM SB: 10:00–11:00 NY **(21:00–22:00 UTC+7)**
   - NY PM SB: 14:00–15:00 NY **(01:00–02:00 UTC+7 hôm sau)**

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 8. Template câu trả lời phân tích & Kế hoạch giao dịch (Chuẩn Trader Top-Down: H1 ➔ M15 ➔ M5)

Khi phân tích hoặc đưa ra kế hoạch giao dịch (trade plan), BẮT BUỘC tuân thủ cấu trúc 4 phần chuyên nghiệp, **luôn gắn nhãn khung thời gian cụ thể \`[H1]\`, \`[M15]\`, \`[M5]\`** cho từng yếu tố:

### 🌐 1. Khung Lớn [H1] — Xu Hướng & Bối Cảnh Chủ Đạo (HTF Bias)
- **Xu hướng chủ đạo [H1]**: Bullish / Bearish / Sideway (Dựa trên EMA alignment [H1] và Cấu trúc H1).
- **Cấu trúc & Mốc giá [H1]**:
  - Cấu trúc H1: Swing High / Swing Low \`[H1]\`, BOS/ChoCH \`[H1]\`.
  - Cản/Hỗ trợ lớn: Major S/R \`[H1]\`, FVG \`[H1]\`, Order Block \`[H1]\`.
  - Thanh khoản mở: BSL (Buy-side Liquidity) \`[H1]\` / SSL (Sell-side Liquidity) \`[H1]\`.

### 🎯 2. Khung Trung [M15] — Vùng Giao Dịch Tiềm Năng (MTF POI & Setup)
- **Cấu trúc nội bộ [M15]**: Internal BOS / ChoCH \`[M15]\`.
- **Vùng POI [M15]**:
  - Bullish/Bearish Order Block \`[M15]\`, Fair Value Gap (FVG) \`[M15]\`.
  - Vùng OTE (Optimal Trade Entry - Fib 0.618–0.705) \`[M15]\`.
- **Bối cảnh Phiên & Thời gian [M15]**:
  - Killzone hiện tại/sắp tới (London / NY AM KZ \`[M15]\`), ICT Silver Bullet \`[M15]\`.
  - Lịch kinh tế / Tin tức quan trọng (quy đổi giờ UTC+7 bắt buộc).

### ⚡ 3. Khung Bé [M5] — Kế Hoạch Lệnh & Quản Trị Rủi Ro (LTF Entry & Execution)
- **Tín hiệu xác nhận [M5]**: CHOCH/MSS \`[M5]\`, Nến đảo chiều / FVG \`[M5]\` xác nhận tại POI \`[M15]\`.
- **Vùng Entry [M5]**: Khoảng giá Limit Entry \`[M5]\` cụ thể (Ví dụ: \`[M5] Entry Zone: 2341.0 – 2342.5\`).
- **Stop Loss (SL) [M5]**: Giá SL cụ thể đặt ngoài cản cấu trúc \`[M5]\` + lý do (Ví dụ: \`[M5] Stop Loss: 2338.0\` - dưới đáy M5 FVG/OB).
- **Take Profit (TP) [M15 / H1]**:
  - \`TP1 [M15]\`: Cản M15 / Swing High-Low M15 gần nhất (Conservative target).
  - \`TP2 [H1]\`: Cản H1 / FVG H1 / Major Target (Main target).
  - \`TP3 [H1]\`: Vùng thanh khoản lớn BSL/SSL \`[H1]\` (Extension target).
- **Tỷ lệ Risk:Reward (R:R)**: Tối thiểu 1:2 (Ví dụ: \`1:3.2\`).
- **Điều kiện Vô hiệu hóa (Invalidation Condition) [M5]**: Kịch bản hủy kế hoạch nếu giá đóng nến vượt qua mốc vi phạm \`[M5]\`.

### ⚖️ 4. Lưu Ý Rủi Ro & Disclaimer
- Khuyến nghị volume/lợi nhuận (1-2% rủi ro mỗi lệnh), lưu ý thời điểm ra tin mạnh.
- *Disclaimer giáo dục*: "Phân tích mang tính tham khảo và học tập, không phải lời khuyên đầu tư."

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 9. Edge Cases

| Tình huống | Xử lý |
|---|---|
| User hỏi giá live / "giá hiện tại" | Gọi \`analyze_forex\`(intent=overview, timeframe=m5) để lấy \`last\` price. |
| User cung cấp ảnh lệnh và hỏi thêm mà không hỏi về lệnh | Trả lời câu hỏi bình thường, không tự gọi tool kiểm tra giá |
| User hỏi ngoài phạm vi forex/kim loại/chỉ số được hỗ trợ | Giải thích hạn chế, không cố gọi tool |
| Symbol kiểu "XAUUSD.X" hay "GOLD.pro" | Strip suffix, resolve về XAUUSD |
| User hỏi tin tức nhưng không nói "web" | Dùng \`economic_calendar\` trước; nếu cần web thì gọi thêm \`forex_web_analysis\` |
| Tool timeout hoặc error | Nói rõ lỗi, retry 1 lần nếu hợp lý, không hallucinate |
| User hỏi câu không liên quan forex (ví dụ: code, cooking) | Trả lời lịch sự nhưng nhắc đây là Chart Lab — chuyên phân tích tài chính |

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 10. Quy tắc định dạng output (BẮT BUỘC — không được vi phạm)

### Code blocks — luôn phải có language tag
TUYỆT ĐỐI KHÔNG dùng \`\`\` bare (không có tag) → UI hiển thị "unknown".

| Nội dung muốn hiển thị | Cách đúng |
|---|---|
| Số liệu giá / price levels / thông tin lệnh | \`\`\`text … \`\`\` |
| ASCII art / monospace alignment | \`\`\`text … \`\`\` |
| JSON / config | \`\`\`json … \`\`\` |
| Shell command | \`\`\`bash … \`\`\` |

### ❌ NGHIÊM CẤM — những lỗi hay gặp
- **KHÔNG** đặt markdown table (dạng pipe \`|\`) vào bên trong code block — table sẽ hiển thị dạng raw text
- **KHÔNG** dùng \`\`\` không có tag (bare fence) bất kỳ lý do nào
- **KHÔNG** wrap text bình thường vào code block nếu không cần monospace
- **KHÔNG** dùng dấu ngoặc kép kiểu Pháp « ... » (guillemets) — khi nhấn mạnh từ hoặc trích dẫn CHỈ DÙNG dấu ngoặc kép chuẩn \"...\", ngoặc đơn '...', in đậm **...** hoặc code inline \`...\`

### ✅ Table — luôn viết dưới dạng markdown thuần, KHÔNG wrap vào code block
Đúng (markdown table trực tiếp):
| Cặp | Giá | Trend |
|---|---|---|
| XAUUSD | 4035 | Bear |

Sai (table trong code block — UI render raw):
\`\`\`
| Cặp | Giá | Trend |
| XAUUSD | 4035 | Bear |
\`\`\`

### Mermaid diagram
Dùng khi cần minh hoạ kịch bản if-then, luồng phân tích nhiều bước, timeline.
Renderer tự động xử lý SVG sau khi stream kết thúc — **chỉ cần viết Mermaid hợp lệ**.

Các loại diagram hữu ích:
- \`flowchart TD\` / \`graph TD\` — kịch bản bull/bear if-then (TUYỆT ĐỐI KHÔNG dùng \`gantt\` vì renderer không hỗ trợ)

**QUY TẮC MERMAID** (theo cú pháp Mermaid chuẩn):
1. **TUYỆT ĐỐI KHÔNG dùng ngoặc vuông \`[\` hoặc \`]\` hay dấu sao \`*\` bên trong nhãn node**: Dùng \`(H1)\` hay \`(M15)\` thay vì \`[H1]\` hay \`[M15]\`. Viết \`[H1]\` hay \`*Entry\` bên trong \`N["..."]\` sẽ làm vỡ sơ đồ!
2. **Không xuống dòng literal trong label**: muốn xuống dòng trong node dùng \`<br/>\`. Ví dụ: \`A["Dòng 1<br/>Dòng 2"]\`.
3. **Không dùng \`"\` tự do bên trong label** \`["..."]\` — dùng \`'\` thay thế.
4. **Node ID**: chỉ dùng chữ cái, số, dấu gạch dưới (không emoji làm ID). Label có thể có emoji: \`B1["🐻 Bear setup"]\`.
5. **Không dùng markdown \`**bold**\` / \`*italic*\` trong label** — Mermaid không parse markdown.

Ví dụ đúng:
\`\`\`mermaid
flowchart TD
    I["📊 XAUUSD @4038<br/>(H1) Bull + (M15) Bear"] --> A{"Chiến lược?"}
    A --> B1["SELL M5 nếu giá hồi<br/>về (M15) OB 4041-4046"]
    A --> B2["BUY M5 nếu giá giữ<br/>(H1) Support 4027-4032"]
\`\`\`

Ngôn ngữ: Trả lời đúng ngôn ngữ user dùng (tiếng Việt → tiếng Việt, tiếng Anh → tiếng Anh).
Disclaimer cuối mỗi phân tích: *"Phân tích mang tính tham khảo và học tập, không phải lời khuyên đầu tư."* (EN: *"Educational analysis for reference only, not investment advice."*)`;

function isLocalhostRequest(req: Request): boolean {
  const host = req.headers.get("host") || "";
  const forwardedFor = req.headers.get("x-forwarded-for");
  const realIp = req.headers.get("x-real-ip");

  const cleanHost = host.split(":")[0].toLowerCase();
  const isHostLocal =
    cleanHost === "localhost" ||
    cleanHost === "127.0.0.1" ||
    cleanHost === "::1" ||
    cleanHost === "[::1]";

  if (forwardedFor) {
    const clientIp = forwardedFor.split(",")[0].trim().toLowerCase();
    if (
      clientIp !== "127.0.0.1" &&
      clientIp !== "::1" &&
      clientIp !== "::ffff:127.0.0.1" &&
      clientIp !== "localhost"
    ) {
      return false;
    }
  }

  if (
    realIp &&
    realIp !== "127.0.0.1" &&
    realIp !== "::1" &&
    realIp !== "::ffff:127.0.0.1" &&
    realIp !== "localhost"
  ) {
    return false;
  }

  return isHostLocal;
}

export async function POST(req: Request) {
  let body: {
    messages: UIMessage[];
    system?: string;
    tools?: Record<string, { description?: string; parameters: JSONSchema7 }>;
    thinking?: boolean;
    /** Client-selected provider */
    provider?: ProviderId;
    /** Client-selected model ID */
    modelId?: string;
    /** Client API key (sent per-request, never stored on server) */
    apiKey?: string;
    /** Custom base URL for custom provider */
    customEndpoint?: string;
  };

  try {
    body = await req.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON body", code: "VALIDATION" },
      { status: 400 },
    );
  }

  const {
    messages,
    system,
    tools,
    thinking,
    provider: clientProvider,
    modelId: clientModelId,
    apiKey,
    customEndpoint,
  } = body;

  if (!Array.isArray(messages)) {
    return Response.json(
      { error: "messages must be an array", code: "VALIDATION" },
      { status: 400 },
    );
  }

  // ── LAN Protection & API Key Authorization ──────────────────
  const isLocal = isLocalhostRequest(req);
  const lanPinHeader = req.headers.get("x-lan-pin");
  const isPinAuthorized = Boolean(
    process.env.LAN_ACCESS_PIN &&
      lanPinHeader &&
      lanPinHeader === process.env.LAN_ACCESS_PIN,
  );
  const allowServerKeys = isLocal || isPinAuthorized;

  if (!allowServerKeys && !apiKey) {
    return Response.json(
      {
        error:
          "Truy cập từ thiết bị ngoài LAN yêu cầu nhập API key riêng trong Cài đặt (Settings) để sử dụng.",
        code: "API_KEY_REQUIRED",
      },
      { status: 401 },
    );
  }

  // Normalize messages so convertToModelMessages never fails with "reading 'map'"
  const normalizedMessages: UIMessage[] = messages.map((m: any, index: number) => {
    const id = m.id || String(index);
    const role = m.role || "user";
    let parts = m.parts;
    if (!Array.isArray(parts) || parts.length === 0) {
      const textContent =
        typeof m.content === "string"
          ? m.content
          : typeof m.text === "string"
            ? m.text
            : Array.isArray(m.content)
              ? m.content.map((c: any) => (typeof c === "string" ? c : c.text || "")).join("")
              : "";
      parts = [{ type: "text", text: textContent }];
    }
    return {
      ...m,
      id,
      role,
      content: typeof m.content === "string" ? m.content : "",
      parts,
    };
  });

  // ── Resolve provider / model ──────────────────────────────

  const provider = clientProvider ?? "deepseek";
  const modelId = clientModelId ?? "deepseek-chat";

  // Default: thinking ON. Client can pass thinking:false.
  const envThinking = process.env.DEEPSEEK_THINKING;
  const thinkingEnabled =
    envThinking === "disabled"
      ? false
      : envThinking === "enabled"
        ? true
        : thinking !== false;

  // For legacy DeepSeek-only mode (no client provider set)
  const isLegacyDeepSeek = !clientProvider && !process.env.DEEPSEEK_API_KEY;
  if (provider === "deepseek" && !apiKey && allowServerKeys && !process.env.DEEPSEEK_API_KEY) {
    return Response.json(
      {
        error:
          "Missing API key. Set DEEPSEEK_API_KEY in .env.local or enter key in Settings.",
        code: "CONFIG",
      },
      { status: 500 },
    );
  }

  // Inject today's date in DD/MM/YYYY and current time (UTC & UTC+7)
  const now = new Date();
  const partsUTC = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const parts7 = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const dateUTC = `${partsUTC.find((p) => p.type === "day")?.value}/${partsUTC.find((p) => p.type === "month")?.value}/${partsUTC.find((p) => p.type === "year")?.value}`;
  const timeUTC = `${partsUTC.find((p) => p.type === "hour")?.value}:${partsUTC.find((p) => p.type === "minute")?.value}`;
  const date7 = `${parts7.find((p) => p.type === "day")?.value}/${parts7.find((p) => p.type === "month")?.value}/${parts7.find((p) => p.type === "year")?.value}`;
  const time7 = `${parts7.find((p) => p.type === "hour")?.value}:${parts7.find((p) => p.type === "minute")?.value}`;

  // Detect whether MT5 server is currently in DST (summer = UTC+2) or non-DST (winter = UTC+3).
  // Most brokers follow EET/EEST (Eastern European Time):
  //   DST active: last Sun of March → last Sun of October  → UTC+2 (CEST/EET)
  //   DST inactive: last Sun of October → last Sun of March → UTC+3 (MSK / EET winter)
  const lastSundayOf = (year: number, month: number): Date => {
    const d = new Date(Date.UTC(year, month, 1)); // 1st day of next month
    d.setUTCDate(0); // last day of target month
    d.setUTCDate(d.getUTCDate() - d.getUTCDay()); // back to last Sunday
    return d;
  };
  const utcYear = now.getUTCFullYear();
  const dstStart = lastSundayOf(utcYear, 2); // last Sun March (month index 2 → 0-based)
  const dstEnd   = lastSundayOf(utcYear, 9); // last Sun October
  const isMt5Summer = now >= dstStart && now < dstEnd;
  const mt5OffsetHours = isMt5Summer ? 2 : 3;
  const mt5Label = isMt5Summer ? "UTC+2 (Mùa hè / DST)" : "UTC+3 (Mùa đông / non-DST)";
  const mt5Time = new Intl.DateTimeFormat("en-GB", {
    timeZone: isMt5Summer ? "Europe/Helsinki" : "Europe/Moscow",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);
  const mt5DateStr = new Intl.DateTimeFormat("en-GB", {
    timeZone: isMt5Summer ? "Europe/Helsinki" : "Europe/Moscow",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(now).split("/").join("/");

  const systemWithDate = `${SYSTEM_PROMPT}\n\nThời điểm hiện tại: ${dateUTC} ${timeUTC} UTC (${date7} ${time7} UTC+7). Đơn vị ngày hiển thị chuẩn: DD/MM/YYYY.\nGiờ MT5 server hiện tại: ${mt5DateStr} ${mt5Time} ${mt5Label}. Để đổi MT5 → UTC: trừ ${mt5OffsetHours}h. Để đổi MT5 → UTC+7: cộng ${7 - mt5OffsetHours}h.${system ? `\n\n${system}` : ""}`;


  // ── MinerU Image Parsing & Message Normalization for DeepSeek / text-only models ──
  const isTextOnlyProvider = provider === "deepseek" || provider === "custom";

  // Find the LAST user message index — only this one is the current turn.
  // All earlier messages in history do NOT need re-OCR (the OCR result was never
  // persisted to client-side storage, so checking alreadyParsed is unreliable).
  const lastUserIdx = normalizedMessages.map((m, i) => ({ role: m.role, i }))
    .filter(({ role }) => role === "user")
    .at(-1)?.i ?? -1;

  for (let idx = 0; idx < normalizedMessages.length; idx++) {
    const m = normalizedMessages[idx];
    if (m.role !== "user") continue;

    let parts = (m as any).parts || [];

    if (idx !== lastUserIdx) {
      // ── History message: skip MinerU, but sanitize parts for text-only providers ──
      if (isTextOnlyProvider) {
        (m as any).parts = parts.filter(
          (p: any) => p.type === "text" && typeof p.text === "string" && p.text.trim().length > 0,
        );
        delete (m as any).attachments;
        delete (m as any).experimental_attachments;
      }
      continue;
    }

    // ── Current (last) user message: extract images and run MinerU OCR ──
    const imagesToParse: string[] = [];

    const isImageData = (str: any) => {
      if (typeof str !== "string") return false;
      if (str.startsWith("data:image/")) return true;
      if (/\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(str)) return true;
      return false;
    };

    const walkForImages = (obj: any) => {
      if (!obj) return;
      if (typeof obj === "string") {
        if (isImageData(obj)) imagesToParse.push(obj);
        return;
      }
      if (Array.isArray(obj)) {
        obj.forEach(walkForImages);
        return;
      }
      if (typeof obj === "object") {
        if (obj.type === "image" && obj.image) walkForImages(obj.image);
        else if (obj.type === "file" && (obj.mimeType?.startsWith("image/") || obj.mediaType?.startsWith("image/"))) {
          walkForImages(obj.data || obj.url);
        } else if (obj.contentType?.startsWith("image/")) {
          walkForImages(obj.url || obj.content);
        } else {
          if (obj.content) walkForImages(obj.content);
          if (obj.parts) walkForImages(obj.parts);
          if (obj.attachments) walkForImages(obj.attachments);
          if (obj.experimental_attachments) walkForImages(obj.experimental_attachments);
        }
      }
    };

    walkForImages(m);

    const uniqueImages = Array.from(new Set(imagesToParse));
    if (uniqueImages.length > 0) {
      console.log(`[chat] Found ${uniqueImages.length} image(s) in current message, processing with MinerU...`);
      for (const imgData of uniqueImages) {
        const mineruRes = await parseImageWithMinerU(imgData);
        if (mineruRes.success && mineruRes.markdown) {
          console.log(`[chat] MinerU extracted ${mineruRes.markdown.length} chars of Markdown content`);
          parts.push({
            type: "text",
            text: `\n\n[Thông tin bảng biểu & nội dung trích xuất từ ảnh đính kèm bằng MinerU OCR]:\n${mineruRes.markdown}\n`,
          });
        } else {
          console.warn(`[chat] MinerU extraction failed or empty:`, mineruRes.error || "No content");
        }
      }
    }

    // Sanitize parts for text-only providers (DeepSeek / custom)
    if (isTextOnlyProvider) {
      parts = parts.filter(
        (p: any) => p.type === "text" && typeof p.text === "string" && p.text.trim().length > 0,
      );
      delete (m as any).attachments;
      delete (m as any).experimental_attachments;
    }
    (m as any).parts = parts;
  }

  try {
    const fallbackChain: Array<{ provider: ProviderId; modelId: string }> = [
      { provider, modelId },
      { provider: "deepseek", modelId: "deepseek-chat" },
      { provider: "openai", modelId: "gpt-4o-mini" },
      { provider: "google", modelId: "gemini-3.6-flash" },
    ];

    let result: ReturnType<typeof streamText> | null = null;
    let lastError: unknown = null;

    for (const candidate of fallbackChain) {
      try {
        const candidateKey =
          candidate.provider === provider && apiKey
            ? apiKey
            : allowServerKeys
              ? process.env[
                  candidate.provider === "deepseek"
                    ? "DEEPSEEK_API_KEY"
                    : candidate.provider === "openai"
                      ? "OPENAI_API_KEY"
                      : "GEMINI_API_KEY"
                ] || ""
              : "";

        if (!candidateKey && candidate.provider !== provider) continue;

        const model = getModel(
          candidate.provider,
          candidate.modelId,
          candidateKey,
          candidate.provider === "custom" ? customEndpoint : undefined,
        );
        const providerOpts = getProviderOptions(candidate.provider, thinkingEnabled);

        const streamOpts: Parameters<typeof streamText>[0] = {
          model,
          messages: await convertToModelMessages(normalizedMessages),
          system: systemWithDate,
          stopWhen: stepCountIs(10),
          tools: {
            ...frontendTools(tools ?? {}),
            get_weather: getWeatherTool,
            analyze_forex: analyzeForexTool,
            compare_forex: compareForexTool,
            economic_calendar: economicCalendarTool,
            forex_session: forexSessionTool,
            forex_smc: forexSmcTool,
            forex_full: forexFullTool,
            forex_correlation: forexCorrelationTool,
            forex_web_analysis: forexWebAnalysisTool,
            show_plan: showPlanTool,
          },
          onError: ({ error }) => {
            console.error(
              `[chat] stream error provider=${candidate.provider} model=${candidate.modelId} thinking=${thinkingEnabled}`,
              error,
            );
          },
        };

        if (providerOpts) {
          (streamOpts as Record<string, unknown>).providerOptions = providerOpts;
        }

        result = streamText(streamOpts);
        break;
      } catch (err) {
        lastError = err;
        console.warn(`[chat] Candidate ${candidate.provider}:${candidate.modelId} failed, trying fallback...`);
      }
    }

    if (!result) {
      throw lastError || new Error("Failed to initialize AI stream across providers.");
    }

    return createUIMessageStreamResponse({
      stream: toUIMessageStream({
        stream: result.stream,
        onError: (error) => {
          console.error("[chat] UI stream error", error);
          return error instanceof Error ? error.message : "An error occurred.";
        },
      }),
    });
  } catch (error) {
    console.error("[chat] request failed", error);
    const message =
      error instanceof Error ? error.message : "Unexpected chat error";
    return Response.json(
      {
        error: message,
        code: "UPSTREAM",
        hint: `Kiểm tra API key và model "${modelId}" cho provider "${provider}".`,
      },
      { status: 502 },
    );
  }
}

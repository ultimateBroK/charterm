# Portfolio Hub — Chẩn đoán & Giải pháp thiết kế

> **Trạng thái:** đề xuất, chưa thực thi. Ngày đo: 2026-11-14, worktree đang có WIP từ session song song.
> **Phạm vi:** `/portfolio` — ba surface `?tab=` mặc định (MT5 Live), `?tab=backtest` (Trade Journal), `?tab=shadow` (Shadow & Biases) + 6 tab con của MT5.
> **Không đổi:** theme/token trong `app/globals.css`, route và query (`?tab=`, `?subtab=`), API `/api/mt5/*`, hợp đồng dữ liệu `Mt5AccountSummary` / `Mt5HistoryTrade`, i18n (chỉ thêm key, không đổi key cũ).
> **Có đổi:** số tầng điều hướng, thứ tự ưu tiên khối, cách trình bày bảng lệnh, các khối bị lặp, thang chữ.
> **Tham chiếu ngành:** §11 (10 luật + 5 anti-pattern có nguồn: FTMO, MFFU, Topstep, TradeZella, Tradervue, TradesViz, Edgewonk, EDGE Pro, NN/g).
> **Bản dựng hình:** `portfolio-redesign-2026.html` (cùng thư mục, dựng từ `scripts/build_portfolio_redesign_page.py`).

---

## 1. Kết luận ngắn

`/portfolio` hiện là **ba sản phẩm khác nhau dùng chung một route**. Mỗi tab tự dựng lại phần đầu trang: MT5 có banner + 4 thẻ tài khoản, Journal có banner riêng + 5 thẻ KPI, Shadow có banner riêng + 4 thẻ KPI. Cùng một tài khoản `$10,450.42` được kể lại ba lần bằng ba bộ component khác nhau (`Kpi`, `BentoStatCard`, `<div>` viết tay).

Hệ quả đo được: tab mặc định có **8 con số lớn trước biểu đồ đầu tiên**, `$450.42` xuất hiện **8 lần** trên một màn hình, và biểu đồ P&L chính nằm ngoài màn hình 720p. Journal render **64 thẻ lệnh** cùng lúc trong đó chữ `XAUUSD` lặp **64 lần**. Shadow đặt biểu đồ vốn (gần như trùng nhau) lên trên, đẩy phần so sánh có giá trị xuống dưới màn hình.

Đây là lỗi **kiến trúc thông tin** (cái gì là hero, cái gì lặp lại, tab nào thuộc về đâu), không phải lỗi mỹ thuật. Sửa bằng cách bỏ tầng và gộp khối, không bằng thêm hiệu ứng.

---

## 2. Bằng chứng đo được

Đo bằng chromium headless trên dev server (`--window-size`), ba kích thước **1680×1050**, **1280×720**, **430×932**; số liệu DOM lấy từ `--dump-dom` ở 1680.

| # | Hiện tượng | Bằng chứng (đo được) | Nơi phát sinh |
|---|---|---|---|
| 1 | Hai hàng tab trên một trang | CommandBar rendered 3 mục (MT5 · Journal · Shadow); trong trang MT5 còn 6 tab con (Overview · Positions 0 · History 64 · Rules · Calendar · MCP & Telegram Alerts) → **9 đích đến / 1 route** | `components/shell/command-bar.tsx:48`, `components/mt5/mt5-dashboard.tsx:166` |
| 2 | Số lớn trước dữ liệu | Tab mặc định: **9** phần tử `text-xl…5xl` chứa số, tất cả nằm trên biểu đồ đầu tiên (4 thẻ tài khoản + 4 thẻ hiệu suất + profit factor) | `account-summary-cards.tsx`, `trading-overview-card.tsx` |
| 3 | Một con số, tám lần | `$450.42` render **8 lần** trên cùng màn hình; `$10,450.42` **3 lần** — vì khi không có vị thế `freeMargin == equity`, cả hai thẻ in cùng một giá trị | `account-summary-cards.tsx:59-92` |
| 4 | Số vô nghĩa vẫn được tô màu | `MARGIN LEVEL 9,999.0%` + badge `SAFE` + thanh tiến trình đầy 100% khi `margin = 0` (chia cho 0 → hiển thị trần giá trị) | `account-summary-cards.tsx:52-66` |
| 5 | Biểu đồ chính ngoài màn hình | 1280×720: biểu đồ `Weekly Trade Distribution` bắt đầu ở ~y=553, biểu đồ `Daily Net Cumulative P&L` ở ~y=900 → **phải cuộn ~190 px** mới thấy xu hướng vốn | `trading-overview-card.tsx:852` |
| 6 | Nội dung dưới màn hình không có chỉ báo | `main` của `/portfolio` là `overflow-y-auto` (không cắt cụt như `/macro`) nhưng không có gradient/“còn N mục”; người dùng không biết còn 3 khối nữa phía dưới | `components/shell/desk-shell.tsx:182` |
| 7 | Journal dùng thẻ cho dữ liệu dạng bảng | **64** `data-trade-card` render cùng lúc (không virtualize), lưới 3 cột; `XAUUSD` lặp **64 lần**; dòng “Inspect M30 chart & reflections” lặp **64 lần** | `trade-journal-page.tsx:715` |
| 8 | Bức tường bộ lọc | 6 `Select` (time · outcome · direction · symbol · tag · category) + 2 hàng chip + ô search + toggle view = **10 control** trước danh sách | `trade-journal-page.tsx:92-101,600-700` |
| 9 | Shadow: evidence-free nhưng cùng trọng số | 4 thẻ bias hiển thị `HEALTHY · 0 trades` cạnh nhau, cùng kích thước với bias có dữ liệu; bảng so sánh **64 dòng** nằm cuối trang với **51** ô `$0.00` | `shadow-audit-dashboard.tsx`, `shadow-trade-inspection-dialog.tsx` |
| 10 | Biểu đồ chiếm chỗ không tương xứng | `aspectRatio={4.2}` ở vùng rộng ~1600 px ⇒ cao ~380 px cho hai đường gần trùng nhau (actual 450 / shadow 637) | `shadow-audit-dashboard.tsx:460` |
| 11 | Thang chữ tự phát | **333** chỗ `text-[Npx]` viết tay trong 28 file portfolio; **319** chỗ ≤ 11 px; **6** cỡ rời (9 · 9.5 · 10 · 11 · 12 · 13); nhỏ nhất **9 px** | toàn bộ `components/mt5/`, `components/portfolio/` |
| 12 | Mobile: một màn hình, một lệnh | 430×932 · Journal: 5 thẻ KPI chiếm **~520/932 px** trước danh sách, kết quả là chỉ **1 thẻ lệnh** hiện ra | `trade-journal-page.tsx:415` |
| 13 | Mobile: nhãn bị cắt | 430 px · MT5: thẻ thứ tư cắt thành “MARGIN LEV…”, tab con phải cuộn ngang (`overflow-x-auto` giấu scrollbar) | `account-summary-cards.tsx`, `mt5-dashboard.tsx:165` |
| 14 | Trọng lượng code của 3 surface | 7.588 dòng TSX: `trading-overview-card` 2.160 · `risk-guard-card` 1.553 · `shadow-trade-inspection-dialog` 1.040 · `shadow-audit-dashboard` 856 · `trade-journal-page` 964 | `components/mt5/`, `components/portfolio/` |

### Ngân sách chiều cao

```
720 px viewport
-  36 px  CommandBar (pointer-fine)
-  24 px  StatusBar
-   8 px  main padding (p-1)
= 652 px cho /portfolio   (không khoá zero-scroll → phần dư chỉ nằm dưới fold)

Tab mặc định tại 1680×1050:
   96 px  AccountSummaryCards (4 thẻ)      ← 4 số lớn
   48 px  Sub-nav 6 tab                     ← tầng thứ 2
  112 px  RiskGuardSummaryBar (GOAT)        ← 6 số trung
  118 px  4 thẻ hiệu suất                   ← 4 số lớn
  300 px  Weekly Distribution + 4 session   ← biểu đồ phụ chiếm chỗ của biểu đồ chính
  ~400 px Daily Net Cumulative P&L          ← biểu đồ DUY NHẤT đáng nhìn, nằm cuối
```

Không khối nào bị cắt, nhưng **thứ tự dọc đang xếp ngược với giá trị thông tin**: phần đắt nhất (đường vốn, khoảng cách tới giới hạn quỹ) nằm sau phần rẻ nhất (số dư, margin level).

---

## 3. Bảy lỗi gốc

### 3.1 Không có “một tài khoản”, chỉ có ba bản sao
Ba tab đều mở đầu bằng “tài khoản của bạn đang thế nào” theo ba cách khác nhau: `Kpi` (MT5), `BentoStatCard` (Journal), `<div class="glass-surface">` (Shadow). Không có khối nào là nguồn sự thật duy nhất, nên không khối nào có thể bị xoá mà không mất thông tin.

### 3.2 Không phân biệt “dữ liệu quyết định” với “dữ liệu tham khảo”
Với một prop trader, ba con số quyết định là: **còn bao nhiêu buffer ngày**, **còn bao nhiêu buffer tổng**, **còn bao xa tới target**. Hiện chúng nằm ở hàng thứ ba, cùng cỡ chữ với “Free margin”, “Margin level”, “Profit factor”, “Avg realized R:R” — những số chỉ để tham khảo.

### 3.3 Số dư bị in hai lần vì thiếu trạng thái rỗng
`freeMargin == equity` khi không có vị thế, và component không có nhánh “không có vị thế ⇒ hiển thị khác đi”. Kết quả: hai thẻ lớn in cùng một số, một thẻ thứ ba in `9,999.0%`, và thanh tiến trình đầy 100% ở một thông số không tồn tại. Trạng thái rỗng (0 vị thế) hiện đang được vẽ như trạng thái hoàn hảo.

### 3.4 Thẻ là định dạng mặc định cho dữ liệu bảng
64 lệnh đều là XAUUSD, mỗi lệnh một thẻ 3 tầng (header / price journey / footer) để chở 5 thông tin. Thẻ chỉ thắng bảng khi mỗi bản ghi có ảnh, mô tả dài, hoặc nhiều hành động — không phải ở đây. Cái mất: so sánh theo cột (pips với pips, R với R), nhóm theo ngày, và mật độ (12 lệnh/màn hình thay vì ~28).

### 3.5 Bộ lọc phình vì mỗi chiều dữ liệu được cấp một control
6 chiều lọc cùng hiển thị. Nhưng với một tài khoản chỉ có một symbol và 3 tháng dữ liệu, hai chiều (symbol, tag) gần như luôn ở giá trị mặc định — chúng chiếm chỗ thường trực để phục vụ thiểu số.

### 3.6 Phân tích hành vi đặt sai thứ tự
Shadow kể câu chuyện đúng nhưng ngược: KPI → biểu đồ hai đường gần trùng → 4 thẻ bias (3 thẻ rỗng) → công thức hành vi → **cuối cùng** mới tới bảng “lệnh nào lệch bao nhiêu”. Câu hỏi thật của người dùng là “tôi đã bóp lệnh nào”, và nó nằm ở dòng thứ 65.

### 3.7 Thang chữ không có hệ
6 cỡ rời rạc, 319/333 chỗ ≤ 11 px, sàn 9 px. Chữ số tabular (giá, pip, $) ở 9 px trên màn 1440p gần như không đọc được; trên mobile thì hoàn toàn vô nghĩa. Đây là hệ quả của việc mỗi khối tự chọn cỡ để “vừa khung”, thay vì khung co theo thang.

---

## 4. Nguyên tắc: một trục tài khoản, ba lớp sâu

1. **Một “Account Spine” duy nhất, dùng chung cho cả ba surface.** Chỉ spine được nói: vốn, hôm nay, buffer rủi ro, kỷ luật. Không tab nào được dựng lại phần này. Một trạng thái, một nơi, một kiểu chữ.
2. **Mỗi surface có đúng một hero.** MT5 = đường vốn. Journal = danh sách lệnh nhóm theo ngày. Shadow = bảng lệnh lệch. Hero chiếm **≥ 55% bề ngang** và là khối đầu tiên sau spine.
3. **Trần 6 số lớn / màn hình, và không số nào lặp.** Một giá trị chỉ được in một lần; nếu nó cần xuất hiện ở ngữ cảnh khác thì in dạng tham chiếu nhỏ (△, “= equity”).
4. **Không tab lồng tab.** Một hàng segmented (CommandBar) + một thanh công cụ trong từng surface. Thứ hiện là tab thứ hai phải trở thành filter hoặc section.
5. **Bảng cho dữ liệu bảng, thẻ cho mobile.** ≥ 768 px dùng bảng có header nhóm ngày; < 768 px dùng một cột thẻ gọn 2 dòng.
6. **Trạng thái rỗng là một thiết kế, không phải số 0.** Không vị thế ⇒ `—` + “không có rủi ro mở”, không phải `9,999%` + SAFE. Không đủ mẫu ⇒ “chưa đủ dữ liệu (0/5 lệnh)”, không phải `HEALTHY`.

---

## 5. Ba phương án

| | A. Xếp lại trong từng tab | **B. Spine + 3 lớp (khuyến nghị)** | C. Workspace đa cột |
|---|---|---|---|
| Việc làm | Giữ 3 tab + 6 tab con, chỉ đổi thứ tự thẻ và bỏ thẻ trùng | Thêm 1 Account Spine dùng chung; gộp tab con; Journal thành bảng; Shadow đảo thứ tự | Bỏ tab, chia màn hình: danh sách lệnh bên trái, chi tiết bên phải (kiểu mail client) |
| Số tầng điều hướng | 2 | 1 (+1 thanh công cụ) | 0 |
| Rủi ro | Thấp | Thấp–trung bình (đụng 5 file, không đụng API) | Cao (viết lại route + state) |
| Giải quyết lỗi # | 2, 3, 5 | 1–14 | 1–14 nhưng đổi thói quen dùng |
| Công sức | ~1 ngày | ~3–4 ngày | ~2 tuần |

**Khuyến nghị B.** Nó sửa được nguyên nhân (ba bản sao) chứ không chỉ sắp xếp lại triệu chứng, và không phải viết lại route — mọi tab hiện có vẫn tồn tại dưới dạng section/filter.

---

## 6. Đặc tả phương án B

### 6.1 Account Spine (khối mới, dùng chung)

Cao **~96 px** desktop / **~74 px** mobile. Bốn ô, mỗi ô một số lớn:

| Ô | Số lớn | Dòng phụ | Nguồn |
|---|---|---|---|
| Vốn | `$10,450.42` (equity) | `Bal $10,450.42 · #476790922 · 30d` + sparkline 30 ngày 64×20 px | `account.equity`, `history` |
| Hôm nay | `+$0.00` (floating) | `0 vị thế · realized hôm nay +$450.42` | `account`, `positions` |
| Buffer quỹ | `$1,450.42` (còn lại tới Max DD) | 3 meter 4 px: `Daily 0% · sàn $10,034 · reset 6h12m` · `Max 0% · sàn $9,000` · `Target 56% · cần $11,250` | `calculateRiskGuard` + `Prop Firm Reset Guard` |
| Kỷ luật | `92` | `20 vi phạm · 64 lệnh` | shadow report |

Luật:
- Ô “Buffer quỹ” là ô duy nhất được dùng màu cảnh báo (`--warn` ở 60–80% dùng, `--bear` ở > 80%). Ba ô còn lại chỉ `--bull`/`--bear` theo dấu P&L.
- Mỗi giới hạn phải in **ba thứ cùng lúc**: % của vốn ban đầu, số tiền tuyệt đối, và **ngưỡng tuyệt đối** của sàn (quỹ định nghĩa bằng %, trader suy nghĩ bằng $). Sàn ngày là **sàn động** (tính lại theo balance lúc reset) nên phải kèm **đồng hồ tới lần reset** — một thanh “daily loss” tĩnh sẽ sai ngay phiên sau. Nhãn đúng là “còn lại tới sàn ngày”, không phải “daily loss”.
- Khi `positions.length === 0`: ô “Hôm nay” in `phẳng` màu `--dim`, **không** in `$0.00` màu xanh.
- Khi `margin === 0`: margin level **không được render ở đâu cả** (không có ô nào cho nó). Nếu cần, nó là dòng phụ của ô Vốn: `margin 0 · free = equity`.
- Spine thay thế: `AccountSummaryCards` (4 thẻ), hàng KPI của `RiskGuardSummaryBar`, 5 thẻ KPI của Journal, 4 thẻ KPI của Shadow. Ba component đó **không bị xoá** — chúng được thu về một component `account-spine.tsx` và phần chi tiết chuyển vào tab Rules.

### 6.2 MT5 view

```
[ Spine 88px ]
[ thanh công cụ: Overview · Positions 0 · History 64      LIVE·1s   refresh ]
[ HERO: đường vốn tích luỹ (P&L ngày)  — 62% ngang, ≥ 320px cao, range chips ]
                                          [ rail 36%: Weekly dist (160px)
                                            + 4 phiên (compact list) ]
[ Hàng 3: 4 số phụ — Avg R:R · Win rate · PF · Avg win/loss   (một hàng, chữ 13px) ]
```

- Bỏ hẳn tầng tab con thứ hai bằng cách: `positions`/`history` là hai **section** cuối trang (chỉ render khi có dữ liệu), `rules` giữ nguyên route nhưng mở bằng button trên spine, `calendar` chuyển sang Journal, `integrations` chuyển vào Settings sheet (đã có).
- Biểu đồ tuần + phiên không còn là hai khối ngang hàng với đường vốn: chúng là rail, cao tối đa 160 px.
- Trần số lớn ở view này: 4 (spine) + 0 (rail chỉ chữ) + 4 số phụ cỡ 13 px = **4 số lớn**. Hiện tại: 8.

### 6.3 Journal

```
[ Spine ]
[ toolbar: [Tất cả 64][Đã đóng 64][Đang mở 0]   search   [Thời gian][Kết quả]   ⋯ Lọc thêm ]
[ BẢNG, nhóm theo ngày ]
  ▸ T5 13/11 · 6 lệnh · +$118.20 · luỹ kế +$458.46
    03:58  SELL 0.04  3898.98 → 3888.11    +108.7 pip   +$43.48   +1.6R
  ▸ T5 13/11 · ...
```

- Cột mặc định **5 + 1**: giờ · chiều/lot · vào → ra · pip · $ · R, cộng cột `tag` chỉ render khi lệnh có tag. `symbol` chỉ hiện khi filter = "tất cả symbol" (hiện tại 100% XAUUSD ⇒ cột bị ẩn, không phải lặp 64 lần).
- Header nhóm ngày là một hàng dính (`sticky top-0`), in tổng ngày + luỹ kế tới ngày đó. Đây là thứ thay cho biểu đồ trong trang.
- Header cột **dính** (`sticky top-0`), cột `giờ` dính khi cuộn ngang; hover cả hàng; filter đang bật phải hiện thành chip có chữ (không chỉ đổi màu).
- Click hàng → `ShadowTradeInspectionDialog` hiện có, **chuyển từ modal giữa màn hình sang panel trượt bên phải** (modal che đúng những hàng người dùng cần so sánh). Bước này ở P2 vì đụng 1.040 dòng dialog.
- “Khung nhìn” lưu được: bộ lọc + thứ tự cột + kiểu sắp xếp lưu thành view có tên (localStorage trước, server sau).
- Bộ lọc: search + 3 chip (thời gian · kết quả · symbol) + `⋯` mở 3 select còn lại. 10 control → 5.
- Mobile: một cột thẻ 2 dòng (giờ · chiều/lot · pip · $), không có dòng “Inspect M30 chart & reflections” (nó là hành động của dialog).
- View toggle `cards | table` giữ nguyên nhưng mặc định `table` ở ≥ 768 px, `cards` ở dưới.

### 6.4 Shadow & Biases

```
[ Spine ]
[ HERO: "Lệnh nào lệch bao nhiêu" — bảng xếp theo |Δ$|, top 10 + "xem tất cả 64" ]
[ rail: đường vốn actual vs shadow (160px, không aspectRatio) + 4 chỉ số bias ]
[ Xếp hạng bias theo $ thiệt hại: 1. Revenge 7 hit −$0 → 2. … ]
[ Toa thuốc: 1 hành động, 1 dòng ]
```

- Bảng so sánh lên đầu, xếp theo `|Δ$|` giảm dần — trả lời đúng câu hỏi người dùng hỏi.
- Biểu đồ: bỏ `aspectRatio`, đặt `h-40`; hai đường chỉ để xác nhận hình dạng.
- 4 thẻ bias → **một danh sách xếp hạng** theo `tần suất × |Δ$|`; bias không có mẫu hiển thị dòng mờ “chưa đủ dữ liệu (0/5)” ở cuối, không phải thẻ HEALTHY cỡ bằng thẻ có dữ liệu.
- "Toa thuốc hành vi" giữ nguyên nội dung, chỉ rút còn 1 hành động ưu tiên (hiện đang có nút "Xem chi tiết" mở danh sách).

### 6.5 Mobile (430 px)

- Spine gập thành **2 ô**: Vốn + Buffer quỹ (2 thứ duy nhất không thể cuộn qua). Ô "Hôm nay" và "Kỷ luật" chuyển vào dòng phụ.
- Thanh công cụ thành 2 chip cuộn được (không phải 6 chip + 3 nút).
- Journal: thẻ 2 dòng như 6.3. Shadow: hero là bảng (cột thu về 3: giờ · Δ$ · lý do).
- Không khối nào được rộng hơn 430 px: `min-w-0` + `truncate` ở mọi header; hiện `MARGIN LEV…` là bằng chứng thiếu.

### 6.6 Trạng thái rỗng / suy biến (bảng bắt buộc)

| Trường hợp | Hiện tại | Phải là |
|---|---|---|
| 0 vị thế | `MARGIN LEVEL 9,999.0%` + `SAFE` + thanh 100% | Ô không tồn tại; spine ghi `phẳng · 0 vị thế` |
| `freeMargin == equity` | Hai thẻ in `$10,450.42` | Một số; thẻ kia thành dòng phụ `free = equity` |
| Bias có 0 mẫu | Thẻ `HEALTHY · 0 trades` | Dòng mờ `chưa đủ dữ liệu (0/5)` |
| Session 0 lệnh | 4 thẻ phiên, 2 thẻ toàn `0 trades / 0% win` | Một dòng `Chưa có lệnh ở Asia/Outside tuần này` |
| Journal chưa lọc gì | 64 thẻ | 64 hàng bảng + header ngày |
| Mất kết nối MT5 | Vẫn vẽ số mock | `demo` watermark trên spine (đã có `MOCK_DEMO_ACCOUNT`) |

### 6.7 Ô ngày giao dịch — bốn trạng thái, không phải hai

Lịch tháng (đang là tab `Calendar`) chuyển thành chế độ "Theo ngày" của Journal, và ô ngày phải mã hoá **quan hệ giữa P&L và tuân thủ**, không chỉ P&L:

| Trạng thái | Nền | Nhãn phụ | Vì sao |
|---|---|---|---|
| Có lãi **và** đúng luật | `--bull` nhạt | `+$118` | Ngày tốt thật |
| Có lãi **nhưng phạm luật** | `--warn` nhạt + viền `--warn` | `+$90 · 2 vi phạm` | Ngày nguy hiểm nhất: thắng do phá luật là kiểu thắng blow account tiếp theo |
| Lỗ | `--bear` nhạt | `−$58` | |
| Không giao dịch | viền rỗng | `—` | Không tô xám như “ngày xấu”: đứng ngoài là hành vi đúng |

Đây là biến thể 4 trạng thái của EDGE Pro (xanh/đỏ/vàng), và nó khớp với luật gamification của desk: thưởng quy trình, không thưởng P&L. Nguồn dữ liệu đã có: `tag` của lệnh trong journal entry + `lib/desk/behavioral-bias-engine.ts` đã phân loại vi phạm theo từng lệnh.

### 6.8 Thang chữ & màu

- Thang mới (4 bậc, thay 6 cỡ hiện tại): label `11 px / 0.06em uppercase`, số lớn `26 px` (spine) hoặc `20 px` (hero), số bảng `13 px` mono, phụ `11 px`. Sàn tuyệt đối **11 px** — không còn 9 hoặc 9.5.
- Quy ước màu (giữ nguyên token, bỏ cách dùng trang trí): `--bull`/`--bear` chỉ cho P&L và pip; `--primary` chỉ cho trạng thái được chọn; `--warn` cho 60–80% buffer; `--bear` cho > 80%; `--info` chỉ cho đường shadow. Bỏ `text-cyan-400`/`text-amber-400`/`text-emerald-400` viết tay trong menu Export và thẻ bias (3 chỗ).
- Theme **đóng băng**: `git diff --stat app/globals.css` phải rỗng trong mọi commit của đợt này.

---

## 7. Bảng di trú khối

| Khối hiện tại | Nhà mới | Ghi chú |
|---|---|---|
| `AccountSummaryCards` (4 thẻ) | Account Spine, ô 1 + dòng phụ | Xoá `Margin level` khỏi màn hình chính |
| `RiskGuardSummaryBar` (GOAT strip) | Account Spine, ô 3 + tab Rules | Meter 4 px thay cho 6 dòng chữ |
| 5 thẻ KPI của `TradeJournalPage` | Account Spine (giá trị trùng) + toolbar Journal | Không còn KPI riêng cho Journal |
| 4 thẻ KPI của `ShadowAuditDashboard` | Account Spine (kỷ luật) + hero Shadow | `Delta P&L` = cột Δ của bảng |
| Tabs `Positions` / `History` | Section cuối trang MT5 | Chỉ render khi có dữ liệu |
| Tab `Calendar` | Filter "Theo ngày" của Journal + header nhóm | Không mất tính năng lịch tháng |
| Tab `MCP & Telegram Alerts` | Settings sheet → tab Integrations | Không mất cấu hình |
| Tab `Rules` | Giữ, mở từ button trên spine | Nội dung `RiskGuardCard` không đổi |
| `Weekly Trade Distribution` | Rail phải, 160 px | |
| Session cards (London/NY/…) | Rail phải, danh sách 4 dòng | Bỏ thẻ, giữ số |
| `Daily Net Cumulative P&L` | HERO 62% ngang | Thêm range chips ở header |
| Bảng so sánh Shadow (64 dòng) | HERO của Shadow, top 10 | Sắp theo Δ$ tuyệt đối |
| 4 thẻ bias | Danh sách xếp hạng theo $ thiệt hại | |

---

## 8. Lộ trình (3 đợt, commit theo nhóm)

**P0 — bỏ lặp, không đổi kiến trúc** (~1 ngày)
1. `feat(portfolio): account-spine dùng chung cho 3 surface` — component mới + thay 3 hàng KPI ở 3 nơi.
2. `fix(portfolio): bỏ số trùng và trạng thái rỗng` — margin level khi `margin=0`, `free=equity`, floating `$0.00` → `phẳng`, bias 0 mẫu, session 0 lệnh.
3. `refactor(portfolio): bỏ 4 thẻ KPI trùng trong Journal và Shadow`.

**P1 — hero đúng chỗ** (~2 ngày)
4. `refactor(mt5): đường vốn thành hero, weekly/session về rail` — tách `trading-overview-card` (2.160 dòng) thành 4 khối: `equity-hero`, `weekly-dist`, `session-list`, `perf-row`.
5. `feat(journal): bảng nhóm theo ngày thay lưới thẻ` — sticky day header, 5 cột, mobile 2 dòng.
6. `refactor(journal): 10 control lọc → 5` + `feat(shadow): bảng lệch lên hero, bias xếp hạng theo $`.

**P2 — hợp nhất điều hướng + mobile** (~1 ngày)
7. `refactor(mt5): 6 tab con → 1 thanh công cụ + section` (giữ alias `?subtab=` để link cũ không chết).
8. `feat(portfolio): layout mobile 2 ô + bảng 3 cột`.
9. `chore(portfolio): thang chữ 4 bậc, bỏ 9/9.5 px, bỏ màu accent viết tay`.

Mỗi commit chạy `bun run typecheck` + `bun run build`; không commit nào được chạm `app/globals.css`.

---

## 9. Checklist nghiệm thu

Đo lại bằng `chromium --headless=new --window-size=…--dump-dom` sau từng đợt:

- [ ] Số phần tử `text-xl…5xl` chứa số ở tab mặc định: **≤ 6** (hiện 9).
- [ ] `$450.42` xuất hiện **≤ 2 lần** trên một màn hình 1680×1050 (hiện 8); `$10,450.42` **1 lần** (hiện 3).
- [ ] Không còn chuỗi `9,999` trong DOM khi `margin = 0`.
- [ ] Biểu đồ đường vốn bắt đầu ở **y ≤ 320 px** tại 1280×720 (hiện ~900).
- [ ] Journal: `data-trade-card` = 0 ở ≥ 768 px; số hàng `tr` ≥ 20 trong viewport đầu.
- [ ] Journal: chữ `XAUUSD` xuất hiện **0 lần** trong danh sách khi filter symbol = tất cả + chỉ 1 symbol có dữ liệu.
- [ ] Shadow: bảng so sánh nằm **trước** biểu đồ trong DOM.
- [ ] Số control lọc ở Journal: **≤ 5** (hiện 10).
- [ ] `text-[Npx]` với N < 11 trong 28 file portfolio: **0** (hiện 319).
- [ ] Spine: mỗi giới hạn có đủ % + $ + ngưỡng sàn + đồng hồ reset (kiểm bằng mắt trên 1 ảnh chụp).
- [ ] Ô ngày: 4 trạng thái phân biệt được khi in grayscale (chụp màn hình, chuyển `--force-color-profile` hoặc desaturate) — không trạng thái nào chỉ khác nhau ở hue.
- [ ] 430×932: `document.scrollWidth <= 430` ở cả ba surface; không nhãn nào bị cắt còn “…” giữa từ.
- [ ] `git diff --stat app/globals.css` rỗng.
- [ ] `bun run typecheck` và `bun run build` xanh; `?tab=backtest|shadow|journal|quant` cũ vẫn mở đúng surface.

---

## 10. Không đổi / rủi ro

- **Không đổi** theme, route, API, cấu trúc i18n, `ShadowTradeInspectionDialog` (1.040 dòng, đang dùng tốt), và toàn bộ math rủi ro (`calculateRiskGuard`).
- **Rủi ro chính:** P1 tách `trading-overview-card.tsx` (2.160 dòng) dễ sinh regression ở tooltip/biểu đồ EvilCharts — làm từng khối, verify bằng screenshot trước/sau ở 3 kích thước, không tách một lần.
- **Rủi ro phụ:** bỏ tab con `?subtab=` sẽ chết link bookmarked → giữ map alias như `portfolio-quant-page.tsx` đang làm với `?tab=quant`.
- **Không làm:** không thêm palette, không thêm animation, không thêm chart mới. Đợt này chỉ bỏ, gộp và đổi thứ tự.

---

## 11. Tham chiếu ngành

Khảo sát dashboard prop-firm và journal thương mại (TradeZella, FTMO, MyFundedFutures, Topstep, Tradervue, TradesViz, Edgewonk, EDGE Pro) + NN/g về bảng và dashboard. Mỗi luật dưới đây đã được đối chiếu với đặc tả ở §6 — cột phải ghi nơi nó đã hoặc chưa được áp.

| Luật có nguồn | Áp ở đâu |
|---|---|
| **Một màn hình, ba dải, tám số đầu trang.** Số headline trên · phát hiện pattern giữa · chất lượng quy trình dưới; trần ~8 KPI ở view mặc định, dashboard tự cấu hình là lớp opt-in. ([TradeZella](https://www.tradezella.com/blog/trading-dashboard), [TradesViz](https://www.tradesviz.com/blog/custom-dashboard/)) | §6.1–6.2: spine 4 + perf row 4 = 8; sau đó không số lớn nào nữa |
| **Giới hạn quỹ in % vốn ban đầu + số tiền + ngưỡng tuyệt đối cùng lúc** — quỹ định nghĩa bằng %, trader suy nghĩ bằng $. ([FTMO Trading Objectives](https://ftmo.com/en/trading-objectives/)) | §6.1, luật 2 của spine |
| **Drawdown là "khoảng cách tới sàn", kèm biến thể giới hạn (static / EOD-trailing / intraday) và đồng hồ reset.** Sàn ngày của FTMO tính lại lúc 00:00 CE(S)T; MFFU tách EOD và trailing. ([MFFU dashboard](https://help.myfundedfutures.com/en/articles/8229980-navigating-your-dashboard), [MFFU parameters](https://help.myfundedfutures.com/en/articles/8528339-understanding-evaluation-parameters-at-myfundedfutures)) | §6.1, luật 3 — mới thêm sau khảo sát |
| **Meter tuyến tính, không dùng gauge tròn.** Gauge tốn chỗ và dựa vào góc — kênh định lượng yếu nhất. ([NN/g preattentive](https://www.nngroup.com/articles/dashboards-preattentive/)) | §6.1 meter 4 px; xem lại `EvilRadarChart` trong `trading-radar-cards` (radar hợp cho hồ sơ đa trục, không hợp cho một độ lớn) |
| **Không mã hoá độ lớn chỉ bằng màu** — ~8% nam giới có bất thường sắc giác; màu phải đi cùng độ dài, vị trí, nhãn chữ. ([NN/g](https://www.nngroup.com/articles/dashboards-preattentive/)) | §6.7 ô ngày 4 trạng thái (nền + nhãn phụ + viền); checklist có mục kiểm grayscale |
| **Lịch sử lệnh mặc định là bảng; lưới thẻ chỉ là chế độ review phụ**, và nếu dùng thẻ thì phải giữ field map cố định. ([NN/g data tables](https://www.nngroup.com/articles/data-tables/), [NN/g cards](https://www.nngroup.com/articles/cards-component/)) | §6.3 — đúng là lỗi 3.4 hiện tại |
| **Bảng: freeze header + cột định danh, filter hiển thị rõ và đang bật, lưu view có tên (sort/cột) theo người dùng.** ([TradesViz grid](https://www.tradesviz.com/blog/grid-complete-guide/)) | §6.3, ba gạch đầu dòng cuối |
| **Chi tiết lệnh mở bằng panel trượt phải, không phải modal giữa màn hình** — modal che mất các hàng đang so sánh. ([NN/g data tables](https://www.nngroup.com/articles/data-tables/)) | §6.3 — đổi ở P2 (dialog hiện tại 1.040 dòng) |
| **Mọi chỉ số hành vi phải quy ra tiền hoặc tên luật**: P&L của nhóm tuân thủ vs nhóm vi phạm, và $ thiệt hại mỗi vi phạm. ([TradeZella](https://www.tradezella.com/blog/trading-dashboard), [Edgewonk Tiltmeter](https://edgewonk.com/trading-psychology)) | §6.4 xếp hạng bias theo $; bảng lệch xếp theo Δ$ |
| **Ô ngày có bốn trạng thái**: lãi-đúng luật · lãi-phạm luật (vàng) · lỗ · không giao dịch. ([EDGE Pro](https://edgeprojournal.com/)) | §6.7 — mới thêm sau khảo sát |

### Anti-pattern đã xác nhận bằng nguồn

| Không làm | Nguồn | Liên quan |
|---|---|---|
| Thay bảng lệnh bằng lưới thẻ | [NN/g cards](https://www.nngroup.com/articles/cards-component/) | Đang là mặc định của Journal |
| Gauge tròn / dial cho drawdown | [NN/g preattentive](https://www.nngroup.com/articles/dashboards-preattentive/) | Chưa có, nhưng đừng thêm khi làm spine |
| Confetti / XP / badge / streak trên surface rủi ro — khuyến khích giao dịch quá mức | [BTJL, gamification of investments](https://btlj.org/2025/11/the-gamification-of-investments-a-comparative-approach-between-the-us-and-eu/) | Khớp luật "gamify quy trình, không gamify P&L" của desk |
| Slider cảm xúc không nối với kết quả | [TradesViz psychology](https://www.tradesviz.com/trading-psychology/) | Đừng thêm mood slider vào Shadow |
| Gọi sàn động là "daily loss" | [FTMO](https://ftmo.com/en/trading-objectives/) | Nhãn hiện tại trong `RiskGuardSummaryBar` |

### Ba điểm khảo sát làm thay đổi đặc tả

1. **Sàn động + đồng hồ reset** vào ô Buffer quỹ — nếu thiếu, con số "còn $1,450.42" vẫn đúng nhưng người dùng không biết khi nào nó đổi.
2. **Ô ngày 4 trạng thái** thay cho lịch tô màu theo P&L — biến tab `Calendar` từ "lịch thu nhỏ" thành công cụ kỷ luật.
3. **Panel trượt phải** thay modal cho chi tiết lệnh — hoãn sang P2 để không trộn rủi ro vào đợt bố cục.

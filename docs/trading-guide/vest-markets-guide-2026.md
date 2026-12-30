# Vest Markets: Cẩm nang toàn tập

**Bản lưu ngày 24/10/2026.** Các bảng phí, giới hạn, ví dụ và công cụ tính trong bài dùng quy tắc tại ngày thu thập. Đã kiểm tra đường dẫn tới [tài liệu Vest](https://docs.vestmarkets.com/) ngày 30/12/2026. Hãy đối chiếu phiên bản điều khoản áp dụng cho tài khoản của bạn.

> **Chủ đề:** Perpetual Futures | **Ký quỹ:** USDC Collateral (Base / Arbitrum)  
> **Cơ chế:** Cross Margin toàn sàn | **Chương trình:** Vest Capital (Evaluation & Instant) | **Cập nhật:** 24/10/2026

**Nguồn:** `docs.vestmarkets.com` (24 trang tài liệu chính thức) + `next.vestmarkets.com/faq` (63 câu hỏi) + Terms of Service & Prop Terms of Service.  
**Ngày thu thập:** 24/10/2026. Mọi con số dưới đây lấy nguyên từ tài liệu của Vest; chỗ nào tài liệu tự mâu thuẫn thì ghi rõ cả hai.

---

## 0. Nếu bạn chỉ có 60 giây

| Điều cần biết | Con số / Sự thật |
|:---|:---|
| Vest bán cái gì | Perpetual futures (hợp đồng vĩnh viễn) trên cổ phiếu Mỹ, ETF, crypto, hàng hoá, FX, chỉ số, thanh toán bằng USDC |
| Ký quỹ | Cross margin duy nhất, không có isolated margin. Toàn bộ số dư gánh mọi vị thế |
| Đòn bẩy | Primary tới **100x** (FX), ES 75x; Funded tới **75x** theo docs (FAQ lại ghi 50x) |
| Phí | Maker **0 bps**. Taker **0,0025%** (index/hàng hoá) hoặc **0,01%** (mọi thị trường khác) |
| Funding | Trả theo giờ, không phải phí sàn; crypto 10,95%/năm, CME index 0% |
| Vest Capital | Chương trình "funded": mua tài khoản một lần, giữ **80–95%** lợi nhuận |
| Max. Drawdown | **6%** cố định (đường eval), **2–4%** (Instant, luôn bằng đúng tiền bạn trả) |
| Daily Loss Limit | 3%, 4%, hoặc không (chọn lúc mua, reset **20:00 ET**, chỉ có trên đường eval) |
| Vi phạm | Đóng tài khoản **ngay và vĩnh viễn**. Không cảnh báo, không ân hạn |

> [!CAUTION]
> **Miễn trừ rủi ro mô phỏng & xung đột lợi ích (Prop Terms of Service):**
> Toàn bộ tài khoản Vest Capital (bao gồm cả Instant Funded) đều là **mô phỏng (simulated)**. Vest Exchange Inc. tuyên bố rõ ràng không có vốn thật nào được ủy thác, và các khoản thanh toán (payouts) không cam kết đến từ lợi nhuận giao dịch trực tiếp trên thị trường thực. Phí bạn trả là phí mua quyền tham gia chương trình.

---

## 1. Vest Markets là gì

Vest Markets là nền tảng giao dịch perpetual futures cho **hàng trăm thị trường** thuộc năm lớp tài sản, chạy trên một hệ thống thực thi và ký quỹ thống nhất. Cơ chế vay mượn từ crypto perp (không ngày đáo hạn, funding theo giờ) nhưng mở rộng sang cổ phiếu niêm yết NYSE/NASDAQ, ETF, chỉ số, hàng hoá và FX.

Đơn vị vận hành: **Vest Exchange Inc.**, công ty Panama. Vest Labs (đội xây dựng) có nền tảng market making độc quyền và được đầu tư bởi Coinbase, Jane Street, Selini, Amber, QCP, BBH, IVC, cùng lãnh đạo từ Citadel, BlackRock và HRT. Smart contract được kiểm toán bởi **OtterSec**.

### Mô hình giao dịch: bốn trụ

- **Cross margin toàn sàn.** Không có isolated margin ở bất kỳ thị trường nào, bất kỳ mức đòn bẩy nào. Lãi vị thế này bù lỗ vị thế kia.

> [!WARNING]
> **Rủi ro Cross Margin toàn sàn:** Vest Markets không hỗ trợ Isolated Margin ở bất kỳ thị trường hay mức đòn bẩy nào. Toàn bộ số dư tài khoản gánh chung cho mọi vị thế đang mở. Một vị thế bị âm nặng có thể kéo sụt toàn bộ tài khoản và kích hoạt thanh lý chéo!
- **USDC là tài sản ký quỹ duy nhất.** Nạp một lần, trade mọi thứ, không cần đổi asset để mở lệnh.
- **Thanh toán tức thời.** Khớp lệnh, PnL, số dư cập nhật ngay.
- **Quản trị rủi ro công khai.** Thanh lý dùng Mark Price, công thức công bố trên docs.

### Năm lớp tài sản

| Lớp | Nội dung | Ví dụ |
|:---|:---|:---|
| Indices | Chỉ số lớn dưới dạng perp | ES (S&P 500), NQ (Nasdaq 100), YM, RTY |
| Stocks | Hàng trăm cổ phiếu NYSE/NASDAQ + ETF | NVDA, TSLA, AAPL, SPY, QQQ, GLD |
| Crypto | Token lớn và altcoin | BTC, ETH, SOL, XRP, HYPE |
| Commodities | Kim loại, năng lượng, nông sản | GC (vàng), SI (bạc), CL (dầu), NG, HG |
| Forex | Cặp tiền chính và phụ | EUR-USD, GBP-USD, JPY-USD… |

### Thông số hợp đồng

| Thông số | Giá trị |
|:---|:---|
| Settlement | Hợp đồng linear 1:1, ký quỹ bằng USDC |
| Position limits | Không giới hạn khối lượng vị thế hay khối lượng lệnh |
| Margin requirement | Theo từng thị trường |
| Maintenance margin | **Bằng một nửa** initial margin |
| Ngày đáo hạn | Không có (giữ vô hạn, funding giữ giá bám spot) |

---

## 2. Hai loại tài khoản: Primary và Funded

Đây là chỗ dễ nhầm nhất. **Primary Account** là tài khoản tiền thật của bạn (nạp/rút USDC). **Funded Account** là tài khoản thuộc chương trình Vest Capital: bạn trả phí một lần, Vest cấp vốn danh nghĩa, bạn ăn chia lợi nhuận.

| Tiêu chí | Primary Account | Funded Account |
|:---|:---|:---|
| Nguồn vốn | USDC bạn nạp | Vest Capital cấp |
| Nạp thêm | Có (min 1 USDC) | **Không** (tài khoản funded không nhận nạp) |
| Đòn bẩy tối đa | 100x (tuỳ thị trường) | 75x theo docs (FAQ ghi 50x); ES 75x, NQ 50x |
| Mua được bằng tiền trong tài khoản? | — | Không. Phải trả qua Stripe, hoặc dùng Payout Balance |
| Rút tiền | Rút USDC ra ví ngoài | Không rút trực tiếp; phải **Claim Profit** về Primary trước |
| Phí giao dịch | Maker 0 / taker 0,0025–0,01% | Giống hệt Primary |
| Giới hạn | Không | Tối đa **10** tài khoản Live, **100** tài khoản Evaluation |
| API | Có | **Không** (cả Evaluation lẫn Live) |
| XRP, HYPE | Có | **Không** |

---

## 3. Đăng ký, nạp, rút

### 3.1 Ba cách đăng nhập

Không có username/password truyền thống. Chỉ có:

- **Email** hoặc **Google**: nhanh nhất, không cần ví; nạp qua onramp Coinbase hoặc chuyển USDC trực tiếp trên Base / Arbitrum One.
- **Ví (wallet)**: MetaMask, Rabby, Coinbase Wallet… hơn **500 ví** được hỗ trợ; nạp USDC từ ví trên chuỗi được hỗ trợ. Không cần email. Tài khoản ví vẫn mua được Vest Capital.
- Thời gian đăng ký: **dưới một phút**.

### 3.2 Nạp tiền

Nạp **chỉ bằng USDC**, và **chỉ vào Primary Account**.

| Kiểu tài khoản | Cách nạp | Mạng |
|:---|:---|:---|
| Email / Google | Chuyển USDC trực tiếp; hoặc *Fund with Crypto* (Relay qua Privy); hoặc *Fund with Card* (mua crypto bằng thẻ, tự quy đổi vào số dư) | Base, Arbitrum One |
| Wallet | Gửi USDC từ ví đang kết nối, chọn chuỗi ở bước nạp | Bất kỳ chuỗi nào hiện trong luồng nạp |

- **Tối thiểu: 1 USDC mỗi giao dịch.** Gửi on-chain dưới 1 USDC có thể **mất tiền**.
- **Không có mức tối đa.**
- Xử lý gần như tức thời. Nếu chưa thấy số dư: bấm **Process Deposit** trong mục Deposit → refresh → xoá cache, đăng nhập lại → liên hệ support kèm txID.
> [!IMPORTANT]
> **Lưu ý mạng lưới nạp rút USDC:**
> - Chỉ nạp **USDC nguyên bản (Native USDC)** qua 2 mạng được hỗ trợ: **Base** hoặc **Arbitrum One**. Nạp sai mạng hoặc token không được hỗ trợ (USDT, USDC.e) có thể dẫn đến thất thoát tài sản vĩnh viễn!
> - Tối thiểu **1 USDC mỗi giao dịch**; gửi dưới 1 USDC có thể mất tiền vĩnh viễn.
### 3.3 Rút tiền

- Rút USDC từ Primary ra ví ngoài. **Tối thiểu 1 USDC.**
- Bạn phải **tự nhập** địa chỉ ví, chọn chuỗi và số lượng. Nền tảng **không** tự route về địa chỉ bạn đã nạp.
- Lệnh rút **không thể đảo ngược hay thu hồi** sau khi gửi.
- Giới hạn **50.000 USD rolling 24 giờ**. Trong hạn mức: xử lý tức thời. Vượt hạn mức: lệnh đó bị giữ **24 giờ**.
- Tài liệu Withdrawals ghi: *"hiện tại có thời gian xử lý 24 giờ cho mọi lệnh rút"*, cần đọc kỹ trước khi cần tiền gấp.
- Chain: email/Google → Base và Arbitrum One; wallet → chuỗi hiện trên màn hình rút.
- Lịch sử: tab **Withdrawals** ở Portfolio (loại, số USDC, trạng thái, ngày giờ, txID on-chain).
- Lần rút đầu tiên không cần gì thêm, giống hệt các lần sau.

### 3.4 Claim Profit ≠ Withdrawal

Đây là hai bước khác nhau, không thay thế nhau:

| | Claim Profit | Withdrawal |
|:---|:---|:---|
| Tiền đi từ | Funded Account | Primary Account |
| Đi tới | Primary Account | Ví ngoài |
| Thời gian | **24 giờ** | Tức thời trong hạn mức $50k/24h; vượt → +24h |
| Giới hạn $50k | **Không** áp dụng | Áp dụng |
| Có thể huỷ | **Không** (gửi là xong) | Không |
| Số lần | Không giới hạn | Trong hạn mức |

Luồng đầy đủ để lấy tiền ra khỏi Vest: **Claim Profit** (Funded → Primary, 24h) → **Withdraw** (Primary → ví, tức thời/+24h). Có thể phải đóng vị thế/lệnh trước khi claim.

---

## 4. Thị trường và giờ giao dịch

### 4.1 Lịch theo lớp tài sản

| Lớp | Lịch |
|:---|:---|
| **Crypto** | 24/7, kể cả cuối tuần |
| **Cổ phiếu lẻ** | Phiên Regular, Pre-Market, Extended, Overnight từ Thứ 2 đến Thứ 6. Khoá từ **Thứ 6 20:00 ET** đến **Chủ nhật 20:00 ET** |
| **Index & Commodity futures** | Trade xuyên bảo trì CME 17:00–18:00 ET. Khoá từ **Thứ 6 17:00 ET** đến **Chủ nhật 18:00 ET** |
| **FX** | Giờ hành chính Thứ 2–Thứ 6, khoá cuối tuần |

**Vị thế giữ qua khoá cuối tuần vẫn mở**, nhưng không thể sửa, tăng, hay đóng cho tới khi thị trường mở lại. Đòn bẩy và gap mở cửa là rủi ro thật, không phải lý thuyết.

### 4.2 Thông báo sàn đang hiệu lực (24/10/2026)

- **23/10/2026:** từ **Thứ 2, 26/10, 16:00 ET**, 20 thị trường chuyển sang **reduce-only**; vị thế còn mở sẽ bị đóng **Thứ 6, 30/10, 16:00 ET**. Danh sách: ALAB, ARM, BB, BE, BMNR, CBRS, CRCL, CRDO, DRAM, GLW, KLAC, LITE, LRCX, NOK (Nokia), ONDS, PENG, RGTI, RKLB, RIVN, USAR (đều hậu tố `-USD-PERP`).
- **14/10/2026:** từ 19/10, 16:00 ET, reduce-only: CRSR, NOK (Norwegian Krone), SEK, SIL, TSEM; đóng vị thế 30/10, 16:00 ET.

Đây là lý do phải đọc **Exchange Notices** trước khi giữ vị thế dài ngày: thị trường có thể bị delist trong khi bạn đang giữ.

---

## 5. Đòn bẩy, cross margin, và toán ký quỹ

### 5.1 Công thức gốc

```text
Portfolio Value = Collateral + Total Realized PnL + Total Unrealized PnL
Leverage        = Total Notional Value / Portfolio Value
Initial Margin  = Σ (Position Size × Index Price × Initial Margin Ratio)
Maintenance     = ½ × Initial Margin
```

Ba hệ quả cần nhớ:

- Đòn bẩy là **con số của cả danh mục**, không phải của từng lệnh. Mở thêm vị thế làm thay đổi đòn bẩy toàn tài khoản.
- Với **cùng một khối lượng và cùng một biến động giá**, đô-la PnL **không đổi** khi bạn đổi đòn bẩy. Đòn bẩy chỉ đổi **số tiền ký quỹ** bị giữ.
- Portfolio value tụt dưới maintenance → **thanh lý**.

### 5.2 Ví dụ danh mục

Vốn 10.000 USDC, chưa có lãi/lỗ thực hiện, một vị thế đang lỗ 200:

```text
Portfolio Value = 10.000 + 0 − 200 = 9.800
Notional 50.000 (0,5 BTC @ 100.000) → Leverage = 50.000 / 9.800 ≈ 5,10x
```

### 5.3 Đòn bẩy tối đa theo lớp (Primary / Funded)

| Lớp | Ví dụ | Primary | Funded |
|:---|:---|:---:|:---:|
| FX | EUR-USD-PERP | 100x | 5x |
| Index | ES-PERP | 75x | 75x |
| Index | NQ / RTY / YM | 50x | 50x |
| Crypto | BTC-PERP | 50x | 25x¹ |
| Crypto | ETH-PERP | 50x | 15x |
| Crypto | SOL-PERP | 20x | 10x |
| Crypto | XRP / HYPE | 10x / 5x | **Không có** |
| Equity (blue-chip) | NVDA, MSFT, SPY, QQQ | 25–50x | 5x (NVDA 25x) |
| Equity (small/volatile) | ALAB, ONDS, CRSR | 5x | 5x |
| Metal | GC-PERP | 25x | 25x |
| Metal | SI / HG / PL | 25x | 5x |
| Energy | CL-PERP | 10x | 10x |
| Energy | BZ / NG | 10x | 5x |

¹ Bảng chi tiết ghi BTC 25x nhưng đoạn ghi chú ngay dưới lại viết "BTC and ETH have a 15x maximum on Funded Accounts". Hai chỗ trong cùng một trang docs nói khác nhau, nên coi 15–25x là vùng cần kiểm tra lại trên UI trước khi vào lệnh. Bảng đầy đủ 90+ thị trường ở Phụ lục A.

Các thị trường thanh khoản thấp hoặc biến động cao bị chặn trần đòn bẩy thấp hơn BTC và chỉ số lớn. Đòn bẩy đặt theo từng thị trường, hiện ở đầu trang trade.

### 5.4 Quy đổi từ CME futures sang Vest

Vest tính bằng **đơn vị thị trường**, không phải số hợp đồng CME. Trên ES và NQ, **1 đơn vị Vest = 1 USDC mỗi 1 điểm giá**.

| Vị thế CME | Thị trường Vest | Số đơn vị Vest | PnL mỗi 1 điểm |
|:---|:---:|:---:|---:|
| 1 MES (Micro E-mini S&P) | ES | 5 | 5 USDC |
| 1 ES (E-mini S&P) | ES | 50 | 50 USDC |
| 1 MNQ (Micro Nasdaq) | NQ | 2 | 2 USDC |
| 1 NQ (E-mini Nasdaq) | NQ | 20 | 20 USDC |

Ví dụ: 3 MES = 15 đơn vị ES; 3 MNQ = 6 đơn vị NQ. Với ES giá 6.000 và 5 đơn vị: notional = 30.000 USDC; ở 10x, ký quỹ ban đầu ≈ 3.000 USDC trước phí. ES chạy 10 điểm → lãi/lỗ gộp 50 USDC. Rủi ro theo stop: 5 đơn vị × 20 điểm = 100 USDC trước phí, funding, slippage.

> [!TIP]
> **Lưu ý đơn vị Notional trên Form lệnh:** Khi ô Amount để đơn vị **USDC**, đó là giá trị danh nghĩa (**Notional value**), không phải số tiền ký quỹ! Ký quỹ thực tế ước tính $= \text{Notional} \div \text{Đòn bẩy}$. Hãy kiểm tra kỹ trước khi bấm mở vị thế.

---

## 6. Loại lệnh và quản trị lệnh

### 6.1 Ba loại lệnh

- **Market:** khớp ngay ở giá tốt nhất trên sổ lệnh. Dùng khi tốc độ quan trọng hơn giá (ra tin, thoát gấp).
- **Limit:** khớp ở giá bạn đặt hoặc tốt hơn; không đảm bảo khớp. Nghỉ trên sổ lệnh theo TIF, hoặc khớp ngay nếu marketable.
- **Scale:** chia một lệnh lớn thành nhiều lệnh limit ở các mức giá bậc thang giữa giá bắt đầu và giá kết thúc. Giảm tác động thị trường, cải thiện giá khớp trung bình khi vào/thoát dần. Không có ô TP/SL ở form Scale.

### 6.2 Time in Force

| TIF | Hành vi | Dùng khi |
|:---|:---|:---|
| **GTC** (Good Til Cancel) | Nghỉ trên sổ tới khi khớp hoặc bạn huỷ | Lệnh chờ thụ động |
| **IOC** (Immediate or Cancel) | Khớp phần có sẵn, huỷ phần còn lại | Muốn khớp ngay phần khớp được |
| **FOK** (Fill or Kill) | Khớp toàn bộ ngay, hoặc huỷ sạch (không khớp một phần) | Khối lượng bắt buộc đủ mới có nghĩa |
| **ALO** (Add Liquidity Only) | Post-only: chỉ vào sổ, không lấy thanh khoản | Muốn chắc chắn ăn phí maker 0% |

Market mặc định **IOC**; Limit và Scale mặc định **GTC**.

### 6.3 Tuỳ chọn lệnh

- **Reduce Only:** chặn lệnh mở vị thế ngược chiều. Nếu lệnh không làm giảm/đóng vị thế, nó bị từ chối trước khi gửi. Dùng khi cắt lời/lỗ và không muốn vô tình lật chiều.
- **TP / SL:** kích hoạt tại giá trigger, **không phải giá khớp đảm bảo**. Có thể đặt dạng limit hoặc market, gắn lúc vào lệnh (toggle trên form Market/Limit) hoặc thêm sau từ Portfolio → *Adjust SL/TP*.
- **Fail Price:** trên Funded Account, form hiển thị giá làm bạn vi phạm risk limit. Trên Primary, nhãn tương ứng là **Liq. Price (Mark)**. Đây là ô phải nhìn trước khi bấm gửi: nếu Fail Price quá gần giá hiện tại, giảm size hoặc giảm đòn bẩy.

### 6.4 Khớp lệnh

Ưu tiên **giá–thời gian**: giá tốt hơn khớp trước, cùng giá thì ai gửi trước khớp trước. GTC có thể khớp một phần và phần còn lại nghỉ; IOC khớp phần có sẵn rồi huỷ; FOK không cho khớp một phần. Phí tính **theo từng lần khớp**.

---

## 7. Phí và funding

### 7.1 Phí giao dịch

| Loại | Mức phí | Ghi chú |
|:---|:---:|:---|
| **Maker** | **0 bps (0%)** | Mọi thị trường, mọi phiên, kể cả lệnh API |
| **Taker (index & hàng hoá)** | **0,0025%** (0,25 bps) | Mọi phiên |
| **Taker (mọi thị trường còn lại)** | **0,01%** (1 bp) | Mọi phiên |
> [!TIP]
> **Mẹo tối ưu phí giao dịch:** Maker fee trên Vest Markets luôn là **0 bps (0%)** trên mọi thị trường. Hãy ưu tiên sử dụng lệnh Limit với cờ **ALO (Add Liquidity Only / Post-only)** để đảm bảo vị thế luôn được khớp dưới dạng maker và hoàn toàn miễn phí giao dịch.

### 7.2 Funding: bản chất và công thức

Funding **không phải phí sàn**: nó là khoản chuyển giữa người giữ long và short để kéo giá perp bám giá index. Funding dương → long trả short. Funding âm → short trả long.

Tính liên tục trong giờ nhưng **thanh toán mỗi giờ**. Công thức giờ:

```text
I = lãi suất năm × H / (365 × 24)
Funding rate mỗi giờ = [P + clamp(I − P, −K·I, +K·I)] / H
```

`P` = premium index trung bình giờ trước, `H` = khoảng chuẩn hoá (giờ), `K` = 1 cho mọi thị trường, `clamp` giới hạn **phần điều chỉnh** chứ không giới hạn funding rate cuối.

| Loại thị trường | Lãi suất năm | H |
|:---|:---:|:---:|
| Crypto | 10,95% | 24 giờ |
| CME index futures | 0% | 48 giờ |
| CME futures khác (FX, hàng hoá) | 0% | 120 giờ |
| Mọi thị trường còn lại | 5% | 120 giờ |

Với CME futures, `I = 0` nên công thức rút gọn còn `Funding rate = P / H`.

### 7.3 Hai ví dụ có số

**NQ, vị thế 1,25 triệu USD, premium 0,12%/giờ:**

```text
I = 0% → clamp = 0 → funding rate = 0,12% / 48 = 0,0025%/giờ
Payment = 1.250.000 × 0,000025 = 31,25 USDC/giờ
```

Long trả 31,25 USDC mỗi giờ; short cùng size nhận đúng số đó.

**BTC, vị thế 1 triệu USD, premium 0,12%/giờ:**

```text
I = 10,95% × 24 / 8.760 = 0,03%
Điều chỉnh chưa kẹp = 0,03% − 0,12% = −0,09%
Kẹp về [−0,03%, +0,03%] → −0,03%
Funding rate = (0,12% − 0,03%) / 24 = 0,00375%/giờ
Payment = 1.000.000 × 0,0000375 = 37,50 USDC/giờ
```

Con số 1,25 triệu / 1 triệu là **notional theo giá index**, không phải ký quỹ. Đổi đòn bẩy mà giữ nguyên size thì funding **không đổi**.

### 7.4 Premium index

```text
Premium = [max(Buy impact − Index, 0) − max(Index − Sell impact, 0)] / Index
```

Giá impact là giá khớp trung bình của một lệnh mô phỏng cỡ `100 USD / initial margin ratio`. Chỉ mẫu nào cả hai chiều mua–bán đều khớp được mới được tính.

---

## 8. Thanh lý và sai lệch lãi

- **Mid Price** dùng cho PnL chưa thực hiện và số dư.
- **Mark Price** dùng **chỉ** cho thanh lý.
- Vị thế bị thanh lý khi **equity tụt dưới maintenance margin** (một nửa initial margin).
- Lãi thực nhận thấp hơn lãi chưa thực hiện hiển thị là do **slippage và spread** lúc khớp. Có thể chỉnh cài đặt slippage để giảm chênh lệch, nhưng không bao giờ về 0.
- Lệnh đang chờ: xem ở tab **Open Orders** (Portfolio) hoặc trang Market, huỷ từng lệnh bất kỳ lúc nào.

---

## 9. Vest Capital: chương trình funded

### 9.1 Hai con đường

| | **With Evaluation** | **Instant Account** |
|:---|:---|:---|
| Đường tới Live | Vượt Evaluation Phase (vốn mô phỏng) | Live ngay khi thanh toán xong |
| Profit goal | 1-Step: 10% hoặc 20%; 2-Step: 10% rồi 5% | Không có |
| Risk rules | Max. Drawdown 6% cố định + DLL (3%, 4%, hoặc không) | **Chỉ** Max. Drawdown (2–4%) |
| Profit split | **80%** hoặc **90%** (chọn lúc mua) | **95%** cố định |
| Vốn | 5.000 – 25.000 USD | 500 – 25.000 USD |
| Cấu trúc | Silver / Gold / Platinum; 1-Step tuỳ biến hoặc 2-Step cố định | Theo size, không tier |
| Phù hợp | Người muốn tự chỉnh risk/reward và tin mình đạt target | Người muốn vốn thật ngay, không cấu hình |

Cả hai đều thành **Funded Account** khi Live, cùng môi trường giao dịch, cùng luồng Claim Profit.

### 9.2 Evaluation: bậc và giá

Max. Drawdown **luôn 6%** bất kể bạn chọn target/DLL/split nào:

| Tier | Vốn | Max. Drawdown | Sàn |
|:---|---:|---:|---:|
| Silver | 5.000 | 300 | 4.700 |
| Gold | 10.000 | 600 | 9.400 |
| Platinum | 25.000 | 1.500 | 23.500 |

Giá 12 tổ hợp (Profit Target × DLL × Split):

| Target | DLL | Split | Silver 5k | Gold 10k | Platinum 25k |
|:---:|:---:|:---:|---:|---:|---:|
| 10% | 3% | 80/20 | 40 | 80 | 210 |
| 10% | 3% | 90/10 | 48 | 96 | 252 |
| 10% | 4% | 80/20 | 60 | 110 | 280 |
| 10% | 4% | 90/10 | 72 | 132 | 330 |
| 10% | không | 80/20 | 75 | 150 | 375 |
| 10% | không | 90/10 | 90 | 180 | 450 |
| 20% | 3% | 80/20 | 25 | 50 | 130 |
| 20% | 3% | 90/10 | 30 | 60 | 156 |
| 20% | 4% | 80/20 | 33 | 65 | 170 |
| 20% | 4% | 90/10 | 40 | 78 | 204 |
| 20% | không | 80/20 | 50 | 95 | 250 |
| 20% | không | 90/10 | 60 | 114 | 300 |

Đọc bảng này theo một hướng duy nhất: **target 20% rẻ hơn target 10%** (vì khó hơn), **DLL chặt thì đắt hơn** (vì dễ chết hơn), **split 90% đắt hơn split 80%**. Platinum 25k, target 20%, DLL 3%, split 80/20 = **130 USD** cho 25.000 vốn danh nghĩa.

### 9.3 Instant: bốn size, giá = Max. Drawdown

| Vốn | Phí một lần | Max. Drawdown | Tỷ lệ | Sàn |
|---:|---:|---:|:---:|---:|
| 500 | **10** | 10 | 2% | 490 |
| 5.000 | **200** | 200 | 4% | 4.800 |
| 10.000 | **400** | 400 | 4% | 9.600 |
| 25.000 | **1.000** | 1.000 | 4% | 24.000 |

Size 500 là ngoại lệ: 2% chứ không 4%. Instant **không có DLL** ở bất kỳ giai đoạn nào, chỉ một sàn Max. Drawdown duy nhất.

### 9.4 Cơ chế hai sàn rủi ro

**Max. Drawdown (MDD)** là sàn **cố định**, đặt một lần khi tạo tài khoản, tính theo **vốn ban đầu**, không bao giờ dịch lên theo lãi, không dịch xuống thêm theo lỗ. Equity chạm hoặc xuyên sàn → đóng tài khoản ngay.

**Daily Loss Limit (DLL)** chỉ có trên đường eval, nếu bạn chọn. Reset **20:00 ET** mỗi ngày:

```text
Reset balance  = số dư + ký quỹ đã giữ (reserved collateral), KHÔNG gồm PnL chưa thực hiện
Daily floor    = Reset balance × (1 − rate) + net chuyển khoản phi giao dịch kể từ reset
```

- Equity hiện tại (**có** PnL chưa thực hiện) bị so với floor đó.
- Giữa hai lần reset, PnL giao dịch **không** làm dịch floor.
- Rút tiền **hạ** floor đúng bằng số rút; tiền vào **nâng** floor đúng bằng số vào (dollar-for-dollar).
- **Bằng đúng floor không bị coi là vi phạm**; thấp hơn mới chết.

Ví dụ Platinum 25k, DLL 4%:

| Tình huống | Reset balance | Floor |
|:---|---:|---:|
| Ngày đầu | 25.000 | 24.000 |
| Đang lãi chưa thực hiện 2.000 (equity 27.000) | 25.000 (không đổi) | 24.000 (không đổi) |
| Reset hôm sau khi đã thực hiện lãi lên 27.000 | 27.000 | 25.920 |
| Rút 500 sau reset 25.000 | 25.000 | 24.000 − 500 = 23.500 |

Sàn MDD trong ví dụ này vẫn đứng nguyên **23.500**. Hai sàn cùng tồn tại; ai tới trước thì chết trước.

### 9.5 Vi phạm = mất tài khoản

Đóng **ngay lập tức và vĩnh viễn**, dù vi phạm MDD hay DLL, dù đang Evaluation hay đã Live. Không cảnh báo, không ân hạn, không khôi phục. Muốn trade lại: **mua tài khoản mới**.

### 9.6 Fail Price hiển thị gì

| Loại tài khoản | Fail Price = giá chạm |
|:---|:---|
| Instant, hoặc eval chọn "No DLL" | Sàn **Max. Drawdown** |
| Eval khác | **MDD hoặc DLL (cái nào tới trước)** |

---

## 10. Claim Profit và chi trả

- Claim từ trang Portfolio của **Live Funded Account**; có thể phải đóng vị thế/lệnh trước.
- Split áp **tại thời điểm claim**, phẳng, không phí, không khấu trừ thêm. Tỷ lệ chốt lúc mua, không đổi khi lên Live.
- **24 giờ** cho mọi lần claim, không phân biệt tuổi tài khoản.
- **Không giới hạn số lần, không giới hạn số tiền.** Hạn mức $50k/24h chỉ áp cho withdrawal, không áp cho claim.
- Claim **không thể huỷ** sau khi gửi.
- Nhận bằng USDC vào Primary, từ đó trade tiếp, giữ, hoặc rút ra ví.
- **Payout Balance** (mới): có thể mua Funded Account bằng số dư này, gồm lợi nhuận đã claim + hoa hồng affiliate. Tiền nạp vào **không** dùng được.

---

## 11. Luật chơi và giới hạn cần nhớ

| Hạng mục | Quy định |
|:---|:---|
| Số tài khoản Live | Tối đa **10** (gộp cả hai đường; Instant tính ngay từ lúc mua) |
| Số tài khoản Evaluation | Tối đa **100** |
| Thị trường bị chặn trên funded | **XRP, HYPE** |
| API trading | **Không** trên bất kỳ tài khoản funded nào |
| Nạp vào funded | **Không** |
| Số ngày giao dịch tối thiểu | **Không có** (pass nhanh bao nhiêu cũng được) |
| Giới hạn thời gian | **Không có** |
| Consistency rule | **Không có** (không giới hạn % lãi đến từ một ngày) |
| Giao dịch tin tức | **Được phép** (mở và giữ trước/trong/sau tin) |
| Scalping, HFT | **Được phép** |
| Điều bị cấm | Phối hợp/né hệ thống giữa nhiều tài khoản funded (ví dụ mở hai chiều đối nghịch trên hai tài khoản), thao túng giá/oracle/funding, khai thác lỗi kỹ thuật, dùng VPN để lách giới hạn |
| Hoàn tiền | Trong **3 ngày** kể từ khi mua, **với điều kiện chưa đặt lệnh nào**. Trượt eval không được hoàn. Hoàn qua Stripe 5–10 ngày làm việc |
| Hỗ trợ | Intercom (icon tai nghe trên header / More > Contact Support) hoặc support@vestmarkets.com |

Giới hạn đòn bẩy trên funded: docs ghi **50x** trong FAQ và **75x** trong trang Cross Margin; bảng chi tiết cho ES 75x, NQ 50x. Thực tế tuỳ thị trường, nên luôn đọc con số trên trang trade.

---

## 12. Những điều tài liệu nói nhỏ, và rủi ro thật

### 12.1 Vest Capital là chương trình mô phỏng

> [!CAUTION]
> **Trích dẫn trực tiếp từ Vest Prop Terms of Service (14/10/2026):**
> - *"All Accounts, including Instant Funded Accounts, are simulated. No real trading capital, assets, margin, or collateral are credited or entrusted to you."*
> - *"We do not represent that payouts are funded by profitable live trading."*
> - *"Instant Funded Account … is a virtual Program designation, not an account containing assets funded for your benefit or authorizing you to execute live trades."*

Nghĩa là: phần "vốn thật của Vest" trong tài liệu marketing và phần "mô phỏng" trong điều khoản là hai cách nói về cùng một thứ ở hai cấp pháp lý khác nhau. Phí bạn trả mua **quyền tham gia chương trình và quyền được trả thưởng theo luật chơi**, không mua tài sản. Điều khoản cũng tự khai báo xung đột lợi ích: Vest thu phí truy cập, tự kiểm soát tham số mô phỏng và tự xét kết quả, và không có nghĩa vụ đặt lợi ích của bạn lên trên lợi ích của họ. Payout **được trả**, nhưng không được bảo đảm bằng một quỹ tài sản tách biệt.

Đọc thêm: phí không hoàn lại nếu bạn đã trade; tài khoản có thể bị đóng vì vi phạm "Program Rules" do Vest đặt và có thể sửa bất kỳ lúc nào.

### 12.2 Danh sách "Prohibited Jurisdiction" không thống nhất

| Văn bản | Cấm |
|:---|:---|
| Terms of Service (site) | Cuba, Bắc Triều Tiên, Iran, Nga, Syria, **Vương quốc Anh**, **Hoa Kỳ** (kể cả Puerto Rico, Guam, Samoa thuộc Mỹ, quần đảo Virgin…) |
| Prop Terms of Service | Cuba, Bắc Triều Tiên, Iran, Nga, Syria, **Philippines** |

Hai văn bản trên cùng một trang docs, cùng một công ty, hai danh sách khác nhau; và bản site thì cấm Mỹ/Anh trong khi sản phẩm lại quảng cáo cổ phiếu NYSE/NASDAQ. Ai sống ở vùng bị cấm trong bất kỳ văn bản nào nên coi mình **không đủ điều kiện**, vì Vest có quyền đóng tài khoản theo "Program Rules" của họ. Người dùng Việt Nam không nằm trong danh sách cấm của cả hai văn bản.

### 12.3 Pháp lý và tranh chấp

- Luật điều chỉnh: **Panama**. Mọi hoạt động được coi là diễn ra tại Panama.
- **Trọng tài ràng buộc** + **waiver class action**, waive quyền xét xử bởi bồi thẩm đoàn.
- Vest có quyền **tạm ngưng/đóng tài khoản** theo quyết định riêng, kể cả khi nghi thao túng hoặc để bảo vệ hệ thống.
- Miễn trừ trách nhiệm với mất mát do lỗi code, smart contract, exploit; giá hiển thị có thể sai và "bạn phải tự kiểm chứng".

### 12.4 Lịch sử sự cố (Incident Reports)

| Ngày | Sự việc | Xử lý |
|:---:|:---|:---|
| 30/06/2026 | Lỗi giá EWY lúc mở cửa cổ phiếu → giá khớp lệch, PnL sai cho ~20 tài khoản | Vá lỗi, điều chỉnh lại PnL |
| 08/06/2026 | Lỗi giá phiên qua đêm Chủ nhật, nặng nhất ở ES: lệnh lớn gây biến động giá bất thường, có tài khoản bị thanh lý oan | Vá lỗi; **bồi thường chi phí thanh lý** do bug |
| 15/04/2026 | Lỗi cấu hình tham số market maker + lệch đồng bộ deploy → giá sai, ~90 lệnh bị thanh lý oan, ~10% tài khoản ảnh hưởng | Dừng toàn bộ matching engine, rollback về snapshot 14:30 UTC, phục hồi 22:00, hoàn nguyên tài khoản |

Ba sự cố giá trong sáu tháng trên một sàn perpetual là dữ kiện cần đưa vào quyết định: đây là rủi ro **hệ thống**, không phải rủi ro thị trường, và không thể phòng bằng stop loss.

### 12.5 Những điểm ma sát vận hành

- **Reduce-only hàng loạt:** thị trường có thể bị chuyển reduce-only và đóng vị thế theo lịch, kể cả khi bạn không muốn.
- **Khoá cuối tuần:** vị thế non-crypto không quản lý được từ 17:00/20:00 ET Thứ 6 tới Chủ nhật.
- **Rút tiền:** tài liệu withdrawals ghi hiện có thời gian xử lý 24h cho mọi lệnh rút, nên đừng lên kế hoạch dùng tiền trong ngày.
- **Slippage:** chênh lệch giữa lãi hiển thị và lãi thực nhận là bình thường.
- **Funding âm/dương đều có:** vị thế giữ lâu có thể bị funding ăn mòn dù giá đứng yên.
- **Không có bảo hiểm rủi ro đối tác:** tiền là USDC trên nền tảng, không có bảo lãnh kiểu ngân hàng.

---

## 13. Thực chiến: chọn gói, size lệnh, kỷ luật

### 13.1 Chọn gói theo mục tiêu, không theo giá

| Bạn là ai | Nên chọn | Lý do |
|:---|:---|:---|
| Mới, muốn thử hệ thống với chi phí nhỏ nhất | Instant 500 (10 USD) | Mất tối đa 10 USD, học được toàn bộ UI, không có DLL |
| Có hệ thống ổn, muốn vốn lớn, ghét bị đóng vì lỗ trong ngày | Eval 25k, target 20%, **DLL: không**, split 80/20 (250 USD) | Không DLL = chỉ còn một sàn 1.500 USD; target 20% rẻ hơn 10% |
| Thích ăn chia cao, chấp nhận DLL | Instant 25k (1.000 USD, split 95%) | Trả 1.000 để có 25k, MDD 1.000, không DLL, split cao nhất |
| Muốn vốn lớn với phí thấp nhất | Eval 25k, target 20%, DLL 3%, split 80/20 (130 USD) | Rẻ nhất trong bảng; đổi lại DLL 750 USD/ngày |

Điểm cần thấy rõ: **Instant 25k giá 1.000 USD đắt gấp 7,7 lần** eval cùng size (130 USD), nhưng không có bước eval và split 95% so với 80%. Nếu tỷ lệ pass eval của bạn dưới ~13%, Instant rẻ hơn về kỳ vọng; trên mức đó, eval rẻ hơn. Đó là phép tính, không phải cảm giác.

### 13.2 Sizing từ sàn rủi ro, ngược lên

Quy tắc: một lệnh không được phép ăn quá **1/3 hạn mức ngày**, và không quá **1/5 sàn MDD**.

| Tài khoản | MDD | DLL (nếu có) | Rủi ro tối đa/lệnh (1/3 DLL) | Số lệnh thua liên tiếp tới sàn MDD |
|:---|---:|---:|---:|:---:|
| Eval Silver 5k | 300 | 150 (3%) | **50** | 6 lần × 50 |
| Eval Gold 10k | 600 | 300 (3%) | **100** | 6 |
| Eval Platinum 25k | 1.500 | 750 (3%) | **250** | 6 |
| Eval Platinum 25k | 1.500 | 1.000 (4%) | **333** | 4,5 |
| Instant 25k | 1.000 | — | **200** (1/5 MDD) | 5 |
| Instant 5k | 200 | — | **40** | 5 |
| Instant 500 | 10 | — | **2** | 5 |

Cách dùng: chốt số USDC rủi ro mỗi lệnh trước, rồi mới tính size:

```text
Size (đơn vị) = Rủi ro USDC / (khoảng cách stop tính bằng điểm × giá trị điểm)
```

Với ES (1 đơn vị = 1 USDC/điểm), rủi ro 250 USD và stop 20 điểm → **12,5 đơn vị ES**, không phải 50 đơn vị như cảm giác "1 ES cho oai".

### 13.3 Checklist trước khi bỏ tiền

- [ ] Đã đọc giá hiện tại trên `next.vestmarkets.com/vest-capital/evaluation` và `/instant` (docs tự ghi giá có thể đổi).
- [ ] Đã xác định mình **không** ở vùng bị cấm (US, UK, Cuba, Iran, Nga, Syria, Bắc Triều Tiên, Philippines).
- [ ] Hiểu rằng đây là chương trình **mô phỏng**, payout theo luật chơi, không phải tài khoản sở hữu tài sản.
- [ ] Đã tính DLL floor cho ngày đầu và biết **Fail Price** nằm ở đâu trên form lệnh.
- [ ] Biết thị trường mình trade có bị reduce-only/delist không (đọc Exchange Notices tuần đó).
- [ ] Chấp nhận mất 100% phí mua nếu vi phạm (không có hoàn tiền sau khi đã trade).
- [ ] Đã thử toàn bộ luồng claim → withdraw trên một tài khoản nhỏ trước khi tin vào timeline 24h.

### 13.4 Nhật ký tối thiểu để không tự lừa mình

Ghi mỗi lệnh: thời điểm ET, thị trường, size, giá vào, **Fail Price lúc vào**, funding dự kiến nếu giữ qua giờ, và lý do thoát. Cuối ngày cộng lại xem mình đã dùng bao nhiêu % DLL; cuối tuần so equity với sàn MDD. Ba con số đó nói thật hơn mọi cảm giác về "tuần này mình trade tốt".

---

## 14. FAQ đầy đủ (63 câu, theo nhóm gốc)

### General (6)

**Làm sao đăng nhập?** Bằng email, tài khoản Google, hoặc ví crypto đã kết nối (MetaMask, Rabby, Coinbase Wallet… hơn 500 ví). Không có username/password truyền thống.

**Đăng ký mất bao lâu?** Dưới một phút. Chọn email, Google hoặc ví là nạp được ngay.

**Liên hệ hỗ trợ thế nào?** Desktop: icon tai nghe trên header bar để mở live chat. Mobile: More > Contact Support. Email: support@vestmarkets.com. Hỗ trợ được việc tài khoản, giao dịch, câu hỏi chung.

**Thị trường mới được thêm/bớt thế nào?** Quyết định qua quy trình nghiên cứu thị trường nội bộ của Vest; đề xuất của người dùng cũng được xem xét.

**Referral hoạt động ra sao?** Chương trình toàn sàn, tính theo điểm. Người đăng ký qua referral của bạn → bạn nhận **10% điểm hoạt động giao dịch** của họ.

**Muốn hợp tác/affiliate thì liên hệ ai?** Live chat support, họ chuyển tới bộ phận phụ trách.

### Vest Capital (11)

**Vest Capital là gì?** Chương trình funded của Vest. Trả phí một lần, Vest Capital cấp vốn trade, bạn giữ một phần lợi nhuận đã claim. Đường eval: split 80% hoặc 90% tuỳ lựa chọn khi mua. Instant: 95% cố định. Eval bắt đầu bằng vốn mô phỏng dưới điều kiện thị trường thật; đạt Profit Goal mà không vi phạm luật thì lên Live. Instant Live ngay khi thanh toán xong, không phase, không target. Cả hai đều là Funded Account khi Live, cùng luồng claim, cùng môi trường giao dịch.

**Có phải nạp vốn của mình không?** Không. Trả phí một lần, Vest Capital cấp vốn. Funded Account không nhận nạp.

**Đăng nhập bằng ví có mua được Funded Account?** Được. Mua bằng email, Google hay ví đều như nhau, không cần đăng nhập riêng.

**Thanh toán thế nào?** Một lần qua Stripe checkout, không subscription, không phí định kỳ. Muốn trả bằng crypto: chọn USD ở checkout rồi vào More options chọn phương thức crypto. Gửi USDC vào địa chỉ Primary **không** mua được Funded Account và không thể trả bằng số dư Primary.

**Đã thanh toán nhưng chưa nhận tài khoản?** Nhiều khả năng payment còn **Pending** ở Stripe (ngân hàng chưa chuyển tiền cho Vest). Tài khoản cấp ngay khi payment hoàn tất; nếu thất bại, tiền tự trả lại. Cần hỗ trợ thì liên hệ support.

**Được giữ bao nhiêu Live Funded Account?** Tối đa **10** cùng lúc. Instant tính ngay từ lúc mua nên cũng nằm trong 10. Tài khoản còn trong Evaluation Phase **không** bị giới hạn (tối đa 100).

**Có được hoàn tiền?** Được, trong **3 ngày** kể từ khi mua, với điều kiện **chưa đặt lệnh nào**; áp dụng cho mọi hình thức mua. Trượt eval không được hoàn. Hoàn về phương thức thanh toán gốc qua Stripe, 5–10 ngày làm việc. Yêu cầu qua live chat hoặc support@vestmarkets.com.

**Có những lựa chọn eval nào?** Nhiều loại, mỗi loại có Profit Goal, giá và luật riêng. Giá hiện hành xem tại `next.vestmarkets.com/vest-capital/evaluation` (kiểm tra trước khi mua vì có thể thay đổi).

**Có yêu cầu số ngày giao dịch tối thiểu?** Không. Không có ở Evaluation Phase hay Live, cũng không giới hạn thời gian. Pass nhanh bao nhiêu cũng được.

**Evaluation Phase có bị tính phí?** Có. Lệnh trong eval chạy trên điều kiện thị trường thật và bị tính phí chuẩn của từng thị trường. Phí được **mô phỏng** cùng phần còn lại của tài khoản nên không bị thu thật, nhưng **có trừ vào số dư** và **có tính vào Max. Drawdown và DLL** y như một khoản lỗ thực hiện.

**Lên Live thì thay đổi gì?** Eval đóng, một Live Funded Account cùng size được tạo ngay, vốn phía sau là thật. Không còn profit goal, không giới hạn thời gian, claim lúc nào cũng được. Risk rules giữ nguyên: MDD vẫn sàn cố định đó, DLL vẫn reset 20:00 ET nếu loại tài khoản có. Phí **thôi mô phỏng** và bắt đầu bị trừ vào số dư thật từ lúc Live.

### Instant Accounts (5)

**Instant Account là gì?** Funded Account bỏ qua Evaluation Phase, Live ngay khi thanh toán xong, giao dịch vốn thật ngay. Không có gì để pass, không có profit goal.

**Max. Drawdown của từng size?** Tiền bạn trả **bằng đúng** Max. Drawdown ở mọi size. Size, giá và MDD hiện hành: `next.vestmarkets.com/vest-capital/instant` (kiểm tra trước khi mua).

**Bao lâu thì trade được?** Ngay khi payment hoàn tất. Không có giai đoạn eval, không chờ.

**Luật trên Instant Account?** Một luật duy nhất: **Max. Drawdown**, là hạn mức lỗ cố định đặt khi tạo tài khoản, bằng đúng tiền bạn trả. **Không có DLL.** Nó không tăng theo lãi, không tụt thêm theo lỗ. Equity xuyên qua nó bất kỳ lúc nào → đóng tài khoản ngay và vĩnh viễn. Không cảnh báo, không ân hạn.

**Khác gì eval?** Eval bắt đầu bằng vốn mô phỏng và phải đạt Profit Goal; Instant Live từ lúc mua. Risk rules cũng khác: eval có MDD và **hầu hết** có DLL (reset mỗi ngày, tiếp tục khi Live); Instant chỉ MDD, không DLL ở bất kỳ điểm nào. Luồng claim, quyền truy cập thị trường, đòn bẩy, phí **giống hệt**. Split khác theo loại tài khoản.

### Risk Rules (8)

**Có hạn chế giao dịch quanh tin tức?** Không. Mở và giữ vị thế trước, trong, sau tin đều được.

**Có consistency rule?** Không. Không số ngày tối thiểu, không giới hạn % lãi đến từ một ngày, không yêu cầu chia đều lợi nhuận. Trade theo cách hợp với chiến lược của bạn, trong khuôn khổ điều khoản.

**Có chiến lược bị cấm?** Scalping, news trading, HFT đều **được phép**. Chỉ cấm lạm dụng/phối hợp giữa các Funded Account để thao túng hay khai thác hệ thống, ví dụ mở hai chiều đối nghịch trên hai tài khoản khác nhau. Điều khoản luôn áp dụng.

**Có giới hạn size hay trần đòn bẩy?** Funded hỗ trợ tới **50x** (market-dependent). Không có giới hạn size từng lệnh ngoài việc tự quản exposure trong MDD và DLL nếu có.

**Giữ qua đêm/cuối tuần được không?** Được. Không luật nào bắt đóng trước giờ. MDD áp mọi lúc; DLL vẫn áp qua đêm và cuối tuần với loại tài khoản có DLL. Lưu ý vị thế non-crypto bị khoá từ **Thứ 6 20:00 ET**, không quản lý được tới khi mở lại; ES, NQ và hàng hoá mở lại **Chủ nhật 18:00 ET**, cổ phiếu lẻ **Chủ nhật 20:00 ET**. Giữ qua đóng cửa = rủi ro biến động lúc mở lại cao hơn.

**Có thị trường không trade được trên funded?** Có. **XRP và HYPE** không có trong chương trình Funded. Các thị trường được hỗ trợ khác đều truy cập được.

**Có hỗ trợ API trên funded?** Không. API không có trong Evaluation Phase, Live Funded Account, kể cả Instant.

**Nạp tiền vào Funded Account được không?** Không. Funded không nhận nạp. Nạp chỉ vào Primary.

### Loss Limits (4)

**Funded Account chịu luật rủi ro nào?** Tuỳ **loại tài khoản**, không tuỳ phase. Mọi Funded Account có MDD. Hầu hết loại eval có thêm DLL, áp trong Evaluation Phase và tiếp tục khi Live. Instant và loại eval "No Daily Loss Limit" chỉ có MDD.

**Max. Drawdown trailing, end-of-day hay static?** **Static.** Đặt khi tạo tài khoản, không bao giờ dịch. Không trail theo lãi, không tính lại cuối ngày. Tỷ lệ **6% vốn ban đầu** trên mọi tài khoản eval; Instant tuỳ size. Nếu tổng giá trị tài khoản (gồm PnL chưa thực hiện) chạm hoặc xuống dưới sàn cố định đó bất kỳ lúc nào → đóng ngay, vĩnh viễn. Ví dụ: eval Platinum 25.000 luôn có MDD 1.500 (6%), chết nếu tổng giá trị chạm 23.500 hoặc thấp hơn. Instant 25.000 có MDD 1.000 (4%), chết ở 24.000.

**DLL hoạt động thế nào?** Tuỳ lựa chọn lúc mua: eval mua được với DLL 3%, 4%, hoặc không. Không bao giờ áp trên Instant. Khi có, nó áp cả trong eval và khi Live, đối chiếu với equity lúc **20:00 ET** mỗi ngày, giữ tới lần reset 20:00 ET kế tiếp. Equity = giá trị tài khoản hiện tại, gồm PnL chưa thực hiện. Equity xuyên floor trong ngày → đóng ngay, vĩnh viễn. Ví dụ rate 3%: equity 10.000 lúc 20:00 ET → floor hôm đó 9.700. Rate 4% → 9.600.

**Vi phạm thì sao?** Đóng tài khoản ngay và vĩnh viễn, dù vi phạm MDD hay DLL. Không cảnh báo, không ân hạn, không khôi phục.

### Trading (12)

**Trade được thị trường nào?** Perp trên hàng trăm thị trường: cổ phiếu NYSE/NASDAQ, ETF, crypto, hàng hoá, FX. Đòn bẩy tới 100x trên Primary, 50x trên Funded (market-dependent). Danh sách đầy đủ: `next.vestmarkets.com/markets`.

**Thị trường mở khi nào?** Crypto 24/7 kể cả cuối tuần. ES, NQ, hàng hoá vẫn trade xuyên bảo trì CME 17:00–18:00 ET; đóng Thứ 6 17:00 ET, mở lại Chủ nhật 18:00 ET. Cổ phiếu lẻ đóng Thứ 6 20:00 ET, mở lại Chủ nhật 20:00 ET.

**Có loại lệnh nào?** Market, Limit, Scale. Tuỳ chọn: Reduce Only, GTC, IOC, FOK, ALO, TP, SL.

**Đặt/chỉnh SL–TP trên vị thế đang mở thế nào?** Đặt hoặc sửa sau khi khớp: vào Portfolio hoặc trang Market của symbol, tìm vị thế đang mở, dùng **Adjust SL/TP**. Mỗi cái đặt được dạng limit hoặc market. Trên màn hình nhỏ có thể phải cuộn ngang hàng vị thế để thấy cột đó.

**Cross margin hoạt động thế nào?** Cross margin trên mọi thị trường. Toàn bộ collateral gánh mọi vị thế, lãi vị thế này bù lỗ vị thế kia. Portfolio value = collateral + tổng PnL thực hiện + tổng PnL chưa thực hiện. Cross margin là chế độ **duy nhất**, trên mọi thị trường.

**Perpetual hoạt động thế nào, có hết hạn?** Không ngày đáo hạn, giữ vô hạn. Cơ chế funding liên tục trao đổi thanh toán định kỳ giữa long và short để giá perp bám giá spot. Mọi hợp đồng Vest là **linear, ký quỹ USDC**.

**Funding rate hoạt động thế nào?** Là khoản thanh toán giữa long và short để giữ giá perp bám spot. Hiển thị trên giao diện dạng **trung bình 1 giờ** và **settle mỗi giờ**. Rate từng thị trường nằm ở header bar trang trade.

**Phí giao dịch?** Maker luôn 0 bps (0%) trên mọi thị trường và mọi phiên. Taker: index và hàng hoá **0,0025% (0,25 bps)** mọi phiên; mọi thị trường khác **0,01% (1 bp)** mọi phiên.

**Mid Price khác Mark Price thế nào?** **Mid Price** dùng cho PnL chưa thực hiện và số dư tài khoản. **Mark Price** chỉ dùng cho thanh lý.

**Thanh lý thế nào?** Vị thế bị thanh lý khi account equity xuống dưới maintenance margin. Thanh lý dùng **Mark Price**.

**Vì sao lãi thực nhận thấp hơn lãi chưa thực hiện trước khi đóng?** Do slippage và spread tại thời điểm khớp. Chỉnh cài đặt slippage giảm được độ lệch, nhưng luôn có chênh lệch giữa hiển thị và thực nhận.

**Quản lý lệnh chờ thế nào?** Xem ở tab Open Orders trên Portfolio và ở trang Market riêng lẻ. Huỷ từng lệnh từ một trong hai chỗ, bất kỳ lúc nào.

### Deposits (6)

**Nạp thế nào?** Chỉ USDC, chỉ vào Primary. Email/Google: onramp Coinbase (Apple Pay, thẻ, số dư Coinbase) hoặc gửi USDC trực tiếp trên Base/Arbitrum One. Wallet: gửi USDC từ ví đã kết nối trên chuỗi được hỗ trợ, chọn ở bước nạp.

**Tối thiểu bao nhiêu?** **1 USDC mỗi giao dịch.** Dưới mức đó không khởi tạo được từ nút Deposit, và gửi on-chain dưới mức đó có thể mất tiền.

**Có mức tối đa?** Không.

**Nạp mạng nào?** Email/Google: Base hoặc Arbitrum One. Wallet: bất kỳ chuỗi nào hiện trong luồng nạp.

**Nạp mất bao lâu?** Gần như tức thời trong đa số trường hợp. Nếu không thấy, tìm **Process Deposit** để hoàn tất thủ công; vẫn không được thì liên hệ support.

**Nạp không hiện trong số dư?** Vào mục Deposit tìm **Process Deposit**, refresh nếu cần. Không có thì xoá cache trình duyệt, refresh, đăng nhập lại. Vẫn không cập nhật thì liên hệ live chat.

### Withdrawals (11)

**Withdrawal khác Claim Profit thế nào?** Claim Profit chuyển lãi từ Live Funded Account về Primary. Withdrawal chuyển USDC từ Primary ra ví ngoài. Hai luồng riêng, không thay thế nhau; hạn mức và thời gian xử lý khác nhau.

**Lấy lãi khỏi Funded Account thế nào?** Hai bước: (1) gửi Claim Profit từ trang portfolio của Funded Account, split được ghi có vào Primary trong **24 giờ** (có thể phải đóng vị thế/lệnh trước); (2) từ Primary, rút USDC ra địa chỉ ví ngoài trên chuỗi được hỗ trợ. Claim **không thể huỷ** sau khi gửi.

**Profit split bao nhiêu?** Tuỳ loại tài khoản; tỷ lệ hiện hành ở `next.vestmarkets.com/vest-capital/evaluation` và `/instant`. Tỷ lệ chốt lúc mua, không đổi khi lên Live, áp phẳng tại mỗi lần claim, không phí hay khấu trừ thêm.

**Claim bao lâu một lần?** Bao nhiêu lần cũng được. Không giới hạn số lần, không giới hạn số tiền. Mỗi lần xử lý **24 giờ** trên mọi Funded Account. Hạn mức rolling 50.000 USD của withdrawal **không** áp cho claim.

**Rút tối thiểu bao nhiêu?** **1 USDC** từ Primary ra ví ngoài.

**Có hạn mức rút từ Primary?** Hạn mức **50.000 USD rolling 24 giờ** cho rút ra ví ngoài. Chỉ áp cho tiền rời nền tảng, không áp cho claim. Rút được xử lý tức thời tới khi tổng rolling 24h chạm 50.000; lệnh nào đẩy vượt mức đó bị áp thời gian xử lý 24 giờ. Ví dụ: rút 50.000 rồi yêu cầu thêm 1.000 trong cùng 24 giờ → lệnh thứ hai chờ 24 giờ. Có vấn đề thì liên hệ support.

**Rút được chuỗi nào?** Chuỗi hiện ở bước rút. Email/Google: Base hoặc Arbitrum One. Wallet: bất kỳ chuỗi nào hiện trên màn hình rút.

**Chỉ định nhận tiền ở đâu?** Tự nhập địa chỉ đích, chuỗi, số lượng trong luồng withdraw. Nền tảng **không** tự route về địa chỉ bạn đã nạp. Gửi xong không thể đảo ngược hay thu hồi.

**Xem lịch sử rút ở đâu?** Tab Deposits và Withdrawals trên Portfolio, hiển thị loại, số USDC, trạng thái, ngày giờ và txID on-chain.

**Rút báo Filled mà chưa nhận được tiền?** Kiểm tra trạng thái ở tab Withdrawals. Nếu là Processing hoặc Filled mà tiền chưa tới, liên hệ live chat kèm **txID, chuỗi đích, số lượng**.

**Lần rút đầu có gì khác?** Không. Lần đầu và các lần sau xử lý giống nhau. Mọi lệnh rút đều trả bằng USDC tới địa chỉ và chuỗi bạn chỉ định.

---

## Phụ lục A: Bảng đòn bẩy đầy đủ (Primary / Funded)

Nguồn: docs Cross Margin & Leverage. `—` = không có trên Funded.

| Lớp | Market | Primary | Funded |
|:---|:---|:---:|:---:|
| CRYPTO | BTC-PERP | 50x | 25x |
| CRYPTO | ETH-PERP | 50x | 15x |
| CRYPTO | SOL-PERP | 20x | 10x |
| CRYPTO | XRP-PERP | 10x | — |
| CRYPTO | HYPE-PERP | 5x | — |
| INDEX | ES-PERP | 75x | 75x |
| INDEX | NQ-PERP | 50x | 50x |
| INDEX | RTY-PERP | 50x | 50x |
| INDEX | YM-PERP | 50x | 50x |
| METAL | GC-PERP | 25x | 25x |
| METAL | SI-PERP | 25x | 5x |
| METAL | HG-PERP | 25x | 5x |
| METAL | PL-PERP | 25x | 5x |
| ENERGY | CL-PERP | 10x | 10x |
| ENERGY | BZ-PERP | 10x | 5x |
| ENERGY | NG-PERP | 10x | 5x |
| FX | EUR-USD-PERP | 100x | 5x |
| FX | GBP-USD-PERP | 100x | 5x |
| FX | JPY-USD-PERP | 100x | 5x |
| FX | AUD / CAD / CHF / NOK / NZD / SEK-USD-PERP | 100x | 5x |
| EQUITY | NVDA | 25x | 25x |
| EQUITY | QQQ / SPY | 50x | 5x |
| EQUITY | AAPL / AMD / AMZN / AVGO / COIN / COST / GOOGL / HOOD / IBM / IWM / LLY / META / MRVL / MSFT / MSTR / NFLX / NOW / ORCL / PLTR / RKLB / TSM / SIL / SLV / SMH / EWY / GDX / GLD / BMNR / CRCL | 25x | 5x |
| EQUITY | AMAT / ARM / ASTS / BABA / BB / BE / CBRS / CRWV / DRAM / GLW / HIMS / IREN / KLAC / LITE / LRCX / NOK / PENG / RGTI / RIVN / SKHY / SNDK / SPCX / USAR | 10x | 5x |
| EQUITY | INTC / MU / TSLA | 25x | 10x |
| EQUITY | SNDK / SPCX | 10x | 10x |
| EQUITY | ALAB / CRDO / CRSR / NBIS / ONDS / TSEM | 5x | 5x |

## Phụ lục B: Bảng giá và luật tóm tắt

| Sản phẩm | Vốn | Phí | MDD | DLL | Split |
|:---|---:|---:|---:|:---:|:---:|
| Eval Silver | 5.000 | 25–90 | 300 (6%) | 3% / 4% / không | 80 hoặc 90% |
| Eval Gold | 10.000 | 50–180 | 600 (6%) | 3% / 4% / không | 80 hoặc 90% |
| Eval Platinum | 25.000 | 130–450 | 1.500 (6%) | 3% / 4% / không | 80 hoặc 90% |
| Instant 500 | 500 | 10 | 10 (2%) | Không | 95% |
| Instant 5k | 5.000 | 200 | 200 (4%) | Không | 95% |
| Instant 10k | 10.000 | 400 | 400 (4%) | Không | 95% |
| Instant 25k | 25.000 | 1.000 | 1.000 (4%) | Không | 95% |

## Phụ lục C: Nguồn và ngày truy cập

- `docs.vestmarkets.com/home` và 23 trang con qua `llms.txt` (about, getting-started, markets, order-types, cross-margin-and-leverage, funding-mechanism, deposits, withdrawals, perpetual-contract-specifications, exchange-notices, vest-capital/{overview, account-tiers, loss-limits, claiming-profit}, resources/{incident-reports, exchange-notices, audits}, terms-and-privacy-policies/{terms-of-service, prop-terms-of-service, privacy-policy, refund-policy}).
- `next.vestmarkets.com/faq`: 63 câu hỏi, 6 nhóm (General 6, Funded Accounts 28, Trading 12, Deposits 6, Withdrawals 11).
- Truy cập ngày **24/10/2026**. Giá, bảng đòn bẩy và danh sách thị trường thay đổi theo thời gian; luôn đối chiếu trang sản phẩm trước khi mua.

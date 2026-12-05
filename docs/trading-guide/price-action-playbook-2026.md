# 📗 Cẩm nang *Price Action* — Đọc giá, chờ đúng lúc, vào lệnh có số

> **Phiên bản:** 2026 Institutional Edition • **Đối tượng:** Trader / Quant • **Cập nhật:** Tháng 10/2026

Tài liệu này tổng hợp toàn bộ những gì cần biết để giao dịch theo Price Action một cách có hệ thống: đọc cây nến và cấu trúc, xác định vùng giá và thanh khoản, chọn thời điểm, dựng bộ setup có luật, đặt stop và size theo con số, và — phần bị đánh giá thấp nhất — **kỹ năng kiên nhẫn chờ lệnh**. Đây là bản dành cho người giao dịch thật, có thể chấm điểm được, không phải bản "bí kíp".

Cách dùng: đọc một lượt để nắm bản đồ, sau đó dùng các bảng ở mục 6 (bộ setup), mục 7 (cách vào lệnh), mục 9 (checklist kiên nhẫn) và mục 10 (SOP) như tài liệu tra cứu hằng ngày. Tài liệu này là bản mở rộng của [Thuật ngữ & Khái niệm Forex/ICT](../1-user-guide/concepts.md) trong cùng repo — mục 14 có bảng thuật ngữ rút gọn và nguồn.

> [!CAUTION]
> **Miễn trừ rủi ro pháp lý & thị trường:** Tài liệu giáo dục, không phải khuyến nghị đầu tư. Số liệu ví dụ tính theo giá vàng giữa tháng 10/2026 (~4.160 USD) và sẽ lệch khi thị trường đổi giá. Price Action không loại bỏ xác suất — nó chỉ giúp bạn định vị được chỗ đặt cược, mức sai và mức ăn.

## 1. Price Action là gì

Price Action là cách ra quyết định chỉ từ chuyển động giá trên chart: các swing, các vùng giá và hình dạng cây nến — không phụ thuộc vào chỉ báo tính toán lại từ chính giá đó. Một người giao dịch Price Action hỏi ba câu trước mọi lệnh: **Thị trường đang đi hướng nào? Vùng giá nào quan trọng? Ngay tại vùng đó, giá đang làm gì?**

### 1.1 "Ít trễ nhất" — không phải "không trễ"

Mọi dữ liệu kỹ thuật đều dựa trên quá khứ. Price Action được ưa dùng vì nó **không bị làm mượt**: không có trung bình động nào trung hòa chuyển động, nên phản ứng của giá hiện ra ngay khi nó xảy ra, thay vì sau khi công thức tính xong chu kỳ. Nói "Price Action dự báo tương lai" là sai; nói đúng là "Price Action là dạng dữ liệu phản hồi nhanh nhất mà vẫn trung thực".

### 1.2 Price Action (khung đọc) khác Price Action Signal (một cây nến)

| Khái niệm | Nội dung | Ví dụ |
|:---|:---|:---|
| Price Action | Cách đọc toàn bộ bối cảnh: cấu trúc, vùng giá, vị trí | "D1 đang trong xu hướng tăng, giá vừa về discount" |
| PA Signal | Một sự kiện ngắn trên chart: 1 nến, 1 cụm 2–3 nến | "Nến H4 đóng cửa trên vùng 4.100 với bóng dưới dài" |

Lỗi phổ biến nhất của người mới: coi mọi signal là đều đáng vào lệnh. Cùng một cây pin bar ở giữa không gian vô nghĩa khác hẳn cây pin bar đó ở một vùng cầu khung H4 mới hình thành (hoặc vừa retest lần đầu sau nhịp bứt phá). **Nghĩa của nến đến từ vị trí, không đến từ hình dạng.**

### 1.3 Price Action so với chỉ báo

| Tiêu chí | Price Action | Chỉ báo (RSI, MA, MACD...) |
|:---|:---|:---|
| Đầu vào | Giá thô, swing, nến | Giá đã qua công thức |
| Tốc độ | Tức thời | Trễ theo chu kỳ tính |
| Tính khách quan | Thấp, cần luật viết ra | Cao, tín hiệu máy móc |
| Backtest | Khó hơn, phải định nghĩa pattern chính xác | Dễ code, dễ kiểm chứng |
| Hợp với | Người tự đọc chart, có luật, kỷ luật | Người muốn tín hiệu cố định |

Thực tế phần lớn trader chuyên nghiệp dùng lai: Price Action chọn bối cảnh và điểm vào, chỉ báo (hoặc volume) chỉ để xác nhận thêm chứ không thay thế tín hiệu chính.

### 1.4 Bằng chứng học thuật — cần biết để không thần thánh hoá

- **Lo, Mamaysky & Wang (NBER w7613; Journal of Finance 2000)**: xây hệ nhận dạng tự động **10 mẫu hình biểu đồ cổ điển** (vai–đầu–vai, hai đỉnh/đáy, tam giác, hình chữ nhật...) trên giá đóng cửa cổ phiếu Mỹ 1962–1996. Một số mẫu hình cung cấp **thông tin gia tăng** và "có thể có giá trị thực tiễn" — lưu ý nghiên cứu không kiểm định trực tiếp mô hình nến đơn lẻ.
- **Carol Osler (Fed New York, "Support for Resistance", 2000)**: các mức hỗ trợ/kháng cự mà công ty forex công bố giúp dự báo **sự gián đoạn của xu hướng trong ngày**, song sức mạnh dự báo khác nhau giữa các cặp tiền và giữa các công ty.
- **Osler, "Currency Orders and Exchange-Rate Dynamics" (Fed NY Staff Report 125, 2001; Journal of Finance 2003)**: trên thị trường FX, lệnh chốt lời (take-profit) tập trung dày đặc **tại** các số tròn (tạo phản ứng đảo chiều), còn lệnh dừng lỗ (stop-loss) tập trung **ngay phía ngoài** số tròn (tạo gia tốc/quét thanh khoản khi bị xuyên phá) — cơ chế tâm lý tương tự thường quan sát thấy ở các mốc 4.000 / 4.100 / 4.200 trên vàng hay 1.1000 trên EURUSD.

Kết luận thực dụng: **pattern không sinh lời, vị trí mới sinh lời.** Vì vậy toàn bộ tài liệu này đặt *vùng giá* trước, *nến* sau.

### 1.5 Điều Price Action không làm được

- Không báo trước tin. CPI, NFP, FOMC phá vùng giá bằng gap và spread giãn — luật kỹ thuật mất hiệu lực trong vài phút.
- Không biến xác suất thành chắc chắn. Setup đẹp vẫn thua thường xuyên; đó là chi phí của nghề.
- Không hợp người cần tín hiệu máy móc, hoặc người muốn giao dịch liên tục. Một phần cốt lõi của phương pháp là **bỏ qua lệnh xấu và chờ bối cảnh khớp** — cảm giác rất "chậm".
- Không miễn nhiễm với thống kê xấu của ngành: phần lớn tài khoản CFD bán lẻ thua lỗ (IG công bố định kỳ khoảng 70% tài khoản thua lỗ khi giao dịch CFD/spread bet; mặt bằng chung EU/ESMA khoảng 74%–89%). Price Action chỉ có giá trị khi đi kèm kỷ luật rủi ro.

## 2. Giải phẫu cây nến

### 2.1 Nến kể lại trận đánh trong một đơn vị thời gian

| Thành phần | Ý nghĩa hành vi |
|:---|:---|
| Thân (open → close) | Ai thắng trong kỳ: nến tăng thân dài = buyer giữ thế |
| Bóng trên | Nỗ lực đẩy giá lên bị từ chối, bán vào |
| Bóng dưới | Nỗ lực đẩy giá xuống bị từ chối, mua vào |
| Vị trí close trong range | Close sát đỉnh = quyết tâm; close giữa range = lưỡng lự |
| Range nến đo bằng ATR | Nến nhỏ (nén) hay nến lớn (xung lực/displacement) |

Nguyên tắc đọc nhanh: **bóng = nỗ lực thất bại, thân = kết quả chung cuộc, close = người thắng**. Nến chỉ có nghĩa khi nó tương tác với một vùng giá đã được định trước.

### 2.2 Các dạng nến cần nhớ

| Nến | Hình dạng | Điều kiện dùng | Ghi chú thực chiến |
|:---|:---|:---|:---|
| Pin bar / rejection | Thân nhỏ, bóng ≥ 2/3 tổng range, bóng hướng vào vùng giá | Tại hỗ trợ/kháng cự đã phản ứng, sau pullback | Stop đặt sau đỉnh/đáy bóng; phải "chọc" vào vùng chứ không nằm lơ lửng |
| Engulfing | Nến sau ngược chiều và thân bao trọn thân nến trước | Tại vùng giá, sau pullback | Nến lớn nên stop xa hơn pin bar → R:R xấu hơn, phải xét lại target |
| Inside bar | High/low nằm trong nến mẹ | Nén trước biến động, thường trong xu hướng | Dễ bị quét giả (Fakey) trong range — ưu tiên chờ đóng cửa phá biên hoặc retest theo bối cảnh |
| Outside bar | High/low bao ngoài nến mẹ | Đảo chiều hoặc quét hai đầu | Dễ bị nhiễu, chỉ dùng khi ở biên range |
| Doji | Thân gần như 0 | Cân bằng cung cầu | Không phải tín hiệu, là dấu "chờ" |
| Marubozu / wide range | Thân lớn gần hết range, ít bóng | Displacement, phá cấu trúc | Range > 1,2 × ATR kèm thân ≥ 60–70% range là dấu hiệu dòng lệnh thật |
| Morning/Evening star | 3 nến: xung lực, nén, xung lực ngược | Đảo chiều ở vùng giá mạnh | Chất lượng phụ thuộc nến thứ 3 đóng cửa qua ≥ 50% thân nến 1 |

> [!IMPORTANT]
> **Quy tắc nền tảng:** Một pattern chỉ đáng xét khi có ít nhất hai yếu tố đồng thuận (ví dụ: pin bar + vùng hỗ trợ + xu hướng khung lớn cùng chiều). Pattern đứng một mình là nhiễu.

### 2.3 Đọc "chất lượng" nến bằng số

- So range nến với **ATR(14)** cùng khung: dưới 0,5 ATR = nén (chờ), 0,5–1,2 ATR = bình thường, trên 1,2–1,5 ATR kèm **thân ≥ 60–70% range** (đóng cửa sát đỉnh/đáy) = displacement (có dòng lệnh định hướng thực sự; nến doji bóng dài dù > 1,5 ATR chỉ là nhiễu biến động).
- Xem **vị trí close**: close trong 1/3 trên cùng của range nến = buyer kiểm soát cả cây nến.
- Xem nến có **để lại khoảng trống giá (FVG/imbalance)** không: có FVG = mất cân bằng cung–cầu tức thời do nhịp đẩy nhanh (thường xuất hiện khi dòng lệnh chủ động áp đảo hoặc thanh khoản mỏng — chỉ có giá trị khi đi kèm cấu trúc và phiên giao dịch chính, không mặc định mọi FVG là lệnh tổ chức).
- Xem **bóng có xuyên qua vùng giá rồi đóng cửa trở lại trong vùng** không: đó là dấu hiệu quét thanh khoản (xem mục 4.4).

### 2.4 Cạm bẫy khi đọc nến

- Nhận dạng pattern mang tính chủ quan cao — hai người nhìn cùng chart có thể thấy hai câu chuyện khác nhau. Bù lại bằng luật viết ra + nhật ký có ảnh chụp.
- Trên M1/M5, spread và nhiễu làm méo bóng nến. Đừng kết luận từ nến dưới 5 phút nếu broker của bạn spread vàng giãn.
- Nến "quá đẹp" sau một cú tin thường là dấu hiệu quá muộn để vào — phần dễ ăn đã đi rồi.

## 3. Cấu trúc thị trường

### 3.1 Đánh dấu swing high / swing low có luật

Một swing high là đỉnh cao hơn các nến liền kề (thường dùng swing 3 nến — 1 nến mỗi bên, nhanh hơn nhưng nhiễu hơn Williams Fractal 5 nến mặc định trên TradingView). Chọn **một luật và không đổi**: hoặc theo giá high/low, hoặc theo close. Viết luật đó vào playbook. ICT có khái niệm "internal/external structure": swing lớn tạo bản đồ, swing nhỏ tạo tín hiệu trong bản đồ đó.

### 3.2 Ba trạng thái, ba cách chơi khác nhau

| Cấu trúc | Dấu hiệu | Setup ưu tiên |
|:---|:---|:---|
| Xu hướng tăng | Chuỗi Higher High + Higher Low | Mua tại pullback về vùng cầu |
| Xu hướng giảm | Chuỗi Lower High + Lower Low | Bán tại pullback lên vùng cung |
| Range | Đỉnh/đáy quanh cùng mức, không có độ dốc | Đánh biên, hoặc chờ phá biên có xác nhận |

Cùng một cây nến phản ứng ở xu hướng và ở range dẫn tới hai hành động ngược nhau. Vì vậy **bước 1 luôn là phân loại cấu trúc**, không phải tìm pattern.

### 3.3 BOS, CHoCH, MSS — ba mức phá cấu trúc

| Khái niệm | Nội dung | Cách dùng |
|:---|:---|:---|
| BOS (Break of Structure) | Nến đóng cửa (body close) phá đỉnh/đáy quan trọng **thuận** xu hướng | Xác nhận tiếp diễn; không gọi mọi cú xuyên râu nhỏ là BOS |
| CHoCH (Change of Character) | Nến đóng cửa (body close) phá đỉnh/đáy quan trọng **ngược** xu hướng | Cảnh báo sớm, **không phải** tín hiệu đảo chiều tự động |
| MSS (Market Structure Shift) | CHoCH đi kèm displacement mạnh (thường để lại FVG) | Tín hiệu đổi cấu trúc mạnh nhất trong nhóm này |

Bộ lọc xác nhận phá cấu trúc gồm **2 điều kiện bắt buộc** — (1) mức bị phá là swing cấu trúc quan trọng và (2) nến đóng cửa (body close) vượt qua mức, không chỉ quét bóng — cộng **3 tiêu chí chất lượng**: (3) có displacement rõ ràng, (4) thuận cấu trúc chính (với BOS) hoặc xuất hiện ngay sau cú quét thanh khoản (với CHoCH/MSS), và (5) còn đủ khoảng trống tới vùng thanh khoản mục tiêu.

### 3.4 Phân cấp khung thời gian (top-down)

| Khung | Nhiệm vụ | Quy tắc |
|:---|:---|:---|
| W1 / D1 | Bias, dealing range, vùng thanh khoản lớn | Không vào lệnh ở đây, chỉ định hướng |
| H4 / H1 | Vùng giao dịch (level, FVG, OB), cấu trúc trung gian | Ghi ra 3–7 vùng quan trọng mỗi phiên |
| M15 / M5 | Trigger, xác nhận nến, quản lý lệnh | Chỉ vào khi tín hiệu khung này thuận khung trên |
| M1 | Quản lý vi mô, chốt partial | Không dùng để tìm lệnh nếu chưa có kinh nghiệm |

Tín hiệu đẹp ở khung nhỏ nhưng ngược cấu trúc khung lớn là một trong những nguồn lỗ phổ biến nhất. Luôn kiểm tra HTF trước khi hành động.

### 3.5 Dealing range, Premium/Discount, OTE

Xác định range giao dịch gần nhất (từ swing thấp có nghĩa đến swing cao có nghĩa). Chia range làm **hai nửa** quanh mốc 50% (Equilibrium/EQ), với vùng vào lệnh sâu bên trong nửa thuận chiều:

- **Discount** (dưới 50% — mốc Equilibrium/EQ): ưu tiên **mua**.
- **Premium** (trên 50%): ưu tiên **bán**.
- **OTE (0,62 – 0,705 – 0,79)** (làm tròn theo chuẩn ICT từ mốc Fib cổ điển 0,618 – 0,786): vùng thoái lùi sâu nằm bên trong Discount (khi mua) hoặc Premium (khi bán), dùng làm vùng vào lệnh chính.

Quy tắc thực chiến: đừng mua ở premium chỉ vì có nến lực. Vị trí trong range quyết định R:R, và R:R quyết định bạn có sống được qua chuỗi thua (mục 8).

## 4. Vùng giá & thanh khoản

### 4.1 Vùng giá — không phải đường kẻ

Hỗ trợ/kháng cự nên vẽ như **dải rộng**, không phải đường 1 pixel: độ rộng tham chiếu 0,15–0,3 × ATR khung đang dùng. Vẽ đường quá mảnh rồi đòi giá "tôn trọng" nó chính là nguồn thất vọng lớn nhất của người mới.

Độ mạnh của vùng đến từ biên độ rời vùng, khung thời gian hình thành và độ "tươi". Với **S/R cổ điển**, 1–2 lần phản ứng giúp xác nhận mức giá được thị trường chú ý; nhưng với **vùng Supply/Demand và OB**, mỗi lần chạm là một lần lệnh chờ được khớp bớt — từ lần chạm thứ 3 trở đi vùng yếu dần và tích tụ thanh khoản stop phía sau (dễ bị quét/phá).

### 4.2 Danh sách vùng cần đánh dấu trước phiên

| Vùng | Nguồn | Vì sao quan trọng |
|:---|:---|:---|
| PDH / PDL | Đỉnh/đáy ngày hôm trước | Nhịp "săn" kinh điển trong ngày |
| PWH / PWL | Đỉnh/đáy tuần trước | Mốc swing trader theo dõi |
| Session H/L | Đỉnh/đáy phiên Á, London, NY | Killzone nào phá đỉnh phiên nào là thông tin |
| Swing H/L khung H4–D1 | Cấu trúc | Khung xương của mọi setup |
| Số tròn | 4.000 / 4.100 / 4.200 với vàng | Lệnh tập trung ở đây (Osler) |
| Vùng supply/demand | Nến rời vùng mạnh (base + departure) | Vùng institutional theo cách vẽ cổ điển |
| Đường xu hướng | Dynamic S/R | Chỉ dùng như bối cảnh, không phải tín hiệu |

Giới hạn: **tối đa 5–7 vùng** trên khung vào lệnh. Chart 15 đường là chart không còn tác dụng lọc — luôn có một đường gần giá.

### 4.3 Vùng phái sinh theo trường phái SMC/ICT (PD Array)

| Khái niệm | Định nghĩa ngắn | Cách dùng thực chiến | Điều kiện vô hiệu |
|:---|:---|:---|:---|
| Order Block (OB) | Nến (hoặc cụm nến) ngược chiều cuối cùng trước nhịp displacement phá cấu trúc | Vùng chờ giá quay lại vào lệnh thuận chiều | Đóng cửa quá 50% thân (Mean Threshold) = suy yếu/bỏ entry; đóng cửa vượt biên xa của OB = vô hiệu hoàn toàn |
| FVG | Khoảng trống giá 3 nến (BISI/SIBI); CE là 50% | Vùng vào lệnh/limit, đặc biệt khi là CE | Giá lấp đầy hoàn toàn rồi đóng cửa qua vùng |
| Inversion FVG | FVG bị xuyên thủng bằng nến đóng cửa | Đổi vai trò sau khi có close xác nhận xuyên qua vùng (FVG tăng bị thủng thành kháng cự) | Nến đóng cửa quay ngược vượt qua biên đối diện của vùng IFVG |
| Breaker Block | OB khởi phát nhịp quét thanh khoản (stop run) trước đó, sau đó bị phá ngược bằng MSS | Đổi cực tính thành vùng cản ngược chiều (nếu không có sweep trước đó gọi là Mitigation Block) | Bị phá ngược lại bằng nến đóng cửa qua biên xa |
| Equal Highs/Lows *(bể thanh khoản)* | Cụm đỉnh/đáy ngang nhau (Draw on Liquidity, không phải vùng vào lệnh) | BSL/SSL — nam châm hút giá / mục tiêu target | Bị quét xong thì hết vai trò |

Chú ý quan trọng, và các nguồn SMC tử tế đều nói rõ: **một OB hay FVG đứng riêng không tạo ra lệnh.** Setup chỉ có nghĩa khi cấu trúc + thanh khoản + displacement + vị trí + rủi ro cùng thuận. Ngược lại, khi một OB nằm ngay cạnh hoặc bên trong một FVG đang hoạt động, xác suất thành công tăng đáng kể — đó là dạng confluence đáng chờ nhất.

### 4.4 Thanh khoản: hiểu đúng để không bị quét

- **BSL** = cụm stop/lệnh chờ phía trên các đỉnh (EQH, đỉnh phiên, PDH). **SSL** = phía dưới các đáy.
- **Sweep (quét)**: giá chạy xuyên qua vùng thanh khoản rồi **không tiếp diễn** — đóng cửa trở lại. Đây là dấu hiệu đổi phe, nhưng không phải lệnh.

> [!WARNING]
> **Cạm bẫy quét thanh khoản:** Coi sweep là đảm bảo đảo chiều là sai lầm chết người. Giá có thể xuyên đỉnh đơn giản vì động lượng tăng còn mạnh rồi đi tiếp. Cần xác nhận: cấu trúc khung nhỏ đổi chiều (MSS), displacement ngược hướng, và một vùng vào lệnh hợp lý.

- Thứ tự chuẩn của một phiên "sạch": quét thanh khoản → MSS (đổi cấu trúc có xung lực) → hồi về FVG/OB → vào lệnh → target là vùng thanh khoản đối diện.

### 4.5 Vệ sinh chart

- Xoá vùng đã bị vô hiệu ngay khi nó bị phá bằng close — vùng chết gây vào lệnh chết.
- Màu theo hướng (xanh = cầu, đỏ = cung), không theo cảm xúc.
- Ghi lý do mỗi vùng bằng 3–5 chữ ("FVG H1 sau MSS", "PDL chưa quét") để hôm sau không phải đoán ý mình.

## 5. Thời điểm & phiên

### 5.1 Killzone theo giờ Việt Nam (đã quy đổi)

Giờ ICT tính theo America/New_York (có DST). Trong giai đoạn EDT (khi New York là UTC-4, ví dụ 19/10/2026), quy đổi sang UTC+7 như sau:

| Killzone | Giờ New York | Giờ Việt Nam | Ghi chú |
|:---|:---:|:---:|:---|
| Asia | 20:00 – 00:00 | 07:00 – 11:00 | Biên độ hẹp, hay tạo đỉnh/đáy phiên Á |
| London Open | 02:00 – 05:00 | 13:00 – 16:00 | Cửa sổ mạnh nhất buổi chiều VN |
| NY AM | 08:30 – 11:00 | 19:30 – 22:00 | Thanh khoản cao nhất (COMEX vàng & tin Mỹ; ICT FX truyền thống bắt đầu từ 07:00 NY) |
| London Close | 10:00 – 12:00 | 21:00 – 23:00 | Hay có đảo chiều cuối phiên Âu |
| NY Lunch | 12:00 – 13:00 | 23:00 – 00:00 | Nghỉ trưa New York — không phải cửa sổ vào lệnh |
| NY PM | 13:30 – 16:00 | 00:30 – 03:00 | Thanh khoản FX/vàng mỏng dần (chủ yếu quản lý lệnh cũ; chỉ số Mỹ và ngày FOMC vẫn có sóng) |

Silver Bullet (cửa sổ 60 phút theo ICT): 03:00–04:00 NY = **14:00–15:00 VN**; 10:00–11:00 NY = **21:00–22:00 VN**; 14:00–15:00 NY = **01:00–02:00 VN hôm sau**. Đây là các cửa sổ tập trung cao, không phải lệnh bắt buộc — không có setup thì không vào. Lưu ý **mùa đông EST (UTC-5, từ Chủ nhật đầu tháng 11 đến Chủ nhật thứ hai tháng 3)**: cộng thêm **+1 giờ** vào toàn bộ cột Giờ Việt Nam và các khung Silver Bullet (cụ thể mùa đông: Asia `08:00–12:00`, London Open `14:00–17:00`, NY AM `20:30–23:00`, London Close `22:00–00:00`, NY Lunch `00:00–01:00`, NY PM `01:30–04:00`; Silver Bullet `15:00–16:00`, `22:00–23:00` và `02:00–03:00` VN — riêng cửa sổ 14:00–15:00 NY chủ yếu hiệu quả với chỉ số Mỹ hoặc ngày FOMC).

### 5.2 Chi phí giao dịch theo giờ

- Spread vàng giãn rõ ở đầu phiên Á và quanh rollover; hẹp nhất trong London–NY overlap.
- Slippage tăng khi biến động lớn: đặt stop quá sát vùng giá dễ bị "hớt" bởi spread giãn chứ không phải do phân tích sai.
- Với account thi (prop), chi phí này ăn vào limit hằng ngày — không phải chi tiết nhỏ.

### 5.3 Tin tức

Không mở lệnh mới **30 phút trước** và đứng ngoài **15–30 phút sau** các sự kiện tác động cao (CPI, NFP, FOMC, phát biểu Fed). Lý do: vùng giá bị phá dữ dội, spread giãn, luật kỹ thuật nhiễu. Không "đoán hướng" trước tin, và tuyệt đối không giữ vị thế lớn qua tin khi tài khoản có mức lỗ tối đa cố định. Lịch kinh tế trong desk (`/macro?tab=calendar` / dock Calendar) dùng để chặn trước các cửa sổ này.

### 5.4 Đặc thù vàng (XAUUSD)

- Biên độ ngày của vàng có giai đoạn rất lớn: giữa tháng 10/2026 giá quanh **4.160 USD**, sau khi đã lập đỉnh lịch sử **5.602 USD (28/01/2026)**; nhịp giảm trong ngày từng về vùng 4.073–4.100 (đáy 5 phiên) trước khi hồi lên 4.145–4.170. Một số tài liệu 2026 ghi nhận biên độ ngày phổ biến 150–200 USD trong giai đoạn biến động cao.
- Hệ quả: **stop theo pips cố định là sai** với vàng. Stop phải tính theo cấu trúc và theo ATR, size phải suy ra từ stop đó (mục 8).
- Volatility tập trung London/NY; phiên Á thường chỉ tạo nền. Vàng phản ứng mạnh với lợi suất thực, USD, ETF flows và tin địa chính trị — những yếu tố này làm vùng kỹ thuật bị phá nhanh hơn các cặp tiền chính.
- Cuối tuần: không giữ lệnh qua gap nếu mức lỗ tối đa của bạn đang sát. Gap có thể nhảy qua stop và biến lỗ 0,5% thành 2–3%.

## 6. Bộ setup cốt lõi

Mỗi setup dưới đây phải được dùng cùng một cách trong ít nhất 50–100 lệnh trước khi đánh giá. Đổi setup giữa dòng làm dữ liệu nhiễu và không xác định được bạn giỏi cái gì.

### 6.1 Trend pullback (setup chủ lực)

| Mục | Nội dung |
|:---|:---|
| Bối cảnh | D1/H4 có chuỗi HH–HL (hoặc LH–LL), giá hồi về vùng discount (mua) / premium (bán) |
| Vùng vào | OB/FVG H1–M15, fib 0,5–0,705, đỉnh/đáy cấu trúc cũ, số tròn |
| Trigger | Nến tín hiệu đóng cửa phản ứng tại vùng (pin bar/engulfing), hoặc break đỉnh/đáy nến tín hiệu |
| Stop | Sau đỉnh/đáy wick + đệm spread (lệnh bán cộng ≥ 1× spread) và đệm nhiễu (0,05–0,15 × ATR) |
| Target | Đỉnh/đáy cũ gần nhất / vùng thanh khoản đối diện (BSL/SSL) |
| Bỏ lệnh khi | Target gần hơn 2R; giá phá CHoCH ngược chiều trên khung vào lệnh; pullback đi quá sâu phá vùng gốc |

### 6.2 Breakout + retest

| Mục | Nội dung |
|:---|:---|
| Bối cảnh | Range/flag biên rõ, ít nhất 2 lần phản ứng mỗi biên |
| Trigger | Nến **đóng cửa** ngoài biên với range > 1,2 × ATR; sau đó giá retest biên (hoặc FVG để lại của nến phá) |
| Stop | Trong biên vừa phá, sau vùng retest |
| Target | Chiều cao range chiếu ra (measured move) hoặc vùng thanh khoản ngoài biên |
| Bỏ lệnh khi | Retest không giữ (đóng cửa trở lại trong range) → chuyển sang setup 6.5 |

Yêu cầu nến **đóng cửa** ngoài mức phá thay vì chỉ chạm, và ưu tiên chờ retest — đây là hai bộ lọc giảm false break hiệu quả nhất.

### 6.3 Liquidity sweep reversal

| Mục | Nội dung |
|:---|:---|
| Bối cảnh | Có vùng thanh khoản rõ: PDH/PDL, EQH/EQL, đỉnh phiên cũ |
| Trigger | Giá quét qua vùng, **đóng cửa trở lại trong vùng**, kèm MSS trên M15/M5 và displacement |
| Vùng vào | Vào theo nến xác nhận sau khi đóng cửa trở lại trong vùng hoặc retest mức vừa quét (nếu chờ đủ chuỗi MSS + FVG/OB + CE thì thuộc setup 6.6) |
| Stop | Ngoài đỉnh/đáy vừa quét + đệm |
| Target | Thanh khoản đối diện, hoặc EQ của range gần nhất |
| Bỏ lệnh khi | Sweep xảy ra thuận xu hướng mạnh và cấu trúc chưa hề đổi; không có displacement |

### 6.4 Range fade (đánh biên)

| Mục | Nội dung |
|:---|:---|
| Bối cảnh | Range rõ, không có xu hướng trên D1/H4 |
| Trigger | Giá tới sát biên, nến từ chối (bóng dài) chứ không phá (nếu giá đã phá ra ngoài biên rồi đóng cửa quay lại thì phân loại sang setup 6.5) |
| Stop | Ngoài biên + đệm |
| Target | EQ của range hoặc biên đối diện (chốt sớm hơn nếu range hẹp) |
| Bỏ lệnh khi | Biên bị phá bằng close; range hẹp hơn 2 lần stop |

### 6.5 False breakout (bẫy)

| Mục | Nội dung |
|:---|:---|
| Bối cảnh | Biên range/level đã bị test nhiều lần, phá vỡ bằng bóng hoặc nhịp đi quá nhanh |
| Trigger | Giá vượt biên nhưng đóng cửa trở vào trong (failed breakout), sau đó có nến ngược hướng |
| Stop | Ngoài đỉnh/đáy vừa quét |
| Target | Giữa range / biên đối diện |
| Bỏ lệnh khi | Sau lần quét giá tiếp tục đóng cửa ngoài biên — lúc đó là breakout thật |

### 6.6 Chuỗi SMC "A": sweep → MSS → FVG/OB

Trình tự đầy đủ, là dạng setup chất lượng cao nhất trong trường phái SMC/ICT:

1. **Sweep**: giá quét một vùng thanh khoản rõ (BSL/SSL/PDH/PDL).
2. **Displacement + MSS**: nhịp đảo có xung lực, phá cấu trúc khung nhỏ và **để lại FVG**.
3. **Hồi về POI**: giá hồi vào FVG/OB — lý tưởng là FVG nằm trong OB hoặc OB nằm trong FVG (confluence tăng xác suất).
4. **Xác nhận & vào lệnh**: limit tại CE (50% FVG) hoặc chờ nến xác nhận ở khung vào.
5. **Invalidation**: đóng cửa vượt qua vùng POI; stop đặt ngoài đỉnh/đáy vừa quét + đệm (bảo thủ, tỉ lệ thắng cao hơn) hoặc ngay ngoài biên xa của OB/FVG gốc (tối ưu R:R, dễ bị quét hơn).
6. **Target**: thanh khoản đối diện hoặc biên bên kia của dealing range.

> [!TIP]
> **Mẹo thực chiến OTE & CE:** Khi một OB nằm ngay cạnh hoặc bao trọn một FVG đang hoạt động, xác suất thành công tăng vọt. Hãy ưu tiên đặt limit tại CE (50% FVG) để đạt tỷ lệ R:R tối ưu thay vì vội vàng vào lệnh thị trường.

### 6.7 Setup "trông đẹp" vẫn thua — phân tích ví dụ

Một cây pin bar ở vùng cầu trông hoàn hảo vẫn có thể thua vì: (a) khung D1 đang giảm và vùng 4.100 chỉ là điểm dừng tạm; (b) cách vùng giá chỉ 12 USD là BSL chưa quét trong khi stop 10 USD (target không đủ 2R); (c) tin CPI ra sau đó 20 phút (vi phạm quy tắc chặn 30 phút); (d) đặt stop sát đúng đáy wick không có đệm nhiễu nên bị hớt khi Bid giật nhẹ lúc thanh khoản mỏng. **Bốn nguyên nhân này đều nằm trong tầm kiểm soát của bạn** — không phải "thị trường xấu tính". Nhật ký là nơi phân loại lỗi này một cách vô cảm (mục 12).

## 7. Ba cách vào lệnh

Chọn **một** model cho mỗi setup và giữ cố định. Trộn model giữa phiên làm số liệu của bạn vô nghĩa.

| Model | Cách làm | Ưu điểm | Nhược điểm | Hợp với |
|:---|:---|:---|:---|:---|
| Xác nhận (confirmation) | Đặt Buy/Sell Stop vượt đỉnh/đáy nến tín hiệu ngay khi nến tín hiệu đóng cửa, hoặc chờ nến kế tiếp đóng cửa vượt qua rồi vào bằng lệnh thị trường (market order) | Tỉ lệ thắng cao hơn, ít dính bẫy | Giá vào xấu, stop xa hơn → R:R giảm | Người mới, account thi cần an toàn |
| Retest (break & retest) | Chờ phá vùng, sau đó vào khi giá quay lại test vùng đó | Giá tốt hơn, stop gần hơn | Nhiều lệnh "hụt" vì giá không quay lại | Xu hướng mạnh, breakout range |
| Dự phóng (anticipation/limit) | Đặt limit tại 50% thân nến tín hiệu, CE của FVG, fib 0,705, Mean Threshold của OB | Giá tốt nhất, R:R cao nhất | Tỉ lệ thắng thấp hơn, dễ bị quét rồi giá mới đi | Người có dữ liệu xác nhận vùng phản ứng tốt |

### 7.1 Nguyên tắc vào lệnh

- **Định nghĩa invalidation trước khi vào.** Stop không phải "khoảng cách tôi chịu được", nó là "chỗ chứng minh tôi sai". Đặt trước khi có lệnh để quyết định không bị cảm xúc chi phối.
- **Không đuổi giá.** Nếu nến đã đi quá 60–70% quãng đường tới target (hoặc dealing range) thì bỏ, ghi vào nhật ký là "missed". Đuổi giá là cách phổ biến để đổi một setup tốt thành một lệnh lỗ.
- **Đặt SL và TP cùng lúc với entry** (lệnh Bracket: SL và TP gắn OCO tự hủy lẫn nhau), không để "tý nữa đặt".
- **Đệm chống spread & nhiễu**: vì chart hiển thị giá **Bid** còn SL lệnh bán (short) khớp theo giá **Ask**, với **lệnh bán** phải cộng tối thiểu **1,0–1,5 × spread hiện tại** + đệm cấu trúc; với **lệnh mua** cộng đệm nhiễu **0,05–0,15 × ATR** (hoặc 0,5–1 × spread khi thị trường mỏng).
- **Chia phần**: nếu vùng vào lệnh rộng, chia 2 limit (CE và 0,705) với cùng tổng rủi ro, không tăng tổng rủi ro (tính lot riêng từng phần theo khoảng stop từng mức để tổng lỗ chạm SL vẫn đúng 1R).
- **Một cặp một lệnh**: không mở lệnh thứ hai cùng hướng cùng cặp nếu lệnh đầu chưa có lãi — đó là DCA trá hình (xem mục 8.7; ngoại trừ kế hoạch chia 2 limit đã ấn định tổng rủi ro cố định ở trên). Đồng thời không mở đồng thời nhiều cặp tương quan cùng chiều USD/vàng (ví dụ Long XAUUSD + Long EURUSD + Long GBPUSD); giữ tổng rủi ro ròng nhóm tương quan ≤ 1% vốn.

## 8. Stop loss & quản trị vốn

Đây là phần quyết định bạn còn sống hay không; phần đọc chart chỉ quyết định bạn sống nhanh hay chậm.

### 8.1 Stop đặt ở đâu

| Cách | Công thức | Dùng khi |
|:---|:---|:---|
| Theo cấu trúc | Ngoài swing gần nhất + đệm | Luôn luôn là mặc định |
| Theo ATR | 1,0–1,5 × ATR(14) khung vào lệnh | Khi cấu trúc gần quá, không đủ chỗ |
| Ngoài wick tín hiệu | Đáy/đỉnh wick + 0,1–0,2 × ATR | Pin bar, sweep |
| Ngoài vùng POI | Ngoài OB/FVG gốc | Setup SMC 6.6 |

**Không được**: dời stop ra xa khi giá đi ngược, bỏ stop "cho nó tự hồi", hoặc đặt stop theo số tiền muốn mất (đó là đảo ngược logic — tiền phải suy ra từ stop, không phải ngược lại).

### 8.2 R:R và điểm hoà vốn — bảng số

| R:R | Tỉ lệ thắng cần để hoà vốn | Kỳ vọng/lệnh ở WR 45% | Ở WR 55% |
|:---:|---:|---:|---:|
| 1:1 | 50,0% | −0,10R | +0,10R |
| 1:1,5 | 40,0% | +0,13R | +0,38R |
| 1:2 | 33,3% | +0,35R | +0,65R |
| 1:2,5 | 28,6% | +0,58R | +0,93R |
| 1:3 | 25,0% | +0,80R | +1,20R |
| 1:4 | 20,0% | +1,25R | +1,75R |

Kết luận thực dụng: **R:R ≥ 2 (tức 1:2, tỉ lệ rủi ro:lợi nhuận) là ngưỡng lọc kỷ luật đề xuất**. Dưới 1:1,5 bạn phải thắng trên 40% chỉ để không mất tiền — trong khi chi phí giao dịch luôn kéo con số đó lên cao hơn nữa. Đây là lý do luật "target phải ≥ 2R, nếu không thì bỏ lệnh" hoạt động tốt: nó tự lọc phần lớn setup xấu trước khi bạn kịp vào.

### 8.3 Một lệnh rủi ro bao nhiêu

| Mức rủi ro | 6 lệnh thua liên tiếp | 10 lệnh | 20 lệnh |
|:---:|---:|---:|---:|
| 0,25%/lệnh | 1,5% | 2,5% | 5,0% |
| 0,5%/lệnh | 3,0% | 5,0% | 10,0% |
| 1,0%/lệnh | 6,0% | 10,0% | 20,0% |

Khuyến nghị: 0,25–0,5%/lệnh khi giao dịch tài khoản thi có **drawdown tĩnh** (mức lỗ tối đa tính từ số dư ban đầu, không trailing). Rủi ro 1%/lệnh chỉ ổn với người đã có dữ liệu 200+ lệnh xác nhận tỉ lệ thắng thật. Bảng trên tính theo **vốn cố định ban đầu (drawdown tĩnh)**; nếu tính theo % vốn hiện tại (lãi/lỗ kép), 20 lệnh thua 1% là 18,2%. Lưu ý bất đối xứng hồi vốn (lỗ 20% cần lãi +25% để về bờ) và với tài khoản **trailing drawdown** nên giữ rủi ro ở mức 0,25%/lệnh.

### 8.4 Chuỗi thua là bình thường — xác suất cụ thể

Xác suất gặp ít nhất một chuỗi thua dài trong 100 lệnh (giả định các lệnh độc lập và không tính lệnh hoà vốn — thực tế có thể cao hơn khi các lệnh tương quan theo chế độ thị trường):

| Tỉ lệ thắng | Chuỗi ≥5 | Chuỗi ≥8 | Chuỗi ≥10 | Chuỗi ≥12 |
|:---:|---:|---:|---:|---:|
| 50% | 81,0% | 17,0% | 4,4% | 1,1% |
| 45% | 92,0% | 30,7% | 10,1% | 3,1% |
| 40% | 97,6% | 49,0% | 20,5% | 7,7% |

Diễn giải: một hệ thống thắng 45% gần như chắc chắn có lúc thua 5 lệnh liên tiếp trong 100 lệnh, và có khoảng 10% cơ hội thua 10 lệnh liên tiếp. **Điều này không phải hệ thống hỏng — đó là toán học.** Vì vậy phải chọn mức rủi ro sao cho 10–12 lệnh thua liên tiếp vẫn nằm trong giới hạn drawdown cho phép, và phải có luật dừng ngày để không tự tay biến chuỗi thua bình thường thành tài khoản cháy.

### 8.5 Công thức sizing và bảng cho XAUUSD

Công thức: **Lot = (Số dư × %rủi ro) / (Khoảng stop tính bằng USD giá × Kích thước hợp đồng)**. Với vàng, hợp đồng chuẩn 100 oz nên mỗi 1 USD dịch chuyển giá = 100 USD/lot (lưu ý thuật ngữ MT5 với báo giá 2 chữ số thập phân như `4160.00`: `1 point MT5 = 0,01 USD = 1 USD/lot`, `1 pip = 0,10 USD = 10 USD/lot` — tránh nhầm 100 lần giữa point và USD giá; nếu broker báo 3 chữ số thì `1 point = 0,001 USD`).

| Số dư | Rủi ro | Stop 3$ | Stop 5$ | Stop 8$ | Stop 12$ |
|---:|:---:|---:|---:|---:|---:|
| 10.000 | 0,5% | 0,167 | 0,100 | 0,062 | 0,042 |
| 10.000 | 1,0% | 0,333 | 0,200 | 0,125 | 0,083 |
| 25.000 | 0,5% | 0,417 | 0,250 | 0,156 | 0,104 |
| 25.000 | 1,0% | 0,833 | 0,500 | 0,312 | 0,208 |
| 50.000 | 0,5% | 0,833 | 0,500 | 0,312 | 0,208 |
| 50.000 | 1,0% | 1,667 | 1,000 | 0,625 | 0,417 |
| 100.000 | 0,5% | 1,667 | 1,000 | 0,625 | 0,417 |
| 100.000 | 1,0% | 3,333 | 2,000 | 1,250 | 0,833 |

Lưu ý khi dùng bảng: (a) bảng trên in 3 chữ số lý thuyết — khi đặt lệnh trên MT5 luôn **làm tròn XUỐNG** bước 0,01 lot; nếu kết quả < 0,01 lot thì **bỏ lệnh**, chuyển hợp đồng mini (10 oz) hoặc chờ điểm vào có stop cấu trúc ngắn hơn (tuyệt đối không làm tròn lên và không nới stop chỉ để khớp lot); (b) cộng thêm commission và swap vào ngưỡng rủi ro; (c) kiểm tra giá trị tick của broker bạn (một số broker đặt 1 lot vàng = 10 oz, không phải 100 oz — sai hệ số này là sai 10 lần rủi ro).

### 8.6 Quản lý lệnh sau khi vào

- **Không kéo stop ra xa.** Đây là hành vi phá huỷ tài khoản số một.
- Dời stop về hoà vốn chỉ khi có **lý do cấu trúc** (ví dụ đã tạo swing mới), không dời vì sợ.
- Chốt partial theo luật cố định (ví dụ 50% ở 1R, phần còn lại theo trailing cấu trúc) — và ghi vào playbook, không tùy hứng (lưu ý toán học: chốt 50% ở 1R và 50% ở 2,5R làm R thực nhận giảm từ 2,5R xuống 1,75R — chỉ dùng khi dữ liệu MFE/MAE ở mục 12.2 xác nhận nó cải thiện kỳ vọng thực tế).
- Trailing theo đáy/đỉnh swing mới, không theo cảm giác "thấy sắp đảo".
- Nếu giá đi đúng hướng nhưng chậm bất thường và đã 2/3 thời gian kỳ vọng, cân nhắc đóng sớm hoặc dời stop — nhưng phải nhất quán.

### 8.7 DCA khi giá đi ngược — con số cụ thể (phần quan trọng nhất của mục này)

Với account 50.000 USD, trần rủi ro 0,5% (= 250 USD), entry 4.160, stop 4.144 (16 USD) → công thức ra 0,156 lot; giả sử trader vào bảo thủ **0,125 lot** (rủi ro ban đầu **200 USD = 0,40%**). Nếu khi giá đi ngược bạn nhồi thêm **0,125 lot mỗi 10 USD**, giữ nguyên stop cách entry cuối 16 USD:

| Số lần nhồi | Tổng vị thế | Giá TB | Stop | Lỗ khi stop | % tài khoản |
|:---:|---:|---:|---:|---:|---:|
| 1 (kế hoạch) | 0,125 lot | 4.160,0 | 4.144 | 200 USD | 0,40% |
| 2 | 0,250 lot | 4.155,0 | 4.134 | 525 USD | 1,05% |
| 3 | 0,375 lot | 4.150,0 | 4.124 | 975 USD | 1,95% |
| 4 | 0,500 lot | 4.145,0 | 4.114 | 1.550 USD | 3,10% |
| 5 | 0,625 lot | 4.140,0 | 4.104 | 2.250 USD | 4,50% |

Và nếu giá không dừng ở stop mà đi sâu hơn (gap, tin, xu hướng mạnh):

| Kịch bản | Giá về | Lỗ | % tài khoản |
|:---|---:|---:|---:|
| Nhồi 3 lần | 4.104 | 1.725 USD | 3,45% |
| Nhồi 3 lần | 4.074 | 2.850 USD | 5,70% |
| Nhồi 4 lần | 4.094 | 2.550 USD | 5,10% |
| Nhồi 4 lần | 4.064 | 4.050 USD | 8,10% |
| Nhồi 5 lần | 4.084 | 3.500 USD | 7,00% |
| Nhồi 5 lần | 4.054 | 5.375 USD | 10,75% |

> [!WARNING]
> **Hiểm họa DCA khi giá đi ngược:**
> 1. **DCA đều lot biến rủi ro 0,40% thành 1,95%–4,50% tại stop (và 5,7%–10,75% nếu trượt giá/gap) chỉ với 3–5 lần nhồi.** Với quỹ có mức lỗ tối đa tĩnh, đây là con đường cháy tài khoản nhanh nhất, kể cả khi "giá rồi sẽ hồi".
> 2. **Giá TB chỉ được cải thiện một nửa số bước** $((n-1)/2 \times \text{khoảng cách})$: nhồi 5 lần đưa giá TB từ 4.160 xuống 4.140 — nhưng tổng vị thế tăng 5 lần. Lợi ích giá nhỏ hơn nhiều so với rủi ro tăng thêm.
> 3. Nếu vẫn muốn dùng chiến lược trung bình giá, nó phải là **một kế hoạch viết trước** với: tổng số lần tối đa, tổng rủi ro tối đa, khoảng cách cố định, và mức giá vô hiệu tuyệt đối. DCA có luật là một hệ thống; DCA theo cảm xúc là một ván cờ bạc liều mạng! Lưu ý prop firm: nhiều quỹ (như Goat Funded Trader) cấm tuyệt đối chiến lược martingale/grid-recovery, còn FTMO hạn chế nhồi vị thế một chiều quá mức — xem [Quỹ CFD 10K & 25K 2026](./quy-cfd-10k-25k-2026.md).

## 9. Kiên nhẫn canh lệnh

Chương này là phần khó nhất và cũng là phần tạo ra phần lớn lợi nhuận dài hạn. Không phải vì nó phức tạp, mà vì nó đòi hỏi hành vi ngược bản năng.

### 9.1 Cái giá thật của sự sốt ruột

Hầu hết tài khoản không nổ vì một lệnh thảm hoạ, mà **chảy máu từ từ** bằng hàng chục lệnh tầm thường. Một lệnh xấu có stop đúng thì chỉ mất một khoản xác định. Nhưng nó còn lấy đi hai thứ khác: **vốn chờ** và **sự tập trung** — đúng vào lúc setup A+ xuất hiện. Bạn hoặc bỏ lỡ nó, hoặc vào muộn, size nhỏ, đầu óc đang bận lệnh dở.

Đó là chi phí cơ hội của sự sốt ruột, và nó lớn hơn nhiều so với khoản lỗ trên lệnh dở.

### 9.2 Định nghĩa A+ bằng giấy, có điểm

Định nghĩa A+ phải cụ thể đến mức người khác đọc cũng chấm được. Ví dụ thang 9 điểm dùng được cho Price Action:

| Tiêu chí | Điểm | Cách chấm |
|:---|:---:|:---|
| Cấu trúc HTF (D1/H4) thuận chiều lệnh | 2 | Ngược chiều = 0, đi ngang = 1 |
| Vùng giá đúng loại, tươi, có phản ứng lịch sử | 2 | Vùng chưa test = 2, đã test 1 lần = 1, đã test 2+ lần = 0 |
| Nến tín hiệu đạt chuẩn (range ≥ 0,8 ATR, close đúng hướng) | 1 | Không đạt = 0 |
| Có logic thanh khoản (sweep / BSL–SSL chưa bị lấy) | 1 | Không rõ = 0 |
| Trong killzone hoặc cửa sổ đã định | 1 | Ngoài giờ = 0 |
| Không có tin tác động cao trong 30 phút tới | 1 | Có tin = 0 |
| R:R ≥ 2 tính đến vùng đối ứng gần nhất | 1 | < 2R = 0 |

> [!IMPORTANT]
> **Bộ lọc A+ Scorecard (≥ 7/9):**
> - **Điều kiện bắt buộc (Hard Veto — vi phạm bất kỳ mục nào → BỎ ngay, bất kể tổng điểm):** giá tại đúng vùng đã đánh dấu, đã xác định Invalidation & đặt SL, size nằm trong % rủi ro cho phép, R:R ≥ 2, và không có tin tác động cao trong 30 phút tới.
> - **≥ 7/9 điểm:** Đạt chuẩn A+, đủ điều kiện thực thi lệnh với rủi ro 0,25%–0,50% vốn.
> - **5–6 điểm:** Ghi vào nhật ký là *"B trade, đã bỏ"* — đây là hành động kỷ luật mẫu mực.
> - **< 5 điểm:** Tuyệt đối không nhìn lại, đóng chart ngay lập tức.

Điểm mấu chốt về mặt tâm lý: một khi tiêu chuẩn đã viết ra, việc "bỏ qua" trở thành hành động có bằng chứng, không phải sự nhút nhát. Bạn không bỏ lỡ cơ hội — bạn đang thi hành luật của chính mình. (Ghi chú đồng bộ: trên `/playbook` của desk, bộ máy tự động siết ngưỡng thực thi lên `≥ 8/9` điểm để lọc nhiễu thuật toán, trong khi giao dịch đọc tay dùng `≥ 7/9` kèm đủ 5 Hard Veto.)

### 9.3 Chờ chủ động, không chờ thụ động

Chờ lệnh không phải ngồi nhìn nến. Nó là một quy trình:

- **Kịch bản if-then viết trước phiên**: "Nếu giá quét 4.100 rồi có MSS trên M15 → chờ FVG M5, limit tại CE, stop dưới đáy quét." Khi kịch bản có sẵn, bạn không cần quyết định trong lúc adrenaline đang chạy.
- **Alert thay vì mắt**: đặt thông báo tại vùng giá. Ngồi nhìn chart 4 tiếng là cách chắc chắn nhất để tự tạo ra lệnh.
- **Time-box**: chỉ ngồi chart trong killzone mình chọn (2–3 tiếng/ngày). Ngoài khung giờ đó đóng platform — không phải vì kỷ luật khổ hạnh, mà vì xác suất lệnh xấu tăng vọt khi bạn xem chart ngoài kế hoạch.
- **Watchlist tối đa 3–5 mã** (với desk: vàng + 2–4 cặp chính). Nhiều hơn thì không thể theo dõi level cho đúng.
- **Camp out tại vùng**: chờ giá đến vùng đã đánh dấu, không đi tìm pattern khắp chart.

### 9.4 Nguồn gốc sự sốt ruột: chán và áp lực

| Trạng thái | Biểu hiện | Đối sách |
|:---|:---|:---|
| Chán (boredom) | Thị trường chậm, tay muốn bấm nút, hạ tiêu chuẩn cho vui | Đóng platform, đi làm việc khác; coi không giao dịch là kết quả hợp lệ |
| FOMO | Thấy nhịp chạy mạnh rồi vào muộn ở đỉnh | Nhắc lại: cơ hội luôn có lại; ghi "missed" rồi thôi |
| Trả thù (revenge) | Vừa thua, muốn lấy lại ngay | Luật 2 lỗ/dừng ngày; rời máy |
| Tự tin quá mức | Thắng 3 lệnh liên tiếp, tăng size, bỏ checklist | Size cố định theo % cố định; không tăng sau chuỗi thắng |
| Sợ sai | Không dám vào lệnh đúng chuẩn, hoặc thoát lệnh sớm | Chấm điểm execution tách khỏi P&L; giảm size để giảm áp lực cảm xúc |
| Tilt | Sau lệnh thua lớn, bỏ toàn bộ luật | Ngắt bắt buộc 24 giờ, review trước khi vào lại |

Cơ chế chống tilt hiệu quả nhất là **các luật cứng được thi hành trước khi cảm xúc lên tiếng**: giới hạn lỗ ngày, luật tạm nghỉ sau 3 lỗ liên tiếp trong tuần, và một người/ một quy trình tick lại checklist (trong desk có thể dùng Journal + zoom-out).

### 9.5 Kiên nhẫn để giữ lệnh

Kiên nhẫn có hai mặt, và mặt thứ hai bị bỏ quên:

- **Chờ để vào** (patience to wait): không vào lệnh B/C vì chán.
- **Chờ để giữ** (patience to hold): không cắt non vì sợ, không dời TP vì tham, để kế hoạch chạy tới target đã định.

Cách thực hành mặt thứ hai: chốt partial theo luật đã viết, phần còn lại chỉ được can thiệp khi cấu trúc thay đổi (đóng cửa qua swing bảo vệ). Và nhắc lại nguyên tắc quan trọng: **một lệnh lãi bị chốt non nhưng đúng kế hoạch là một lệnh tốt; một lệnh lãi vi phạm kế hoạch là một lệnh tồi.**

### 9.6 Nhịp giao dịch — các luật cứng

| Luật | Con số đề xuất | Vì sao |
|:---|:---:|:---|
| Số lệnh tối đa/ngày | 1–3 | Nhiều hơn gần như luôn là hạ tiêu chuẩn |
| Dừng ngày | 2 lệnh thua hoặc −2R | Chặn chuỗi thua tích luỹ trong ngày (tương đương −0,5% đến −1,0% vốn ở mức 0,25–0,5%/lệnh) |
| Tạm nghỉ tuần | 3 lỗ liên tiếp trong tuần | Nghỉ 1 ngày, review dữ liệu trước khi giao dịch tiếp |
| Giới hạn lỗ ngày cá nhân | ≤ 1/3 limit của quỹ | Luôn có đệm cho sai sót/kỹ thuật (lưu ý quỹ daily DD 2%–2,5% như E8 cần giữ risk ≤ 0,25%/lệnh để không vượt 1/3 limit) |
| Thời gian ngồi chart | 2–3 giờ/killzone | Giảm giao dịch do chán |
| Sau 1 lệnh thắng lớn | Không tăng size | Tránh tự tin quá mức |

### 9.7 Đo kiên nhẫn như một chỉ số hiệu suất

Hầu hết trader chỉ ghi P&L. Những chỉ số dưới đây nói thật hơn nhiều:

| Chỉ số | Cách đo | Mục tiêu |
|:---|:---|:---|
| Số lệnh/ngày | Đếm | 1–3 |
| Tỉ lệ lệnh đạt ≥ 7/9 điểm | Điểm chấm trước khi vào | > 80% |
| Tỉ lệ thắng theo grade (A/B/C) | P&L nhóm theo điểm | A phải cao hơn C rõ rệt |
| Số setup đã pass đúng | Log "bỏ lệnh" | Càng nhiều càng tốt |
| Số lệnh vào vì chán/trả thù | Tự khai trong nhật ký | Tiến về 0 |
| Thời gian giữ lệnh thắng so với thua | Ghi nhận | Thắng giữ lâu hơn thua |

Vài tuần dữ liệu là đủ để bạn có lập luận bằng số cho việc chờ. Không cần niềm tin — cần bảng dữ liệu.

### 9.8 Ngày không có setup: làm gì

Đây là chỗ quyết định. Phương án thay thế cho việc bấm nút:

- Nghiên cứu level cho các phiên tới (đánh dấu trước, ghi kịch bản if-then).
- Replay 10–20 setup cũ trên chart, chấm điểm theo checklist 9.2, so với kết quả thật.
- Đọc lại nhật ký 20 lệnh gần nhất, tìm 3 mẫu lỗi lặp lại.
- Cập nhật playbook: thêm 1 ví dụ, sửa 1 luật.
- Xem lại lịch tin tuần và các mốc thanh khoản lớn chưa bị lấy.

Và ghi nhận: **kết thúc một phiên bằng 0 lệnh khi không có setup đủ chuẩn là một phiên thắng.** Vốn còn nguyên, thống kê không bị bẩn, và phần thưởng là sự minh mẫn — thứ mà người vừa thua 3 lệnh tầm thường không còn.

### 9.9 Tư duy xác suất

- Không có "lượt bù": lệnh thua trước không làm lệnh sau dễ thắng hơn (tuy nhiên trong thực tế các lệnh vẫn có thể tương quan theo chế độ thị trường, cụm biến động và tương quan cặp tiền — đừng mở cùng lúc nhiều lệnh trùng hướng USD/vàng).
- Phân tầng cỡ mẫu: 20–30 lệnh chỉ dùng để **review kỷ luật thực thi** (không sửa hệ thống sau 3 lệnh thua); 100 lệnh backtest để **sàng lọc setup lỗi**; ≥ 200 lệnh mới đủ ý nghĩa thống kê để khẳng định lợi thế.
- Hãy nghĩ bằng R, không bằng tiền: "tôi vừa thực hiện một lệnh −1R đúng luật" thay vì "tôi vừa mất 250 đô".
- Chuỗi thua nằm trong phân bố (mục 8.4) — chuẩn bị vốn và tâm lý cho chúng từ trước, khi bạn còn bình tĩnh.

## 10. Quy trình chuẩn (SOP)

### 10.1 Trước phiên (10–20 phút)

1. Chấm bias khung D1/H4 → 1 câu kết luận duy nhất (tăng/giảm/đi ngang).
2. Đánh dấu 3–7 vùng quan trọng (PWH/PWL/PDH/PDL, swing, số tròn, FVG/OB chưa dùng).
3. Kiểm tra lịch tin trong 4 giờ tới; xác định cửa sổ không giao dịch.
4. Chọn tối đa 2 cặp, viết kịch bản if-then cho từng vùng (bao gồm cả kịch bản "không làm gì").
5. Xác định giới hạn lỗ ngày và số lệnh tối đa của mình.

### 10.2 Khi setup đang hình thành — checklist 9 câu

> **Phân biệt 9.2 và 10.2:** Bảng 9.2 chấm **chất lượng setup** theo trọng số (7 tiêu chí = 9 điểm, trong đó HTF và độ tươi vùng mỗi mục 2 điểm; còn SL & Size là Hard Veto ngoài điểm). Checklist 10.2 bên dưới là **9 câu rà soát thao tác trước khi bấm nút** (mỗi câu 1 điểm, tách riêng SL và Size thành 2 cổng bắt buộc để không bao giờ quên khi vào lệnh thật).

| # | Câu hỏi | Nếu "không" |
|:---:|:---|:---|
| 1 | Cấu trúc HTF có thuận chiều lệnh? | Bỏ |
| 2 | Giá có ở đúng vùng đã đánh dấu trước phiên? | Bỏ |
| 3 | Vùng này tươi hay đã bị chạm nhiều lần? | Cân nhắc giảm điểm |
| 4 | Có nến tín hiệu đạt chuẩn (range, close, bóng)? | Chờ nến tiếp theo |
| 5 | Có logic thanh khoản/thanh khoản đối diện rõ? | Bỏ |
| 6 | Invalidation đã xác định và stop đặt ở đó chưa? | Không vào khi chưa có |
| 7 | Target gần nhất có ≥ 2R? | Bỏ |
| 8 | Size đã tính từ stop, có nằm trong % rủi ro cho phép? | Tính lại |
| 9 | Đang trong killzone và không có tin tác động cao? | Chờ |

### 10.3 Sau lệnh (2 phút)

Ghi ngay, không để hôm sau: setup, khung, điểm chấm checklist, entry/stop/target, size, R kết quả, cảm xúc khi vào và khi thoát, **điểm execution (A–F) độc lập với lãi/lỗ**, và ảnh chụp chart.

Nguyên tắc chấm điểm: **lệnh lãi nhưng vi phạm luật = F. Lệnh lỗ nhưng thực hiện đúng kế hoạch = A.** Nếu bạn chấm điểm theo P&L, bạn đang dạy bản thân vi phạm luật.

### 10.4 Mười luật treo cạnh màn hình

1. Không có setup đủ điểm thì không có lệnh.
2. Kiểm tra HTF trước mọi quyết định.
3. Invalidation trước, stop sau, size cuối cùng.
4. R:R tối thiểu 2, nếu không thì bỏ.
5. Rủi ro cố định 0,25–0,5%/lệnh.
6. Không dời stop ra xa. Không bao giờ.
7. 2 lệnh thua → đóng máy trong ngày.
8. Không đuổi giá, không DCA theo cảm xúc.
9. Ghi nhật ký trước khi tắt máy.
10. Bảo toàn vốn là công việc, lợi nhuận là hệ quả.

## 11. Ví dụ thực chiến XAUUSD

Số liệu minh hoạ theo giá vàng giữa tháng 10/2026 (~4.160 USD, đỉnh lịch sử 5.602 USD ngày 28/01/2026, đáy 5 phiên gần 4.073–4.100). Không phải khuyến nghị — mục đích là cho thấy quy trình ra số.

### 11.1 Bối cảnh và kịch bản

- D1: sau đỉnh lịch sử, giá đang **đi ngang trong biên độ lớn 4.070–4.220** (range trung hạn, chưa tạo xu hướng mới).
- H4: vùng supply **4.205–4.215** ở biên trên (premium) chưa bị phá; vùng demand/FVG tươi **4.095–4.102** ở biên dưới (discount) nằm ngay dưới đáy 5 phiên (SSL 4.100).
- Kịch bản A (bán từ biên trên premium): chờ giá vào 4.205–4.215, có nến từ chối + MSS trên M15 → entry **retest 4.190**, stop ngoài vùng supply (**4.220**), target **4.100** (SSL, chốt 50% ở 1R tại 4.160).
- Kịch bản B (mua từ biên dưới discount): chờ **sweep** 4.100 vào vùng demand tươi + displacement M15 + vào limit tại CE của FVG → target **4.160**.

### 11.2 Kịch bản A — con số

Giả sử account 50.000 USD, rủi ro 0,5% = 250 USD.

| Bước | Giá | Ghi chú |
|:---|:---:|:---|
| Vùng vào | 4.205 – 4.215 | Supply H4 + đỉnh gần, kèm BSL phía trên |
| Tín hiệu | Pin bar H1 đóng cửa dưới 4.215 + MSS M15 | Bóng trên ≥ 2/3 range, phá swing low M15 |
| Entry (retest) | 4.190 | Retest vùng FVG/breakout M15 sau MSS |
| Stop | 4.220 | Ngoài đỉnh vùng supply 4.215 + đệm spread (≥ 1,5× spread) |
| Khoảng stop | 30 USD | ≈ 1,1 × ATR H1 (đo tại thời điểm vào) |
| Size | 0,08 lot | 250 / (30 × 100) = 0,083 → làm tròn xuống 0,08 lot (rủi ro thực 240 USD = 0,48%) |
| Target | 4.100 | Vùng SSL/đáy 5 phiên |
| R:R | 1:3 (3,0R) | (4.190 − 4.100) / 30 = 3,0 |

Nếu giá đi đúng: **+720 USD (+1,44% tài khoản)**. Nếu sai: **−240 USD (−0,48%)**. Nếu vào đúng nhưng giá chỉ về **4.155** rồi đảo: chốt partial 50% (0,04 lot) ở 1R (**4.160**) và dời stop 0,04 lot còn lại về entry — kết quả thực tế **+120 USD (+0,24%)** và phần còn lại hoà vốn, không phải "lệnh thua vì tôi tham".

### 11.3 Kịch bản B — và một lần thua đúng luật

| Bước | Giá | Ghi chú |
|:---|:---:|:---|
| Sweep | 4.098 | Quét SSL dưới đáy 4.100, wick sâu, đóng cửa 4.104 |
| MSS | 4.118 | Nến M15 thân lớn phá đỉnh nhỏ, để lại FVG 4.106–4.114 |
| Entry (limit CE) | 4.110 | 50% của FVG |
| Stop | 4.094 | Dưới đáy vừa quét + đệm |
| Khoảng stop | 16 USD | ≈ 0,6 × ATR H1 — chấp nhận được vì cấu trúc rất gần |
| Size | 0,15 lot | 250 / (16 × 100) = 0,156 → làm tròn xuống 0,15 lot (rủi ro thực 240 USD = 0,48%) |
| Target | 4.160 | Đỉnh gần + BSL |
| R:R | 1:3,1 (3,1R) | (4.160 − 4.110) / 16 = 3,125 |

Vì sao vẫn có thể thua: giá khớp lệnh trong giờ killzone (không có tin đỏ theo lịch), nhưng dòng lệnh bán mạnh bất ngờ quay lại khiến **giá giảm chạm 4.094 → stop bị khớp, −240 USD (−0,48%)**. **Đây là lệnh A** theo cách chấm điểm execution (đạt 8/9: D1 range = 1/2, vùng demand tươi = 2/2, nến + sweep + killzone + không tin đỏ + R:R 3,1 = 5/5). Kết quả âm không làm nó thành lệnh sai.

### 11.4 Điều không được làm trong cả hai kịch bản

- Không vào khi giá đã ở 4.150 (bỏ lỡ nhịp đầu) — chờ setup tiếp theo.
- Không nhồi thêm khi giá đi ngược "vì vùng còn mạnh" — bảng 8.7 cho thấy hậu quả.
- Không giữ lệnh qua công bố dữ liệu lớn. Nếu đã vào và tin sắp ra: đóng 50% hoặc dời stop về entry trước tin.
- Không đổi target giữa lệnh vì "thấy nến đẹp".

## 12. Nhật ký & kiểm chứng

Price Action là discretionary, nên nhật ký không phải việc phụ — nó là **cách duy nhất** để biết cái gì thực sự hiệu quả với bạn.

### 12.1 Biến luật định tính thành luật test được

Ví dụ, "chờ nến xác nhận tại vùng giá mạnh" không test được. Viết lại:

- "Mua khi giá hồi về vùng có ≥ 2 lần phản ứng trên H4, trong xu hướng D1 tăng, và nến H1 đóng cửa trong 1/3 trên cùng của range, range ≥ 0,8 × ATR(14) H1."
- Cách này cho phép bạn đếm mẫu, đo tỉ lệ thắng và tối ưu từng biến một.

### 12.2 Quy trình kiểm chứng 100 lệnh

1. Chọn **một** setup, một cặp, một khung thời gian, một model vào lệnh.
2. Replay 100 lần xuất hiện của setup đó (bar replay hoặc backtest trong desk), bỏ qua cảm giác — chỉ chấm theo luật.
3. Ghi mỗi lệnh: kết quả R, MAE (mức lỗ chưa thực hiện tối đa trong suốt thời gian giữ lệnh), MFE (mức lãi chưa thực hiện tối đa từ entry tới exit), thời gian giữ, giờ trong ngày, điểm checklist.
4. Phân tích: tỉ lệ thắng, R trung bình, expectancy, phân bố theo giờ → sửa đúng **một** biến rồi lặp lại.

| Chỉ số | Công thức | Ý nghĩa |
|:---|:---|:---|
| Tỉ lệ thắng | Số lệnh lãi / tổng | Cần đọc kèm R:R, đừng đọc riêng |
| Expectancy | (WR × R_lãi_TB) − (LR × \|R_lỗ_TB\|) hoặc ΣR / N | Lãi/lỗ kỳ vọng trung bình mỗi lệnh (tính cả lệnh BE 0R nếu có) |
| Profit factor | Tổng lãi / \|Tổng lỗ\| | > 1,3 là dùng được, > 1,8 là tốt (đã trừ phí) |
| MAE trung bình | Mức âm chưa thực hiện tối đa (entry → exit, mọi lệnh) | Giúp biết stop có quá chặt/xa |
| MFE trung bình | Mức lãi chưa thực hiện tối đa (entry → exit, mọi lệnh) | Giúp biết target có quá tham |
| Max drawdown | (Đỉnh vốn − Đáy kế tiếp) / Đỉnh vốn (peak-to-trough) | Mức sụt giảm lớn nhất từ đỉnh vốn, đối chiếu giới hạn quỹ |

### 12.3 Chống tự huyễn (overfitting)

- Dưới 200 mẫu chỉ dùng để **loại** setup rõ ràng dở, chưa đủ để khẳng định nó tốt.
- Đừng thêm 5 điều kiện để khớp hoàn hảo quá khứ — bạn đang mô tả lại nhiễu.
- Kiểm chứng ngoài mẫu: giữ 30% dữ liệu cuối để test sau khi đã tối ưu (tuyệt đối không tinh chỉnh lại tham số sau khi đã xem tập OOS 30% này).
- Không tối ưu trong lúc đang giao dịch tiền thật. Sửa luật vào cuối tuần, sau khi xem dữ liệu.

### 12.4 Dùng công cụ trong repo

- **Portfolio Hub (`/portfolio?tab=backtest`, `?tab=shadow`) & dock Journal** để lưu lệnh, xem lại theo nhóm và kiểm toán 6 thiên kiến hành vi.
- **Macro Hub — Lịch kinh tế (`/macro?tab=calendar`)** để chặn trước các cửa sổ tin (đặc biệt với vàng).
- **Macro Hub — Sessions & Killzones (`/macro`)** và **Playbook Hub (`/playbook`)** để theo dõi killzone live, phễu 8 bước và bảng điểm 9 điểm.
- **Tool `calculate_position_size`** để chuẩn hoá sizing — không tính nhẩm với vàng.
- **Tool `evaluate_plan`** như người phản biện trước khi vào lệnh lớn: mô tả setup, để hệ thống soi lỗ hổng logic.
- **Tool `forex_smc`, `analyze_forex`** để đối chiếu vùng FVG/OB/liquidity tự động với vùng bạn tự vẽ — dùng như lớp kiểm tra, không phải nguồn quyết định.
- **MT5 bridge**: nhớ rằng dữ liệu tick/bar có thể theo **giờ server**, không phải UTC. Kiểm tra giờ server trước khi tin một mức giá, và symbol vàng của broker có thể là `XAUUSD.x`.

## 13. Lỗi thường gặp và cách sửa

| Lỗi | Biểu hiện | Cách sửa |
|:---|:---|:---|
| Giao dịch pattern không có bối cảnh | Vào lệnh vì thấy pin bar giữa chart | Luật: cấm vào nếu không ở vùng đã đánh dấu trước phiên |
| Bỏ qua cấu trúc khung lớn | Vào ngược D1 vì M5 đẹp | Bước 1 của checklist luôn là HTF |
| Vẽ quá nhiều vùng | Chart 15 đường, luôn có đường gần giá | Tối đa 5–7 vùng, xoá vùng đã vô hiệu |
| Dời stop ra xa | "Chờ nó hồi" | Luật cứng: không bao giờ dời stop xa |
| Vào lệnh khi đã chạy 70% range | Đuổi giá, entry xấu, stop xa | Bỏ và ghi "missed" |
| Đặt target theo kỳ vọng % thay vì theo vùng | R:R ngẫu nhiên | Target phải là vùng đối ứng gần nhất |
| Size tính theo cảm giác | Lot đổi mỗi lệnh | Luôn dùng công thức + bảng 8.5 |
| Nhồi lệnh khi giá đi ngược | DCA đều lot (mục 8.7) | Nếu dùng, phải có luật ghi trước và tổng rủi ro tối đa |
| Giao dịch ngoài killzone | Lệnh lúc 11h–13h hoặc 03h–07h VN vì rảnh | Chỉ giao dịch trong cửa sổ đã chọn |
| Giao dịch quanh tin lớn | Vào lệnh 5 phút trước CPI | Chặn cửa sổ theo lịch tin |
| Overtrading | 6–10 lệnh/ngày | Tối đa 1–3 lệnh; 2 lỗ dừng ngày |
| Trả thù thị trường | Sau lệnh thua tăng size gỡ | Luật 2 lỗ dừng ngày + nghỉ 24h khi có dấu hiệu tilt |
| Không nhật ký | Không biết setup nào hiệu quả | Ghi trong 2 phút sau mỗi lệnh |
| Đổi hệ thống quá nhanh | Sửa luật sau 3 lệnh thua | Chỉ đánh giá hệ thống trên 100–200 lệnh; 20–30 lệnh chỉ dùng review kỷ luật |
| Chốt non lệnh tốt, ôm lệnh xấu | Cắt lãi 0,3R, để lỗ chạy 2R | Chấm điểm execution tách P&L; partial theo luật |

## 14. Thuật ngữ & nguồn

### 14.1 Thuật ngữ rút gọn

| Thuật ngữ | Nghĩa ngắn |
|:---|:---|
| BOS / CHoCH / MSS | Phá cấu trúc tiếp diễn / đổi tính cách / đổi cấu trúc có xung lực |
| BSL / SSL | Thanh khoản phía lệnh mua (buy stops — chủ yếu SL phe bán, trên đỉnh) / phía lệnh bán (sell stops — chủ yếu SL phe mua, dưới đáy) |
| FVG / CE | Khoảng trống giá 3 nến / mốc 50% của nó |
| OB / MT | Order Block / Mean Threshold (50% thân nến OB) |
| PDH / PDL / PWH / PWL | Đỉnh, đáy ngày / tuần trước |
| Premium / Discount | Trên / dưới 50% dealing range |
| OTE | Vùng thoái lùi (retracement) 0,62–0,705–0,79 của nhịp đẩy (làm tròn từ Fib 0,618–0,786) |
| R / R:R | Đơn vị rủi ro ban đầu (1R) / tỉ lệ lợi nhuận/rủi ro (ví dụ 1:2 = 2R) |
| MAE / MFE | Mức âm tối đa / mức lãi tối đa đạt được trong một lệnh |
| Expectancy | Lãi/lỗ kỳ vọng trung bình trên mỗi lệnh (đơn vị R hoặc tiền tệ) |
| Sweep / Liquidity grab | Quét qua vùng thanh khoản rồi không tiếp diễn |

Bảng thuật ngữ ICT/SMC đầy đủ (thuần Price Action theo Gate 6): [Thuật ngữ & Khái niệm Forex/ICT](../1-user-guide/concepts.md).

### 14.2 Nguồn tham khảo

- Lo, Mamaysky & Wang, *Foundations of Technical Analysis* (NBER w7613; Journal of Finance 2000) — <https://www.nber.org/papers/w7613>
- Osler, *Support for Resistance* (Fed New York, 2000) — <https://www.newyorkfed.org/research/epr/00v06n2/0007osle.html>
- Osler, *Currency Orders and Exchange-Rate Dynamics* (Fed NY staff report 125, 2001; Journal of Finance 2003) — <https://www.newyorkfed.org/research/staff_reports/sr125.html>
- IG, *Price action strategy: a complete guide* — <https://www.ig.com/uk/learn/trading/price-action-strategy-a-complete-guide-for-traders>
- Audacity Capital, *10 Price Action Trading Strategies 2026* — <https://audacity.capital/trading-guides/price-action-trading-strategies/>
- Velotrade, *Price Action Trading: Strategy, Setups and Examples* — <https://velotrade.com/blog/price-action-trading>
- MRKT Edge, *Price Action Trading: A Practical Beginner Guide* — <https://www.mrktedge.ai/insights/price-action-trading>
- Broker Alarab, *Smart Money Concepts (SMC) Trading Strategy* — <https://brokeralarab.com/en/strategies/smart-money-concepts>
- ACY, *OB and FVG: Ultimate SMC Confirmation Guide* — <https://acy.com/en/market-news/education/confirmation-model-ob-fvg-liquidity-sweep-j-o-20251112-094218/>
- American Dream Trading, *How to Develop Patience in Trading and Wait for A+ Setups* — <https://www.americandreamtrading.com/blog/patience-trading/>
- Lightspeed, *Trading Psychology: A Complete Guide* — <https://lightspeed.com/active-trading-blog/a-complete-guide-to-trading-psychology>
- ThinkMarkets, *Gold Trading Strategy 2026* — <https://www.thinkmarkets.com/en/trading-academy/commodities/gold-trading-strategy-2026/>
- TradingView, dữ liệu XAUUSD (đỉnh lịch sử 5.602,225 USD ngày 28/01/2026) — <https://www.tradingview.com/symbols/XAUUSD/>

Tài liệu liên quan trong repo: [Quỹ CFD 10K & 25K 2026 (luật quỹ, drawdown, consistency)](./quy-cfd-10k-25k-2026.md) · [Bốn quỹ Perp 2026](./prop-firms-4way-2026.md) · [Thuật ngữ Forex/ICT](../1-user-guide/concepts.md) · [Hợp đồng Tools & API](../2-architecture/tools-api.md)

*Cập nhật: 17/10/2026. Số liệu thị trường và ví dụ chỉ mang tính minh hoạ quy trình, không phải khuyến nghị giao dịch.*

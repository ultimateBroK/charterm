# Bốn quỹ perp 2026: Vest, Propr, Hypernova, HyroTrader

**Bản lưu ngày 27–30/11/2026.** Phí, giới hạn và điều kiện rút tiền trong bài thuộc kỳ khảo sát này. Ngày 30/12/2026 đã kiểm tra đường dẫn đến [Vest](https://docs.vestmarkets.com/), [Propr](https://www.propr.xyz/rules) và [HyroTrader](https://www.hyrotrader.com/trading-rules/). Chưa truy cập được bộ quy tắc Hypernova. Cần đối chiếu điều khoản của đúng gói trước khi sử dụng số liệu.

Bốn công ty, bốn cách định nghĩa chữ "quỹ". Hai trong số đó là nền tảng perpetual futures đa tài sản chạy 24/7 và neo vào Hyperliquid; một là sàn perp tự vận hành rồi mở chương trình cấp vốn trên chính thanh khoản của mình; một là quỹ crypto thuần, đẩy lệnh qua API của Bybit và BloFin. Cùng một câu hỏi chung: với 25.000 USD danh nghĩa, bạn bỏ ra bao nhiêu để được thử, ai giữ bao nhiêu phần lãi, và bao lâu thì tiền về ví.

Toàn bộ số liệu dưới đây lấy từ tài liệu công bố của chính bốn quỹ trong khoảng 27–30/11/2026, đối chiếu chéo với ba trang tổng hợp độc lập. Chỗ nào nguồn mâu thuẫn nhau, tôi ghi rõ mâu thuẫn thay vì chọn một con số cho gọn.

::kpi

## 1. Toàn cảnh: bốn cách định nghĩa "quỹ"

Điều đầu tiên cần nói thẳng, vì cả bốn đều nói thẳng trong tài liệu của họ: **mọi tài khoản ở cả bốn quỹ đều là tài khoản mô phỏng, kể cả tài khoản đã cấp vốn.** Vest gọi chúng là "virtual account", Propr ghi rõ "All Propr accounts, including Funded Accounts, are 100% simulated", Hypernova và HyroTrader nói y hệt. Cái bạn mua không phải quyền sử dụng vốn thật, mà là một hợp đồng chia lãi trên kết quả giao dịch mô phỏng, trả bằng stablecoin.

Điều thứ hai: cả bốn đều dùng **cùng một bộ luật xương sống**, gồm mục tiêu lợi nhuận tính theo phần trăm vốn, một ngưỡng lỗ ngày, một ngưỡng lỗ tổng, và một tỷ lệ chia lãi 80% mặc định. Khác biệt nằm ở giá, ở hình học của hai ngưỡng lỗ, và ở đường tiền: ai trả, bằng kênh nào, kiểm chứng được đến đâu.

| Quỹ | Nền tảng giao dịch | Thị trường | Pháp lý / trụ sở | Điểm tựa minh bạch |
| --- | --- | --- | --- | --- |
| Vest Markets | Sàn perp riêng, cross margin | Cổ phiếu, chỉ số, hàng hoá, FX, crypto | Vest Labs Inc. (Panama, không được quản lý) | Không có Trustpilot độc lập |
| Propr | Hyperliquid, Lighter | 160+ perp: crypto, cổ phiếu, chỉ số, hàng hoá, FX | Hậu thuẫn SwissBorg | Bảng minh bạch công khai, tx hash từng payout |
| Hypernova | Hyperliquid | 140 perp: 79 crypto + 61 TradFi | On-chain protocol | Reserve công khai + Arbiscan cho từng payout |
| HyroTrader | Bybit / BloFin qua API, Tealstreet, Tiger.com | 700+ cặp USDT perp | Dubai / Prague | Tx hash trên Solana từ 04/2026 |

> [!NOTE]
> Cả bốn đều bán **một lần phí, không phí tháng**. Vest, Propr và Hypernova không hoàn phí. HyroTrader hoàn "deposit" của One-Step và Two-Step khi bạn nhận payout đầu tiên, nhưng không hoàn phí Hyro Core và Hyro Instant.

## 2. Vest Market: sàn perp tự mở chương trình cấp vốn

Vest không phải quỹ thuần crypto. Nó là một sàn giao dịch perpetual futures cho cổ phiếu, chỉ số, hàng hoá, FX và crypto, chạy 24/7 kể cả cuối tuần, rồi mở chương trình **Vest Capital** ở trên. Vì không có sổ lệnh cổ điển (thanh khoản do nhà cung cấp đứng ra làm đối ứng và một risk engine định giá từng lệnh), Vest không cần phiên đóng cửa, và cũng không có lệnh phải đóng trước khi hết ngày.

Công ty tự nhận 27.000+ trader, đa số đến từ thị trường truyền thống chứ không phải crypto. Tháng 10/2026, Portal Ventures dẫn vòng seed 13 triệu USD, sau vòng 5 triệu hồi tháng 3/2025; Coinbase Ventures, Amber Group, Selini Capital, Auros và Flowdesk cùng tham gia, Jane Street được nêu trong danh sách nhà đầu tư sớm.

### Bảng eval mặc định: mục tiêu 10%, chia 80%

| Hạng | Vốn | Drawdown tối đa | Lỗ ngày | Phí |
| --- | --- | --- | --- | --- |
| Silver | $5.000 | $300 (6%) | 3% | $40 |
| Gold | $10.000 | $600 (6%) | 3% | $80 |
| Platinum | $25.000 | $1.500 (6%) | 3% | $210 |
| Recommended | $50.000 | $3.000 (6%) | 3% | $415 |

Ngoài bốn hạng trên còn **Instant Accounts** (không cần eval, từ $500 cho $10 đến $50.000 cho $2.000, drawdown tĩnh khoảng 4%, chia tới 95%) và một **builder Bespoke** cho phép tự chọn mục tiêu 5/10/15/20%, drawdown 6/7/8%, chia 70/80/90/95%. Trang tổng hợp PropFirmTrading đếm được **13 cấu hình, giá từ $9,50 đến $1.900**, áp dụng cùng bảng giá cho mọi tổ hợp. Ở mức phổ thông (mục tiêu 10%, drawdown 6%, chia 80%), bảng giá là:

| Vốn | $1.000 | $2.500 | $5.000 | $10.000 | $25.000 | $50.000 |
| --- | --- | --- | --- | --- | --- | --- |
| Phí | $22 | $55 | $90 | $180 | $430 | $850 |

Luật chơi gọn: drawdown tĩnh (không bao giờ trượt lên), không luật nhất quán, không số ngày tối thiểu, không trần payout, rút USDC theo yêu cầu với mức tối thiểu $1, tiền về trong 24 giờ, tối đa 10 tài khoản funded mỗi người, hoàn phí trong 28 ngày nếu chưa dùng tài khoản.

### Phần chữ nhỏ đáng đọc trước khi trả tiền

- **Giao dịch API bị cấm.** Với một người chạy bot hoặc EA, đây là điểm loại trực tiếp.
- **Chính tài liệu của Vest mâu thuẫn với marketing của Vest.** Trang chủ nói funding "tới $25.000" nhưng có hạng $50.000. Meta description ghi đòn bẩy "tới 50x", thân trang ghi 100x, một tracker ghi 5:1 cho FX và ETF. Trang chủ mời "pass our challenge", trong khi bản disclosure nói hiện chỉ bán tài khoản instant không cần eval.
- **Disclosure gọi tài khoản là "virtual" và nói Vest có quyền "thu thập ý tưởng giao dịch không ràng buộc"**, có thể không thực hiện hoặc bỏ qua lệnh. Nghĩa là bên kia không cam kết hedge lệnh của bạn ra thị trường thật.
- **Ba sự cố giá trong năm 2026** và gần như không có review độc lập nào ngoài các bài affiliate.

> [!WARNING]
> Vest là quỹ duy nhất trong bốn quỹ không công bố bất kỳ bảng payout công khai nào có thể tra cứu độc lập. Con số "$61.723 rút trong 3 ngày" mà một bài review nêu là dữ liệu tự khai của người viết có hoa hồng.

## 3. Propr: quỹ perp minh bạch trên chuỗi

Propr làm đúng một việc: cấp vốn để trade perpetual futures, và công khai mọi thứ có thể công khai. Nền tảng là Hyperliquid (và Lighter), 160+ thị trường gồm crypto, cổ phiếu, chỉ số, hàng hoá và FX, chạy 24/7. Hậu thuẫn là SwissBorg. Người sáng lập Louis Regis xuất thân risk quant ở Credit Suisse, từng phụ trách crypto tại Rothschild & Co.

Con số họ dám đặt lên trang chủ, kèm link kiểm chứng: tổng payout **$3,67 triệu**, **$1,18 triệu trong 30 ngày gần nhất**, thời gian payout trung vị **10 phút 1 giây**, quỹ dự trữ công khai **$780.000**, doanh thu nền tảng $5,82 triệu.

### Bốn loại challenge, sáu cỡ tài khoản

Bảng dưới là giá và hình học rủi ro của từng loại ở cỡ $25.000 (cỡ phổ biến nhất), kèm dải giá đầy đủ từ $5.000 đến $200.000.

| Loại | Mục tiêu | Lỗ ngày | Drawdown | Phí $5K → $200K | Phí $25K |
| --- | --- | --- | --- | --- | --- |
| Classic 1-Step | 10% | 3% | 6% tĩnh | $60 → $1.998 | $275 |
| Turbo 1-Step | 9% | 3% | 3% tĩnh | $25 → $899 | $125 |
| Pro 1-Step | 12% | 3% | 5% tĩnh | $45 → $1.399 | $185 |
| Classic 2-Step | 5% rồi 10% | 5% | 8% trailing | $50 → $1.499 | $250 |

Chi tiết đáng chú ý:

- **Chia lãi 80% phẳng** cho mọi cỡ tài khoản và mọi loại challenge. Không bậc thang, không điều kiện, không giảm trừ.
- **Trần vốn đồng thời $300.000**, gồm nhiều tài khoản cộng lại.
- **Lỗ ngày tính trên số dư đầu ngày**, chốt lúc 00:00 UTC. Nó co lại khi bạn lỗ và phình ra khi bạn chốt lãi, khác với kiểu tính trên vốn ban đầu.
- **Drawdown của 2-Step là trailing, nhưng dừng ở vốn ban đầu.** Chạm đỉnh cao mới thì ngưỡng cháy trượt lên, không bao giờ trượt xuống; và mỗi lần payout, toàn bộ lãi trên vốn gốc bị quét đi, ngưỡng reset về mức khởi tạo.
- **Tối đa 6 vị thế mở cùng lúc.** Đây là ràng buộc thật với người chạy lưới lệnh hoặc DCA nhiều tầng.
- **API-first**: REST, SDK Python và JS, hơn 2.000 người dùng API, hơn 300 agent đang chạy. Copy trade giữa các tài khoản của chính bạn được phép.
- **Luật có phiên bản và changelog công khai.** Tài khoản đang hoạt động chịu luật tại thời điểm kích hoạt, không bị áp hồi tố.

> [!NOTE]
> Propr công bố cơ chế A-book / B-book: mỗi lệnh của bạn là một tín hiệu, Propr quyết định có copy ra Hyperliquid thật hay không. Lệnh được copy ghi nhãn A-book, settle on-chain và ai cũng tra được; lệnh còn lại là B-book, ghi nội bộ nhưng kết quả với bạn y hệt. Dashboard hiển thị từng lệnh thuộc loại nào. Đây là mức minh bạch mà ba quỹ kia không có.

## 4. Hypernova: một bước, bốn mức rủi ro, settle bằng smart contract

Hypernova cũng neo vào Hyperliquid nhưng bán theo cách khác: **chỉ có một bước**, và bạn chọn mức rủi ro thay vì chọn số bước. Tổng vốn ban đầu tối đa $300.000, mỗi tài khoản từ $5.000 đến $200.000. Nhà đầu tư: Lemniscap, Hypurr Collective, Very Early, Pivot Global, CMS.

| Tham số | Tight risk | Low risk | Medium risk | High risk |
| --- | --- | --- | --- | --- |
| Mục tiêu | 9% | 10% | 10% | 10% |
| Drawdown tối đa | 3% tĩnh | 6% tĩnh | 7% tĩnh | 8% tĩnh |
| Lỗ ngày | 3% | 3% | 4% | 5% |
| Tỷ lệ pass công bố | 19,4% | 21,3% | 30,2% | — |
| Phí $25K | $120 | $280 | $365 | TBD |
| Dải phí (min → $200K) | $25 → $800 | $60 → $1.850 | $80 → $1.350 | TBD |

Phí ở mức Tight rẻ đến mức đáng ngờ cho tới khi bạn nhìn cột tỷ lệ pass: **19,4%**. Cùng mục tiêu 9% nhưng chỉ có 3% biên độ lỗ, đây là cấu hình khó nhất trong toàn bộ bốn quỹ, và mức phí $120 cho $25.000 phản ánh đúng xác suất đó chứ không phải một món hời.

Ba thứ Hypernova làm tốt hơn mặt bằng:

- **Payout tự động bằng smart contract**, không có bước xét duyệt thủ công, trung bình dưới 0,02 giây, không mức tối thiểu, không giới hạn số lần yêu cầu. Công thức công khai: `(số dư hiện tại − vốn gốc) × 0,80`, quỹ dự trữ và mọi payout đều link tới Arbiscan.
- **Không giới hạn bot, không giới hạn chiến lược, không số ngày tối thiểu, không thời hạn**, điều khoản viết thẳng trong rulebook.
- **Fast Track**: nối lịch sử giao dịch từ sàn khác để được chấm điểm miễn phí, người đủ chuẩn có thể bỏ qua assessment.

> [!WARNING]
> Rulebook và trang chủ Hypernova không khớp nhau ở chỗ quan trọng nhất. Rulebook nói cả hai ngưỡng lỗ **tính trên equity, gồm cả lãi/lỗ thả nổi**, và chạm là cháy ngay. Bảng tham số trên trang chủ lại ghi drawdown "measured on closed equity, end-of-day". Với người giữ lệnh qua đêm, hai cách đọc này cho ra hai mức rủi ro hoàn toàn khác nhau. Hỏi support trước khi nạp tiền, và đừng giả định bản có lợi hơn là bản đúng.

## 5. HyroTrader: quỹ crypto thuần, chạy trên API sàn

HyroTrader không xây sàn riêng và không neo vào Hyperliquid. Nó nối vào tài khoản demo Bybit hoặc BloFin của chính bạn qua API, hoặc qua terminal Tealstreet và Tiger.com, hoặc dùng nền tảng Hyro nội bộ có tính phí và slippage thực tế. 700+ cặp USDT perpetual, đòn bẩy tới 150x trên BTC và ETH trên Bybit và BloFin. Thành lập 2022–2023, đội ngũ ở Dubai và Prague.

Tháng 11/2026 HyroTrader làm lại toàn bộ sản phẩm thành bốn chương trình, bỏ Zero-Step khỏi danh mục bán:

| Chương trình | Số phase | Mục tiêu | Lỗ ngày | Lỗ tối đa | Ngày tối thiểu | Chia lãi | Cỡ tài khoản | Giá từ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hyro Core | 1 | 10% | 3% | 5% | 4 | 80% cố định | $2.500–$100.000 | $9 |
| One-Step | 1 | 10% | 4% | 8% | 3 | 80% → 90% | $5.000–$200.000 | $69 |
| Two-Step | 2 | 10% rồi 5% | 5% | 10% | 4 mỗi phase | 80% → 90% | $5.000–$200.000 | $59 |
| Hyro Instant | 0 | Không | 3% | 5% | 3 trước payout đầu | 80% → 90% | $5.000–$100.000 | $169 |

Đây là bảng có hình học rộng nhất trong bốn quỹ: One-Step cho biên độ lỗ tối đa 8% cho mục tiêu 10%, rộng rãi nhất; Core thì chặt tương đương mặt bằng chung; Two-Step đổi mục tiêu 15% tổng lấy 10% biên độ.

Các ràng buộc riêng phải biết:

- **Luật 40% mỗi ngày** (chỉ giai đoạn eval, không áp lên tài khoản funded). Không ngày nào được tính quá 40% mục tiêu. Với mục tiêu 10%, trần một ngày là 4%; lãi vượt vẫn nằm trong tài khoản nhưng không tính vào mục tiêu. Luật này **không làm cháy tài khoản**, chỉ kéo dài thời gian pass, chặn kiểu đánh một lệnh all-in.
- **Không dùng Martingale, không hedge chéo nhiều tài khoản, không spot, không option, không COIN-M.** Không giữ quá 5% vốn ban đầu (đã tính đòn bẩy) trong coin vốn hoá dưới $100 triệu. Không kết hợp spot và margin trong cùng tài khoản.
- **Hyro Instant có thêm luật lỗ theo lệnh**: một lệnh lỗ hơn 2% vốn ban đầu (đã gồm phí, tính từ mở tới đóng) bị cảnh báo; lệnh thứ hai kết thúc tài khoản. Đây là luật duy nhất trong bốn quỹ phạt ở cấp từng lệnh.
- **Trần giải ngân**: tối đa $200.000 vốn funded mỗi người, $400.000 vốn challenge, và mỗi yêu cầu payout chỉ được rút tối đa 5% vốn ban đầu. Payout tối thiểu $25 phần của trader, xử lý trong 24 giờ, trả USDT/USDC.
- **Tài khoản phải đóng ít nhất một lệnh mỗi 30 ngày**, nếu không sẽ bị đóng vì không hoạt động.
- **Có bản dùng thử miễn phí 7 ngày**, không cần thẻ: mục tiêu 5%, lỗ ngày 5%, lỗ tối đa 10%, không trả thưởng.

> [!NOTE]
> Có một mâu thuẫn nguồn chưa giải quyết: trang chủ ghi đã trả "hơn 7 triệu USD" cho trader, bài review 19/11/2026 dẫn lời HyroTrader ghi hơn 9 triệu USD. Đây là con số tự khai, không kiểm chứng được, khác với Propr và Hypernova nơi payout có tx hash công khai.

## 6. Hình học rủi ro: mục tiêu so với ngưỡng cháy

Đây là chỗ ít người nhìn, và nó quyết định độ khó nhiều hơn giá. Trục giữa là vốn ban đầu: bên trái là toàn bộ biên độ lỗ bạn được phép dùng, bên phải là quãng đường phải đi để pass. Cùng thang đo cho cả hai phía.

::ladder

Tỷ lệ mục tiêu trên drawdown là chỉ số độ khó thô nhưng trung thực, càng cao càng ít đường vòng:

| Cấu hình | Mục tiêu | Drawdown | Tỷ lệ | Đọc thế nào |
| --- | --- | --- | --- | --- |
| HyroTrader One-Step | 10% | 8% | 1,25 | Rộng nhất, dễ sống qua chuỗi thua |
| Hypernova Medium | 10% | 7% | 1,43 | Trung dung |
| HyroTrader Two-Step | 15% (tổng) | 10% | 1,50 | Đổi thời gian lấy biên độ |
| Vest, Propr Classic, Hypernova Low | 10% | 6% | 1,67 | Mặt bằng chung của cả ngành |
| HyroTrader Core | 10% | 5% | 2,00 | Chặt hơn giá của nó |
| Propr Pro 1-Step | 12% | 5% | 2,40 | Mục tiêu cao, biên độ mỏng |
| Propr Turbo, Hypernova Tight | 9% | 3% | 3,00 | Không có chỗ cho sai số |

Ba quỹ (Vest, Propr Classic, Hypernova Low) dùng chung đúng một hình học: 10% mục tiêu, 6% drawdown tĩnh, 3% lỗ ngày. Cái khác nhau chỉ là giá và đường tiền. Nếu bạn thấy ba bảng luật giống nhau đến kỳ lạ, đó không phải trùng hợp: đó là mức mà ngành đã hội tụ về, và cũng là mức mà phần lớn người mua chấp nhận.

## 7. Chi phí thực: bao nhiêu một điểm phần trăm mục tiêu

Giá niêm yết không nói được gì cho tới khi chia nó cho quãng đường phải đi. Bảng dưới tính trên tài khoản $25.000, mức phổ biến nhất, và chỉ dùng những cặp giá/cỡ đã xác nhận được từ trang giá hoặc checkout của chính quỹ.

| Cấu hình | Phí | % vốn | Mục tiêu | Phí mỗi 1% mục tiêu | Lãi ròng nếu pass đúng mục tiêu |
| --- | --- | --- | --- | --- | --- |
| Hypernova (Tight risk) | $120 | 0,48% | 9% | $13,3 | $1.680 |
| HyroTrader (Two-Step 25K) | $249 | 1,00% | 15% | $16,6 | $2.751 (hoàn deposit) |
| Propr (Classic 1-Step) | $275 | 1,10% | 10% | $27,5 | $1.725 |
| Hypernova (Low risk) | $280 | 1,12% | 10% | $28,0 | $1.720 |
| Vest (10% / 6% / 80%) | $430 | 1,72% | 10% | $43,0 | $1.570 |

Cột cuối là phép tính đơn giản nhưng hiếm khi được nêu: chạm đúng mục tiêu, lãi gộp $2.500, chia 80% còn $2.000, trừ phí còn lại bao nhiêu. Với Vest, phí ăn mất **17%** lãi gộp. Với Propr và Hypernova Low, khoảng **11%**. Với Hypernova Tight, tỷ lệ đó chỉ còn **5,3%** ($120 phí, $1.680 về tay), nhưng chỉ 19,4% người pass, nên kỳ vọng thực tế của một lần thử là âm cho tới khi bạn thật sự có edge.

::bars:price

Vest đắt nhất ở mọi cỡ tài khoản trong nhóm so sánh được, và đó là lựa chọn có chủ đích: họ bán một sàn perp đa tài sản 24/7 chứ không bán một cái eval rẻ. Nếu bạn chỉ cần một eval crypto rẻ để thử chiến lược, không có lý do gì trả gấp rưỡi.

## 8. Đường tiền: ai trả, bằng gì, kiểm chứng được đến đâu

| Quỹ | Kênh | Mức tối thiểu | Tốc độ | Kiểm chứng độc lập |
| --- | --- | --- | --- | --- |
| Hypernova | Smart contract, USDC, 24/7 | Không có, chỉ cần đang lãi | Trung bình dưới 0,02 giây | Reserve công khai + Arbiscan từng payout |
| Propr | Onchain, USDC | $20 | Trung vị 10 phút 1 giây | Dashboard công khai, tx hash từng lệnh chi |
| HyroTrader | USDT / USDC | $25 phần trader, tối đa 5% vốn ban đầu mỗi lần | Trong 24 giờ | Tx hash Solana từ 04/2026, có thể ẩn |
| Vest Markets | USDC về ví | $1 | Trong 24 giờ | Không có bằng chứng công khai |

Khác biệt lớn nhất không nằm ở tốc độ mà ở **khả năng kiểm chứng**. Hypernova và Propr cho bạn tự xem quỹ dự trữ và từng giao dịch chi trả; HyroTrader công bố tx hash sau khi đã trả; Vest không công bố gì. Với một người định gắn kế hoạch thu nhập vào một trong bốn cái tên này, đó là tiêu chí nặng hơn mọi con số chia lãi.

Một điểm cần tỉnh: **90% và 95% là con số tiếp thị, không phải hợp đồng.** Ở HyroTrader, mọi mức trên 80% đều do quỹ quyết theo từng trường hợp. Ở Vest, mức 90–95% là một cấu hình giá riêng bạn mua bằng phí cao hơn. Chỉ Propr nói rõ "80% phẳng, không điều kiện", và đó là mức thấp hơn. Không có bữa trưa miễn phí ở đây.

## 9. Chọn quỹ theo hồ sơ

Ba hồ sơ thật, không phải ba kiểu người trừu tượng:

**Bạn chạy bot hoặc EA.** Propr là lựa chọn duy nhất trong bốn quỹ cho phép API đầy đủ với SDK và hơn 300 agent đang chạy; Hypernova có API nhưng còn ở trạng thái "coming soon"; HyroTrader không có API cho trader, chỉ dùng API để nối tài khoản demo; Vest cấm thẳng. Nếu chiến lược cần đặt lệnh bằng code, câu trả lời xong ở đây.

**Bạn cần tiền về nhanh và nhiều lần.** Hypernova: không mức tối thiểu, không giới hạn số lần yêu cầu, settle tự động. Propr: từ $20, trung vị 10 phút. HyroTrader chặn mỗi lần ở 5% vốn ban đầu; với tài khoản $25.000, trần mỗi lần rút là $1.250 phần lãi, nên muốn rút nhiều phải chia nhiều đợt.

**Bạn muốn trade cổ phiếu, vàng, chỉ số ngoài giờ.** Vest, Propr và Hypernova đều cho; Vest là nơi duy nhất trong ba làm điều đó trên sàn của chính họ với cross margin, đổi lại là mức minh bạch thấp nhất. HyroTrader chỉ có crypto, nên loại nếu bạn cần XAU/USD hay SP500.

Sáu việc nên làm trước khi bấm mua, theo thứ tự:

1. Mở đúng trang luật của quỹ, không đọc bảng tổng hợp, vì cả bốn đều đổi luật trong 2026.
2. Đọc phần payout: mức tối thiểu, trần mỗi lần, thời gian xử lý, đơn vị tiền.
3. Kiểm tra ràng buộc vị thế: Propr cho tối đa 6 lệnh mở, HyroTrader giới hạn notional trên tài khoản funded, Vest cấm API.
4. Với Hypernova: xác nhận drawdown tính trên equity hay trên số dư đã chốt, vì hai bản tài liệu của họ đang nói khác nhau.
5. Với Vest: hỏi rõ đòn bẩy thực trên thị trường bạn định trade; ba tài liệu của họ ghi ba con số khác nhau.
6. Chạy bản dùng thử nếu có. HyroTrader có bản 7 ngày miễn phí; ba quỹ kia không có.

> [!TIP]
> Một phép thử nhanh: lấy mục tiêu chia cho biên độ lỗ. Dưới 1,6 là cấu hình rộng, 1,6–2,0 là mặt bằng ngành, trên 2,5 là cấu hình chỉ nên mua khi bạn đã có chuỗi kết quả dương đo được trên dữ liệu thật của chính mình. Đừng mua Turbo 3% vì nó rẻ; hãy mua nó vì bạn đã chứng minh được rằng mình không bao giờ để một lệnh đi quá 1% vốn.

## 10. Phương pháp và nguồn

Số liệu chốt ngày **30/11/2026**, lấy trực tiếp từ tài liệu công bố của bốn quỹ, đối chiếu với PropFirmTrading, BestProps, TheGodFunded, Tradzu và TheCoinRepublic.

**Quỹ tự công bố (nguồn chính):** Propr ([trang chủ](https://www.propr.xyz/), [rulebook có changelog](https://www.propr.xyz/rules)). Hypernova ([trang chủ](https://hypernova.xyz/), [rulebook v1.1](https://hypernova.xyz/rulebook)). HyroTrader ([trading rules](https://www.hyrotrader.com/trading-rules/), [how to start](https://www.hyrotrader.com/how-to-start/)). Vest Markets (trang chủ và bản disclosure của Vest Labs).

**Đối chiếu độc lập:** [BestProps: HyroTrader rules](https://bestprops.com/rules/hyrotrader-rules/) (đọc 27/11/2026, dùng Schedule 1 của Demo Funded Trader Agreement), [TheCoinRepublic: HyroTrader review](https://www.thecoinrepublic.com/2026/11/19/hyrotrader-review-rules-costs-payouts-and-who-it-suits/), [Tradzu: Vest Markets review](https://tradzu.com/blogs/vest-markets-review-2026), [PropFirmTrading: Vest Markets](https://propfirmtrading.net/prop-firms/vest-markets), [TheGodFunded: Vest challenges](https://thegodfunded.com/en/firms/vestmarkets/challenges/).

**Cái gì là số của nguồn, cái gì là số của tôi:** mọi mục tiêu, ngưỡng lỗ, phí, tỷ lệ chia và thời gian payout là số nguyên văn từ nguồn. Các cột "phí mỗi 1% mục tiêu", "% vốn", "lãi ròng nếu pass" và tỷ lệ mục tiêu/drawdown là phép tính của tôi từ những số đó, kèm công thức ghi ngay trong bảng để bạn kiểm lại. Tỷ lệ pass 19,4% / 21,3% / 30,2% là số Hypernova tự công bố trên các assessment đã kết thúc, không phải ước lượng của tôi.

**Giới hạn:** không có quỹ nào trong bốn công bố đầy đủ dữ liệu để tính kỳ vọng thật, vì phí đã trả của người thua không được công khai theo từng cấu hình. Tỷ lệ pass không phải xác suất kiếm tiền; nó chỉ là xác suất vượt mục tiêu một lần. Một người pass 3 lần và cháy 3 lần vẫn có thể lỗ ròng.

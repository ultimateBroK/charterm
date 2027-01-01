---
themeColor: "indigo"
topicLabel: "Orderflow, VP, TPO & Delta"
readTime: "16 phút đọc"
sections:
  - id: "ly-thuyet-dau-gia-va-kien-truc-ba-lop"
    label: "Lý thuyết Đấu giá (AMT) và 3 lớp dữ liệu: TPO, Volume Profile, Delta"
    icon: "CompassIcon"
    cat: "Phần 1, Cách thị trường đấu giá"
  - id: "giai-phau-volume-profile-va-tinh-chat-dong-chay"
    label: "Đọc Volume Profile: VPOC, VAH/VAL, HVN/LVN và Naked POC"
    icon: "BarChart3Icon"
    cat: "Phần 2, Bản đồ khối lượng"
  - id: "tpo-market-profile-mo-cua-va-hinh-dang"
    label: "TPO Market Profile: 4 kiểu mở cửa, dáng chữ p/b/D và quy tắc 80%"
    icon: "LayersIcon"
    cat: "Phần 3, Trục thời gian TPO"
  - id: "delta-cvd-va-vi-mo-footprint"
    label: "Delta, CVD và Footprint: phân biệt hấp thụ, kiệt sức và phá vỡ thật"
    icon: "ActivityIcon"
    cat: "Phần 4, Đọc Delta và Footprint"
  - id: "bon-setup-hop-nhat-va-bo-mo-phong-quyet-dinh"
    label: "4 setup kết hợp VP, TPO, Delta và bảng thử nhanh bối cảnh"
    icon: "TargetIcon"
    cat: "Phần 5, 4 setup giao dịch"
  - id: "sai-lam-du-lieu-va-checklist-truoc-phien"
    label: "Giới hạn dữ liệu theo sàn, 5 lỗi thường gặp và checklist trước phiên"
    icon: "ShieldAlertIcon"
    cat: "Phần 6, Dữ liệu & Checklist"
---

```epigraph kicker="Chuyên Khảo Vi Cấu Trúc & Đấu Giá Thị Trường" icon="CompassIcon"
Nến chỉ cho bạn thấy giá đã đi tới đâu. TPO cho biết thị trường có chịu ở lại vùng đó không. Volume Profile đánh dấu nơi tiền lớn đổi chủ. Delta cho thấy ai đang chủ động khớp lệnh ngay lúc va chạm.
```

```pillars
[
  {
    "pillarNumber": 1,
    "title": "",
    "badgeColor": "blue",
    "body": ""
  },
  {
    "pillarNumber": 2,
    "title": "",
    "badgeColor": "blue",
    "body": ""
  },
  {
    "pillarNumber": 3,
    "title": "",
    "badgeColor": "blue",
    "body": ""
  },
  {
    "pillarNumber": 4,
    "title": "",
    "badgeColor": "blue",
    "body": ""
  }
]
```

```divider
```

<!-- section: id="ly-thuyet-dau-gia-va-kien-truc-ba-lop" icon="CompassIcon" subtitle="Biểu đồ nến thiếu chiều thanh khoản; 3 công cụ này bổ sung thời gian, khối lượng và lực chủ động" -->
## Lý thuyết Đấu giá (AMT) và 3 lớp dữ liệu: TPO, Volume Profile, Delta

### 1.1 Thị trường vận hành thế nào theo Auction Market Theory?

Theo **Lý thuyết Đấu giá Thị trường (Auction Market Theory, AMT)** do Peter Steidlmayer khởi xướng tại sàn CBOT năm 1985 và James Dalton hệ thống hóa trong *Mind Over Markets*, thị trường chỉ làm một việc: tạo thuận lợi cho giao dịch (*Facilitate Trade*). Giá luân phiên giữa hai trạng thái:

- Trong trạng thái cân bằng (Balance / Rotation), người mua và người bán đồng thuận vùng giá hiện tại là hợp lý (*Fair Value*). Giá xoay hai chiều trong biên độ xác định với thanh khoản dày ở giữa.
- Trong trạng thái mất cân bằng (Imbalance / Price Discovery), tin mới hoặc dòng vốn lớn từ tổ chức (*Other Timeframe Participants, OTF*) phá vỡ sự đồng thuận cũ. Giá buộc phải chạy nhanh một chiều để tìm vùng giá mới đủ hấp dẫn bên đối ứng.

### 1.2 Vai trò của 3 lớp: bối cảnh, bản đồ và điểm bóp cò

Nhiều trader mới học Orderflow nhồi nhét đủ loại chỉ báo lên màn hình, hoặc cố bắt đỉnh đáy chỉ vì thấy một cụm Delta lệch pha. Khi giao dịch, bạn nên đi theo thứ tự từ rộng đến hẹp: TPO xác định trạng thái ngày và khung thời gian. Tiếp theo, Volume Profile đánh dấu vùng giá trị và nút thanh khoản. Cuối cùng, Delta và Footprint xác nhận lực khớp lệnh ngay tại điểm giá chạm mốc.

| Công cụ | Câu hỏi chính | Lợi thế đọc thị trường | Điểm mù nếu đứng một mình | Độ tin cậy theo sàn |
| --- | --- | --- | --- | --- |
| TPO / Market Profile | Thị trường dành bao nhiêu thời gian ở mức giá này? | Đọc ý đồ tổ chức qua Initial Balance (IB), 4 kiểu mở cửa, Single Prints, Poor High/Low và Quy tắc 80%. | Dễ nhiễu khi giá đi ngang biên độ hẹp nhiều giờ nhưng thanh khoản mỏng, thiếu tiền lớn khớp. | Tin cậy trên mọi thị trường (Futures, Crypto, Forex/CFD) vì chỉ cần Giá và Thời gian. |
| Volume Profile (VP) | Bao nhiêu khối lượng tiền/hợp đồng đổi chủ tại mức giá này? | Xác định VPOC, VAH/VAL, HVN (tường thanh khoản), LVN (khe trượt giá) và nPOC chưa chạm. | Chỉ ghi lại tổng khối lượng đã khớp, chưa cho biết phe nào đang chủ động đánh vào hiện tại. | Chuẩn nhất trên Futures (CME/Eurex) và Crypto Perps; hạn chế trên Forex/CFD dùng Tick Volume. |
| Delta & CVD / Footprint | Ai đang chủ động khớp lệnh thị trường (Market Buy hay Market Sell)? | Nhận diện Absorption (lệnh Limit ẩn chặn Market Orders), CVD Divergence và Unfinished Auction tại biên. | Dùng một mình rất dễ chết khi cố fade Trend Day (Delta phân kỳ sớm nhưng giá vẫn đi thêm nhiều ATR). | Cần dữ liệu Bid/Ask thực (CME, sàn Perp/Crypto tập trung); không tin được trên CFD thiếu sổ lệnh. |

```callout variant="info" title="Vì sao nên ghép cả 3 lớp?"
TPO cho thấy thị trường dừng ở một mức giá suốt 3 tiếng, nhưng không nói rõ trong 3 tiếng đó khớp 500 hay 500.000 hợp đồng. Volume Profile chỉ ra cụm volume lớn, nhưng không phân biệt được hai bên đang trao tay cân bằng (*Fair Value*) hay một bên lớn đang kê Limit nuốt sạch lệnh mua đuổi (*Absorption*). Delta giải quyết nốt câu hỏi cuối này.
```

```divider
```

<!-- section: id="giai-phau-volume-profile-va-tinh-chat-dong-chay" icon="BarChart3Icon" subtitle="Cách phân phối khối lượng theo trục giá chỉ ra vùng giá bị hút dính và vùng giá trượt nhanh" -->
## Đọc Volume Profile: VPOC, VAH/VAL, HVN/LVN và Naked POC

### 2.1 4 mốc cấu trúc trên mọi Volume Profile

Thanh Volume ở đáy biểu đồ đo khối lượng theo *thời gian*. **Volume Profile** xoay ngang biểu đồ đó để chiếu khối lượng lên *trục giá*. Bạn cần đọc nhanh bốn mốc sau:

1. VPOC (Volume Point of Control) là mức giá có tổng khối lượng khớp lớn nhất trong phiên hoặc vùng bạn chọn. Giá thường bị kéo về đây vì cả người mua lẫn người bán giao dịch thoải mái nhất ở mốc này.
2. Value Area (VAH và VAL) bao phủ khoảng **68%–70% tổng khối lượng** (tương đương 1 độ lệch chuẩn), tính mở rộng dần lên xuống từ VPOC. Cạnh trên là VAH (Value Area High), cạnh dưới là VAL (Value Area Low).
3. HVN (High Volume Node) là phần phình to trên cột ngang. Vùng này có thanh khoản dày và nhiều vị thế cũ đang giữ, nên khi giá quay lại thường chạy chậm và đi ngang.
4. LVN (Low Volume Node) là phần thắt eo giữa hai HVN. Trước đó thị trường ít giao dịch ở mức giá này nên đi qua rất nhanh; khi quay lại, giá thường bật mạnh theo xu hướng hoặc trượt thẳng sang HVN kế tiếp.

```widget id="VolumeProfileNodeMechanicsChart"
```

### 2.2 Ba tầng Profile và Naked POC (nPOC)

Nếu chỉ bật Session Volume Profile của riêng hôm nay, bạn sẽ mất bối cảnh lớn hơn. Trader thường chồng 3 lớp Profile theo thứ tự ưu tiên:

- Composite Volume Profile (Tuần / Tháng / cả nhịp sóng) giúp đánh dấu các HVN và LVN lớn để tránh đánh ngược sóng chính.
- Session / Daily Volume Profile (hôm qua và hôm nay) cung cấp `pVAH`, `pVAL`, `pPOC` cho các kịch bản mở cửa trong ngày.
- Naked POC (nPOC / Virgin POC) là những VPOC của các ngày trước **chưa từng bị giá chạm lại** sau khi đóng phiên. Lệnh chưa tái cân bằng vẫn còn tồn quanh đó, nên nPOC hay hút giá quay về kiểm định trong 1–5 phiên kế tiếp.

```quote context="Nguyên tắc chọn vị trí trên Volume Profile"
Đừng đặt lệnh ngay giữa VPOC hay HVN đang hình thành: vùng đó nhiễu nhất và R:R tệ nhất. Điểm vào đẹp thường nằm ở rìa Value Area (VAH/VAL) hoặc khe LVN.
```

```divider
```

<!-- section: id="tpo-market-profile-mo-cua-va-hinh-dang" icon="LayersIcon" subtitle="Đọc từng khung 30 phút để phân biệt nhịp Short Covering với dòng tiền mở vị thế mới" -->
## TPO Market Profile: 4 kiểu mở cửa, dáng chữ p/b/D và quy tắc 80%

### 3.1 Initial Balance (IB) và 4 kiểu mở cửa theo James Dalton

Trên biểu đồ **TPO (Time Price Opportunity)**, mỗi khung **30 phút** mang một chữ cái (`A, B, C, D...`). Hai chữ đầu (`A` và `B`, tức 60 phút đầu phiên chính) tạo thành **Initial Balance (IB)**. Khi giá nằm gọn trong IB cả ngày, phe *Day Timeframe* đang cầm nhịp. Khi giá phá mạnh biên IB gấp 1,5x–2x, các tổ chức *Other Timeframe (OTF)* đã vào cuộc.

| Kiểu mở cửa (Open Type) | Độ quyết đoán OTF | Hành vi giá 30–60 phút đầu | Hành động khuyến nghị |
| --- | --- | --- | --- |
| Open-Drive (OD) | Rất cao | Mở cửa chạy thẳng một chiều, không quay lại giá mở cửa; tạo Single Prints và mở rộng mạnh khỏi IB. | Đừng cản tàu. Chờ giá hồi nông về LVN gần nhất hoặc Single Prints đầu tiên kèm Delta thuận chiều. |
| Open-Test-Drive (OTD) | Cao | Nhún nhanh kiểm định một mốc quan trọng (VAH/VAL hôm qua, Overnight High/Low) rồi bị từ chối dứt khoát và đảo chiều mạnh. | Vào theo hướng Drive sau khi thấy Buying/Selling Tail trên TPO và Delta đảo chiều quét phe thử nghiệm. |
| Open-Rejection-Reverse (ORR) | Trung bình – Cao | Đẩy lên/xuống một nhịp đủ bẫy phe breakout, sau đó bị hấp thụ và quay ngược xuyên qua vùng mở cửa. | Canh đảo chiều về VPOC hoặc biên VA đối diện khi giá phá ngược qua giá mở cửa kèm CVD Divergence. |
| Open-Auction (OA) | Thấp (Cân bằng) | Xoay vòng hai chiều quanh giá mở cửa trong biên độ hẹp; chưa có Other Timeframe (OTF) tham gia. | Đánh D-Shape Mean Reversion (fade VAH/VAL về POC) hoặc đứng ngoài chờ giá phá IB kèm Volume. |

### 3.2 4 hình dạng TPO và các dấu vết đấu giá bất thường

Khi các chữ cái TPO xếp chồng dần trong phiên, hình thù của Profile cho thấy rõ động cơ sau đường giá mà nến Nhật dễ che mất:

| Hình dạng TPO | Tâm lý và dòng tiền | Chiến lược giao dịch tương ứng |
| --- | --- | --- |
| D-Shape (Phân phối chuẩn) | Hai phe mua bán đồng thuận giá hợp lý; phân phối hình quả chuông đối xứng quanh POC. | Fade biên trên VAH (Short) và biên dưới VAL (Long) về VPOC khi Delta cho thấy kiệt sức hoặc hấp thụ. |
| p-Shape (Phình trên, đuôi dưới) | Short Covering (phe bán khống đóng lệnh gấp) hoặc lực mua đẩy giá lên vùng cân bằng mới ở trên. | Không bán đuổi. Nếu xuất hiện sau nhịp giảm dài, xem như dấu hiệu chững giảm; canh mua lại quanh POC phần phình trên. |
| b-Shape (Phình dưới, đuôi trên) | Long Liquidation (phe mua bị quét cắt lỗ hàng loạt) hoặc phân phối từ trên xuống vùng giá thấp hơn. | Không bắt đáy sớm. Chờ cụm hấp thụ (Absorption) ở đáy phần phình hoặc giá reclaim lên lại trên VAL. |
| Double Distribution (Chữ B) | Dịch chuyển hẳn vùng giá trị (Value Area Migration): hai cụm cân bằng nối bằng dải mỏng Single Prints. | Đánh theo hướng phân phối thứ 2. Dải Single Prints ở giữa thường đỡ hoặc chặn nhịp retest. |

- Đuôi từ chối (Excess, hay Buying/Selling Tail) gồm các chữ cái đơn lẻ cao ít nhất 2–3 tick ở đỉnh hoặc đáy, cho thấy thị trường từ chối rõ vùng giá đó và đấu giá đã xong.
- Poor High / Poor Low ngược lại với Excess: đỉnh hoặc đáy phẳng lì với `≥ 2 chữ cái TPO` nằm ngang nhau, thiếu đuôi rút chân. Một tường lệnh thụ động tạm thời đang chặn dòng tiền ngắn hạn, nên giá rất dễ quay lại xuyên qua mức Poor này để dọn thanh khoản.
- Single Prints là dải giá giữa phiên chỉ có đúng 1 cột chữ cái duy nhất (không có chữ sau chồng lên), tương ứng với một khe LVN rõ trên Volume Profile.

### 3.3 Quy tắc 80% Value Area (Dalton's 80% Rule)

```callout variant="success" title="Điều kiện kích hoạt Quy tắc 80% trên TPO"
Khi phiên mới mở cửa nằm trọn **bên ngoài Value Area hôm trước** (trên `pVAH` hoặc dưới `pVAL`), rồi quay đầu **đóng cửa 2 chữ cái TPO 30 phút liên tiếp bên trong Value Area**, thống kê trên thị trường tương lai ghi nhận xác suất xấp xỉ **80%** giá sẽ đi xuyên qua VPOC để chạm **biên Value Area đối diện**.
```

```divider
```

<!-- section: id="delta-cvd-va-vi-mo-footprint" icon="ActivityIcon" subtitle="Volume lớn ở kháng cự có thể báo đảo chiều hoặc tiếp diễn; đối chiếu với Delta giúp bạn đứng đúng bên" -->
## Delta, CVD và Footprint: phân biệt hấp thụ, kiệt sức và phá vỡ thật

### 4.1 Công thức Delta và Cumulative Volume Delta (CVD)

Mỗi khớp lệnh đều có hai phía: lệnh chờ **Limit (thụ động)** nằm sẵn trên sổ lệnh và lệnh thị trường **Market (chủ động)** khớp thẳng vào giá tốt nhất. Lệnh Market mua khớp bên bán (*Hit Ask*) cộng vào `Ask Volume`; lệnh Market bán khớp bên mua (*Hit Bid*) cộng vào `Bid Volume`.

```math title="Định nghĩa Delta từng nến & Cumulative Volume Delta (CVD)" description="Delta đo chênh lệch tính chủ động trong từng đơn vị thời gian hoặc mức giá; CVD cộng dồn Delta qua chuỗi t nến để theo dõi độ bền của áp lực mua/bán chủ động."
\Delta_t = V_{\text{Ask}, t} - V_{\text{Bid}, t}, \qquad \text{CVD}_T = \sum_{t=1}^{T} \Delta_t
```

### 4.2 Hấp thụ (Absorption) khác gì phá vỡ chủ động (Initiative)?

Nhiều tài liệu quên nhắc rằng **mọi lệnh Market Buy đều khớp với một lệnh Limit Sell**. Thấy Delta dương rất lớn tại đỉnh `VAH` chưa chắc phe mua đang thắng. Bạn luôn phải so sánh nỗ lực (Delta/Volume) với kết quả (biên độ đóng cửa của giá).

```widget id="DeltaAbsorptionVsBreakoutChart"
```

### 4.3 Bảng đọc 4 trạng thái Footprint tại vùng VP/TPO

| Tín hiệu vi mô | Dấu hiệu trên Footprint / CVD | Ý nghĩa dòng lệnh | Hành động thực chiến |
| --- | --- | --- | --- |
| Absorption (Hấp thụ) | Khối lượng lớn dồn vào 1–3 mức giá tại biên (VAH/VAL/LVN), Delta cùng chiều đẩy tới nhưng nến đóng rút râu hoặc thân cụt. | Tổ chức kê lệnh Limit/Iceberg nuốt lệnh thị trường của đám đông. | Chuẩn bị đánh đảo chiều khi nến kế tiếp xác nhận gãy ngược khỏi cụm hấp thụ. |
| Exhaustion (Kiệt sức) | Giá tiến sát cực biên mới nhưng Volume & Delta thu hẹp đột ngột, xuất hiện Zero Print (0 hợp đồng) ở mép ngoài. | Phe chủ động không còn chấp nhận trả giá cao hơn hay thấp hơn. | Đánh hồi quy về VPOC/HVN gần nhất; SL đặt gọn ngay ngoài râu cực trị. |
| Initiative Imbalance | Mất cân bằng chéo (Ask ≥ 3x Bid liên tiếp nhiều tick) kèm CVD bứt phá dứt khoát và nến đóng ngoài VAH/VAL. | Other Timeframe Buyers/Sellers chấp nhận mua đắt/bán rẻ để mở rộng vùng giá mới. | Đừng đánh ngược. Chờ nhịp hồi về LVN hoặc mép Value Area vừa phá để đi theo xu hướng. |
| Unfinished Auction | Tại giá cao nhất/thấp nhất của nến hoặc phiên vẫn còn khối lượng khớp dày ở cả 2 bên Bid và Ask (thay vì thon về 0). | Phiên hết giờ cắt ngang cuộc đấu giá trước khi hai bên hết nhu cầu giao dịch. | Đánh dấu làm mục tiêu nam châm (tương tự Poor High/Low) cho phiên kế tiếp. |

```divider
```

<!-- section: id="bon-setup-hop-nhat-va-bo-mo-phong-quyet-dinh" icon="TargetIcon" subtitle="Luồng 4 bước từ đọc phiên đến vào lệnh, kèm công cụ thử nhanh từng cặp tín hiệu" -->
## 4 setup kết hợp VP, TPO, Delta và bảng thử nhanh bối cảnh

### 5.1 Luồng quyết định 4 bước từ mở phiên tới khi đặt lệnh

```mermaid title="Quy trình ra quyết định 4 bước: TPO → Volume Profile → Delta → Quản trị rủi ro" description="Luôn xác định ngày Cân bằng hay Xu hướng trên TPO trước khi quyết định dùng Delta để Fade biên hay Đánh tiếp diễn tại LVN"
flowchart LR
    A["1. TPO Context<br/>Đọc Open Type &amp; IB"] --> B{"Thị trường đang<br/>Balance hay Imbalance?"}
    B -- "D-Shape / Open-Auction" --> C["2A. Đánh dấu VP<br/>pVAH, pVAL, VPOC, nPOC"]
    B -- "Open-Drive / Double Dist" --> D["2B. Đánh dấu VP<br/>LVN &amp; Single Prints"]
    C --> E{"3A. Delta tại VAH/VAL<br/>Absorption hay CVD Div?"}
    D --> F{"3B. Delta tại LVN<br/>Initiative bật thuận pha?"}
    E -- "Có" --> G["4. Fade về VPOC / VA đối diện<br/>SL ngoài đuôi Excess"]
    E -- "Breakout thật" --> D
    F -- "Có" --> H["4. Vào thuận xu hướng<br/>SL sau HVN cũ, TP nPOC"]
    F -- "Chui sâu vào HVN" --> I["Đứng ngoài / Cắt bỏ"]
```

### 5.2 Chi tiết 4 setup khi đủ cả 3 lớp xác nhận

1. Setup 1 (Value Area Edge Fade) dùng trong ngày `Open-Auction` hoặc `D-Shape`. Khi giá chạm `pVAH`, `pVAL` hoặc `nPOC` kèm *Absorption* hay *CVD Divergence* trên Footprint, bạn vào lệnh lúc nến M5/M15 đóng ngược vào trong Value Area. Đặt TP1 tại VPOC và TP2 ở biên VA đối diện.
2. Setup 2 (LVN / Single Prints Pullback) đi theo xu hướng OTF. Sau `Open-Drive` hoặc cú phá IB tạo `Double Distribution`, đừng đuổi theo đỉnh sóng. Đặt cảnh báo ở **LVN** hoặc dải **Single Prints** gần nhất, chỉ vào khi nhịp hồi giảm volume rồi Delta bật mạnh thuận hướng chính.
3. Setup 3 (Poor High / Poor Low Sweep & Repair) khai thác đấu giá chưa xong. Khi phiên trước để lại `Poor High` hoặc `Poor Low` (≥ 2 TPO bằng phẳng) kèm *Unfinished Auction*, đừng đặt lệnh ngược ngay tại đường phẳng. Đợi giá quét qua 2–5 tick: nếu Delta mở rộng tiếp thì đánh thuận pha phá vỡ; nếu bị hấp thụ rút chân đóng lại trong biên thì đánh đảo chiều về VPOC.
4. Setup 4 (Quy tắc 80% Value Area Rotation) kích hoạt khi giá mở cửa ngoài VA hôm trước nhưng quay lại đóng đủ **2 chữ cái TPO 30 phút** liên tiếp trong VA. Chờ nhịp kiểm định lại mép VAH/VAL mà Delta không đẩy thoát ra ngoài nổi, rồi vào lệnh về biên đối diện nếu VA đủ rộng để đạt `R:R ≥ 1:2`.

### 5.3 Bảng thử nhanh tổ hợp TPO, Volume Profile và Delta

```widget id="VolumeProfileDecisionLab"
```

```divider
```

<!-- section: id="sai-lam-du-lieu-va-checklist-truoc-phien" icon="ShieldAlertIcon" subtitle="Kiểm tra nguồn dữ liệu trước khi tin vào bất kỳ con số Delta hay Volume Profile nào" -->
## Giới hạn dữ liệu theo sàn, 5 lỗi thường gặp và checklist trước phiên

### 6.1 Chất lượng dữ liệu: Futures, Crypto và Spot Forex/CFD

Dữ liệu đầu vào méo thì công cụ Orderflow nào cũng dễ dẫn bạn sai hướng. Trước khi bật Volume Profile và Delta lên chart, hãy kiểm tra xem sàn bạn đang giao dịch trả về loại volume gì:

| Thị trường / Hạ tầng | Volume Profile | TPO Market Profile | Delta & Footprint | Khuyến nghị áp dụng |
| --- | --- | --- | --- | --- |
| Futures Tập Trung (CME: ES, NQ, GC, CL) | Chuẩn nhất (100% số hợp đồng thực) | Đầy đủ, chuẩn | Đầy đủ (MBO / Tick Bid-Ask cấp sàn) | Dùng cả 3 lớp (TPO + VP + Footprint/CVD). Lưu ý data real-time CME cần phí vendor. |
| Crypto Perpetuals (Binance, Bybit, Hyperliquid) | Tốt (theo thanh khoản từng sàn lớn) | Tốt (24/7, nên chia phiên Á – Âu – Mỹ UTC) | Khá tốt (Aggressor Trade stream thực tế) | Dùng được VP + CVD của sàn đầu bảng; cảnh giác wash-trade trên cặp thanh khoản thấp. |
| Spot Forex & CFD (XAUUSD, EURUSD, NAS100) | Hạn chế (chỉ là Tick Volume của riêng broker) | Rất tốt (chỉ phụ thuộc Giá + Thời gian) | Không tin cậy (Tick Delta dễ sai lệch lớn) | Dựa vào TPO (IB, Value Area, Single Prints, Poor High/Low) làm trục chính; mượn VP/CVD từ Futures (GC=F, NQ=F) nếu cần xác nhận. |

```callout variant="warning" title="Lưu ý cho trader Forex và Vàng CFD (MT5 / TradingView)" icon="DatabaseIcon"
Spot Forex/CFD là thị trường phi tập trung (OTC), nên đa số broker chỉ trả về **Tick Volume** (đếm số lần giá nhích thay vì số lot khớp thật). Bởi vậy **TPO Market Profile** (tính từ Giá và Thời gian) vẫn dùng tốt trên CFD. Nếu cần đọc Volume Profile và Delta cho Vàng hoặc chỉ số Mỹ, bạn nên đối chiếu hợp đồng tương lai tương ứng trên CME (`GC=F`, `ES=F`, `NQ=F`).
```

### 6.2 5 lỗi thường gặp khi dùng VP, TPO và Delta

1. Đừng chặn đầu Trend Day chỉ vì thấy CVD Divergence. Trong ngày `Open-Drive`, tổ chức có thể rải Limit thụ động gom dần khi giá chùng nhẹ, làm CVD đi xuống trong khi giá vẫn leo suốt phiên. Đọc Open Type trên TPO trước khi nghĩ tới chuyện đánh ngược theo CVD.
2. Tránh vào lệnh ngay tại VPOC đang hình thành. VPOC là vùng giá đi ngang và quét hai đầu nhiều nhất, SL hẹp rất dễ bị dính.
3. Đừng nhầm p-Shape (Short Covering) với xu hướng tăng bền. Dáng chữ `p` hay xuất hiện cuối nhịp giảm khi phe bán khống đồng loạt đóng lệnh; nếu sau đó thiếu lực mua mới (*Initiative Buyers*) xây Value Area cao hơn, giá rất dễ tụt lại.
4. Đừng chia bước giá Footprint quá nhỏ trên tài sản chạy mạnh. Xem từng `0,01` trên Vàng hay `1 USD` trên BTC làm biểu đồ vụn ra, khó thấy cụm Absorption. Gộp bước giá (*Tick Aggregation*) sao cho mỗi nến M5 chứa khoảng 10–25 hàng giá.
5. Đừng đặt Stop-Loss sát VAH/VAL hoặc Poor High/Low. Các biên này rất hay bị quét trước khi giá chọn hướng. Đặt SL ngoài đuôi Excess, ngoài vùng LVN, hoặc cộng đệm ít nhất `0,25 × ATR`.

### 6.3 Checklist 5 bước trước mỗi phiên giao dịch

```callout variant="success" title="Quy trình 5 phút chuẩn bị trước khi mở phiên" icon="CheckCircle2Icon"
- Kẻ sẵn `pVAH`, `pVAL`, `pPOC`, các `nPOC` chưa lấp và `Poor High/Low` gần nhất từ phiên trước.
- Quan sát giá mở cửa trong 30–60 phút đầu: nằm trong VA, ngoài VA hay tạo gap, và thuộc kiểu nào trong 4 Open Types.
- Chọn 1 kịch bản duy nhất cho phiên: cân bằng (Fade biên về VPOC) hoặc xu hướng (đợi hồi về LVN/Single Prints). Đừng trộn hai cách đánh cùng lúc.
- Đợi giá chạm đúng rìa đã vẽ rồi mới soi Absorption, Initiative hay Exhaustion trên Delta. Tránh vào lệnh lửng lơ giữa hai vùng.
- Tính khối lượng cố định `0,25%–0,50%` tài khoản dựa trên khoảng cách SL đặt sau vùng vô hiệu cấu trúc.
```

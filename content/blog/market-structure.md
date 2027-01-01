---
themeColor: "amber"
topicLabel: "Cấu trúc SMC"
readTime: "15 phút đọc"
sections:
  - id: "tong-quan"
    label: "Tổng quan"
    icon: "ZapIcon"
    cat: "Khởi đầu"
  - id: "mo-dau"
    label: "Thị trường & thuật toán IPDA"
    icon: "CpuIcon"
    cat: "Khởi đầu"
  - id: "bieu-do-smc"
    label: "Biểu đồ nến tương tác SMC"
    icon: "BarChart3Icon"
    cat: "Mô phỏng"
  - id: "chuong-1-da-khung"
    label: "Cấu trúc đa khung (HTF - LTF)"
    icon: "GitBranchIcon"
    cat: "Chương 1: Cấu trúc Đa khung"
  - id: "chuong-1-bos-choch"
    label: "Phân biệt BOS & CHoCH"
    icon: "TrendingUpIcon"
    cat: "Chương 1: Cấu trúc Đa khung"
  - id: "chuong-2-thanh-khoan"
    label: "Thanh khoản BSL & SSL"
    icon: "TargetIcon"
    cat: "Chương 2: Thanh khoản & Bẫy giá"
  - id: "chuong-2-inducement"
    label: "Inducement (IDM) & thanh khoản nội bộ"
    icon: "AlertTriangleIcon"
    cat: "Chương 2: Thanh khoản & Bẫy giá"
  - id: "chuong-3-order-block"
    label: "Order Block (OB) chất lượng cao"
    icon: "ShieldCheckIcon"
    cat: "Chương 3: Vùng giá POI & Imbalance"
  - id: "chuong-3-fvg"
    label: "Fair Value Gap (FVG) & mức CE 50%"
    icon: "BoxesIcon"
    cat: "Chương 3: Vùng giá POI & Imbalance"
  - id: "chuong-3-breaker"
    label: "Breaker Block & Mitigation Block"
    icon: "ActivityIcon"
    cat: "Chương 3: Vùng giá POI & Imbalance"
  - id: "chuong-4-ipda-amd"
    label: "Chu trình thao túng AMD"
    icon: "ShieldAlertIcon"
    cat: "Chương 4: Thuật toán IPDA & AMD"
  - id: "chuong-4-sweep-reclaim"
    label: "Kịch bản Sweep & Reclaim"
    icon: "CheckCircle2Icon"
    cat: "Chương 4: Thuật toán IPDA & AMD"
  - id: "chuong-5-quy-trinh"
    label: "Định giá Premium / Discount & R:R"
    icon: "CompassIcon"
    cat: "Chương 5: Thực chiến & Kiểm duyệt"
  - id: "chuong-5-tac-nghen"
    label: "Lỗi thường gặp & Killzones"
    icon: "ClockIcon"
    cat: "Chương 5: Thực chiến & Kiểm duyệt"
  - id: "chuong-5-checklist"
    label: "Checklist trước khi vào lệnh"
    icon: "CheckIcon"
    cat: "Chương 5: Thực chiến & Kiểm duyệt"
---

```epigraph id="tong-quan" kicker="Smart Money Concepts (SMC) | IPDA Delivery & Liquidity Matrix" icon="ZapIcon" author="Quant & SMC Research (Institutional Market Analyst)"
Giá không di chuyển ngẫu nhiên. Nó được thuật toán IPDA dẫn dắt chính xác từ vùng thanh khoản này sang vùng thanh khoản khác.
```

<!-- section: id="mo-dau" badge="Khởi đầu" icon="CpuIcon" subtitle="Giá được điều phối bởi Thuật toán Phân phối Giá Liên ngân hàng nhằm thu gom thanh khoản và tái cân bằng vùng giá mất hiệu quả." -->
## Bản Chất Thật của Thị Trường Tài Chính & Thuật Toán IPDA

Thị trường Forex, Crypto, Cổ phiếu hay Chỉ số không vận động thuần theo cung cầu ngẫu nhiên của trader cá nhân (Retail Traders). Giá đi theo **IPDA (Interbank Price Delivery Algorithm)**, thuật toán phân phối giá liên ngân hàng mà các tổ chức lớn (Smart Money) dùng cho hai việc chính:

```widget id="IpdaDualEngineCards"
```

```mermaid title="Kiến Trúc Thuật Toán Phân Phối Giá IPDA (Interbank Price Delivery Algorithm)" description="Thuật toán IPDA liên tục luân chuyển giá qua 2 chu trình: Gom thanh khoản và Tái cân bằng các vùng thiếu hụt thanh khoản."
flowchart TD
    IPDA["Thuật Toán IPDA (Smart Money)"] --> LP["1. Tìm Kiếm & Gom Thanh Khoản"]
    IPDA --> REB["2. Tái Cân Bằng Thị Trường (Rebalance)"]
    LP --> BSL["BSL: Buy Side Liquidity (Old Highs / EQH / PDH)"]
    LP --> SSL["SSL: Sell Side Liquidity (Old Lows / EQL / PDL)"]
    REB --> FVG["Fair Value Gap (Khoảng trống FVG)"]
    REB --> CE["Consequent Encroachment (Mức 50% CE)"]
    BSL --> SWP["Quét Thanh Khoản (Liquidity Sweep)"]
    SSL --> SWP
    SWP --> CHOCH["Xác Nhận Đảo Chiều (LTF CHoCH)"]
    CHOCH --> ENTRY["Entry Tối Ưu Tại Unmitigated OB / FVG"]
    ENTRY --> TP["Phân Phối Về Vùng Thanh Khoản Đối Diện"]
```

<!-- section: id="bieu-do-smc" badge="Trực quan hóa tương tác" icon="BarChart3Icon" subtitle="Khám phá trực tiếp toàn bộ chu trình Order Flow trên biểu đồ nến thời gian thực với các vùng BSL Sweep, CHoCH, FVG và Target SSL." -->
## Biểu Đồ Nến Thực Chiến SMC (Live Trading Chart)

```widget id="InteractiveSmcCandlestickChart"
```

<!-- section: id="chuong-1-da-khung" badge="Chương 1: Cấu trúc Đa khung" icon="GitBranchIcon" subtitle="Thị trường hoạt động theo cấu trúc phân hình (Fractal) lồng ghép qua 3 cấp độ khung thời gian." -->
## Cấu Trúc Đa Khung Thời Gian (Multi-Timeframe Structure)

```widget id="MtfStructureNavigator"
```

<!-- section: id="chuong-1-bos-choch" badge="Chương 1: Cấu trúc Đa khung" icon="TrendingUpIcon" subtitle="Phân biệt ranh giới giữa phá vỡ cấu trúc thật bằng thân nến và bẫy quét râu nến thanh khoản." -->
## Phân Biệt BOS, CHoCH & Wick Sweep (Trực Quan Hóa Nến)

```widget id="BosChochSweepTabs"
```

<!-- section: id="chuong-2-thanh-khoan" badge="Chương 2: Thanh khoản & Bẫy giá" icon="TargetIcon" subtitle="Smart Money cần các cụm dừng lỗ để khớp lệnh lớn và đẩy giá sang vùng thanh khoản tiếp theo." -->
## Phân Loại Các Vùng Thanh Khoản Chính (BSL & SSL)

```widget id="LiquidityBslSslCards"
```

<!-- section: id="chuong-2-inducement" badge="Chương 2: Thanh khoản & Bẫy giá" icon="AlertTriangleIcon" subtitle="Nhịp giá giả được thuật toán dựng lên để kéo trader cá nhân vào lệnh sớm trước khi giá chạm vùng POI thật." -->
## Inducement (IDM - Bẫy Dụ Dỗ Thanh Khoản)

```widget id="IdmSimulatorCard"
```

<!-- section: id="chuong-3-order-block" badge="Chương 3: Vùng giá POI & Imbalance" icon="ShieldCheckIcon" subtitle="Nhận diện chính xác dấu chân tổ chức qua 4 điều kiện lọc Order Block có xác suất phản ứng cao." -->
## Order Block (OB): Vùng Khối Lệnh Tổ Chức Chất Lượng Cao

**Order Block** là cây nến tăng cuối cùng trước một đợt giảm mạnh, hoặc cây nến giảm cuối cùng trước một đợt tăng mạnh, nơi tổ chức lớn đã khớp khối lượng hợp đồng lớn.

```widget id="ObFourCriteriaGrid"
```

<!-- section: id="chuong-3-fvg" badge="Chương 3: Vùng giá POI & Imbalance" icon="BoxesIcon" subtitle="Khoảng trống mất cân bằng giá giữa râu nến 1 và nến 3 cùng quy luật tái cân bằng tại ngưỡng 50% CE." -->
## FVG (Fair Value Gap) & Công Cụ Trực Quan Hóa Mức CE (50%)

**FVG** xuất hiện khi thị trường dịch chuyển quá nhanh tạo ra khoảng trống giữa Râu Nến 1 và Râu Nến 3. Kéo thanh trượt để xem quy luật lấp 50% Consequent Encroachment (CE):

```math title="Công Thức Điểm Cân Bằng Khoảng Trống FVG (Consequent Encroachment - CE 50%)" description="Thuật toán IPDA luôn có xu hướng đưa giá quay về kiểm định và lấp đầy ít nhất 50% khoảng trống FVG (Mức CE) trước khi bung mạnh tiếp diễn xu hướng."
\text{CE (50\% Level)} = \frac{\text{FVG High} + \text{FVG Low}}{2}
```

```widget id="FvgRebalanceSimulator"
```

<!-- section: id="chuong-3-breaker" badge="Chương 3: Vùng giá POI & Imbalance" icon="ActivityIcon" subtitle="Sự đảo vai trò của vùng khối lệnh khi bị xuyên thủng và tiêu chí phân biệt dựa trên yếu tố quét thanh khoản." -->
## Breaker Block (BB) & Mitigation Block (MB)

```widget id="BreakerMitigationCards"
```

<!-- section: id="chuong-4-ipda-amd" badge="Chương 4: Thuật toán IPDA & AMD" icon="ShieldAlertIcon" subtitle="Cơ chế quét dừng lỗ (Stop Hunt) diễn ra qua ba pha: Tích lũy (A), Thao túng (M), rồi Phân phối (D)." -->
## Chu trình thao túng IPDA: mô hình AMD

```widget id="AmdPhaseSwitcher"
```

```mermaid title="Sơ Đồ Chu Trình Thao Túng IPDA: Mô Hình AMD" description="Mô hình kinh điển lặp đi lặp lại hàng ngày trong các phiên giao dịch: Á (Tích lũy) → Âu (Thao túng) → Mỹ (Phân phối)."
flowchart LR
    A["A: Accumulation<br/>(Tích lũy biên hẹp EQH/EQL)"] -->|"Judas Swing (Bẫy giá giả)"| M["M: Manipulation<br/>(Quét sạch Stop Loss 2 đầu)"]
    M -->|"BOS & Expansion"| D["D: Distribution<br/>(Bùng nổ phân phối về POI vĩ mô)"]
```

<!-- section: id="chuong-4-sweep-reclaim" badge="Chương 4: Thuật toán IPDA & AMD" icon="CheckCircle2Icon" subtitle="Quy trình kiên nhẫn chờ xác nhận rút chân và đảo chiều khung nhỏ để tránh trở thành thanh khoản cho tổ chức." -->
## Mô Hình Kịch Bản Quét Thanh Khoản 5 Bước (Sweep & Reclaim)

Để tránh bị dính bẫy dừng lỗ, trader cần kiên nhẫn chờ kịch bản xác nhận Sweep & Reclaim hoàn tất:

```mermaid title="Kịch Bản Tuần Tự 5 Bước Sweep & Reclaim Theo Dấu Chân Smart Money" description="Quy trình chuẩn từng bước giúp nhận diện và tham gia lệnh ngay tại thời điểm Smart Money gom hàng xong."
sequenceDiagram
    autonumber
    actor Retail as Retail Traders
    participant Market as Thị Trường (Giá)
    participant IPDA as Smart Money / IPDA
    Retail->>Market: Đặt lệnh Breakout & Dừng lỗ tại đỉnh cũ (BSL)
    IPDA->>Market: Đẩy Judas Swing đâm thủng đỉnh cũ (Wick Sweep)
    Market-->>Retail: Kích hoạt toàn bộ Stop Loss & Bẫy mua đuổi
    IPDA->>Market: Rút chân nến dứt khoát đóng cửa bên trong (Reclaim)
    IPDA->>Market: Tạo tín hiệu CHoCH + FVG ở khung nhỏ M1/M5
    Market-->>IPDA: Giá hồi về test 50% CE FVG / OB → Bung mạnh về Target
```

```widget id="SweepReclaimSteps"
```

<!-- section: id="chuong-5-quy-trinh" badge="Chương 5: Thực chiến & Kiểm duyệt" icon="CompassIcon" subtitle="Chuẩn hóa vùng mua sỉ Discount, bán lẻ Premium và tỷ lệ Risk:Reward tối thiểu 1:3 trước khi đặt lệnh." -->
## Công Cụ Tính Định Giá Cân Bằng (Equilibrium & Premium / Discount)

```math title="Công Thức Định Giá Cân Bằng (Equilibrium) & Phân Vùng Premium / Discount" description="Nguyên tắc định giá của Smart Money: mua ở vùng Discount (dưới 50%) và bán ở vùng Premium (trên 50%)."
\text{Equilibrium (50\% Level)} = \frac{\text{Swing High} + \text{Swing Low}}{2}
```

```math title="Tỷ Lệ Lợi Nhuận / Rủi Ro Tối Thiểu (Risk : Reward Ratio - R:R)" description="Luôn đảm bảo tỷ lệ R:R đạt tối thiểu 1:3. Với tỷ lệ này, bạn chỉ cần tỷ lệ thắng 30% vẫn duy trì tăng trưởng vốn bền vững."
\text{Risk : Reward (R:R)} = \frac{| \text{Take Profit} - \text{Entry Price} |}{| \text{Entry Price} - \text{Stop Loss Price} |} \ge 3.0
```

```widget id="EquilibriumCalculator"
```

<!-- section: id="chuong-5-tac-nghen" badge="Chương 5: Thực chiến & Kiểm duyệt" icon="ClockIcon" subtitle="Ba sai lầm vị trí dừng lỗ, chọn OB yếu và giao dịch sai khung giờ phân phối giá của thuật toán." -->
## Các Tắc Nghẽn Cần Tránh & Khung Giờ Killzones

```widget id="MarketStructureTrapsList"
```

<!-- section: id="chuong-5-checklist" badge="Chương 5: Thực chiến & Kiểm duyệt" icon="CheckIcon" subtitle="Bộ lọc 6 tiêu chí bắt buộc từ quét thanh khoản đến tỷ lệ R:R trước khi kích hoạt lệnh." -->
## Bảng Tổng Kết Quy Trình Kiểm Duyệt Lệnh (Checklist Before Entry)

```widget id="SmcPreFlightChecklist"
```

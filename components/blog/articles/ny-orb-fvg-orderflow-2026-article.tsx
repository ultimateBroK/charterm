"use client";

import { useMemo, useState } from "react";
import {
  ActivityIcon,
  CalendarClockIcon,
  DatabaseIcon,
  LayersIcon,
  ShieldCheckIcon,
  SlidersIcon,
  TargetIcon,
} from "lucide-react";
import {
  ArticleCallout,
  ArticleCard,
  ArticleDivider,
  ArticleEpigraph,
  ArticleList,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleQuote,
  ArticleSection,
  ArticleSubheading,
  BlogArticleShell,
  type BlogSectionItem,
} from "../blog-article-shell";
import { MermaidDiagram } from "../diagrams/mermaid-diagram";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "nghich-ly-orderflow-tren-cfd-va-futures",
    label: "Nghịch lý Orderflow giữa dữ liệu CME Futures, Propr Hyperliquid và CFD",
    icon: DatabaseIcon,
    cat: "Phần 1 · Hạ tầng dữ liệu",
  },
  {
    id: "co-che-ny-orb-va-fvg-imbalance",
    label: "Cơ chế Orderflow đằng sau NY ORB(30m) + Fair Value Gap Retest",
    icon: LayersIcon,
    cat: "Phần 2 · Cơ chế chiến thuật",
  },
  {
    id: "quy-tac-co-hoc-5-buoc-chuan-hoa",
    label: "Bộ quy tắc cơ học 5 bước và tham số SL/TP cho 4 tài sản",
    icon: TargetIcon,
    cat: "Phần 3 · Quy tắc vào lệnh",
  },
  {
    id: "kiem-chung-cme-vs-propr-vs-gate-10k",
    label: "Kiểm chứng thực nghiệm trên CME, Propr và tài khoản $10.000 Gate TradFi",
    icon: ActivityIcon,
    cat: "Phần 4 · Dữ liệu thực nghiệm",
  },
  {
    id: "bo-mo-phong-von-10k-va-bai-hoc-loai-tru",
    label: "Quản trị rủi ro $10.000, bộ tính Lot tương tác và các biến thể nên tránh",
    icon: SlidersIcon,
    cat: "Phần 5 · Quản trị vốn $10K",
  },
  {
    id: "ket-luan-va-sop-phien-my-gio-vn",
    label: "Kết luận cốt lõi và lịch thực chiến phiên Mỹ theo giờ Việt Nam",
    icon: CalendarClockIcon,
    cat: "Phần 6 · Kết luận & SOP",
  },
];

const KPI_OVERVIEW = [
  {
    value: "PF 1,67 → 2,18",
    label: "Cả 4 hợp đồng CME (GC=F, NQ=F, ES=F, YM=F) trên khung 5m đều đạt Profit Factor cao khi lọc thêm Volume CME > 1,1x SMA20",
  },
  {
    value: "+$2.933,75 (+29,34%)",
    label: "Danh mục 4 mã trên dữ liệu 65 ngày Gate TradFi (m5, 153 lệnh, WR 45,8%, PF 1,63) với vốn gốc $10.000 ở mức risk 0,5%/lệnh",
  },
  {
    value: "MaxDD 5,49% ($594)",
    label: "Mức sụt giảm tối đa của danh mục 4 mã ở 0,5% risk — ngược lại, nâng lên 1,0% risk khiến MaxDD chạm 10,75% do trùng pha 10:00 NY",
  },
  {
    value: "601–609 giây trễ",
    label: "Độ trễ đo thực tế của dữ liệu CME miễn phí (Yahoo Finance) ngay trong phiên Mỹ; data CME real-time <1s luôn cần gói trả phí",
  },
];

const DATA_SOURCE_MATRIX = [
  {
    source: "CME Futures (Yahoo 60 ngày)",
    assets: "GC=F, NQ=F, ES=F, YM=F",
    volumeQuality: "100% Volume sàn CME thật",
    latency: "Trễ 601–609 giây (~10 phút)",
    usage: "Backtest chuẩn Volume Profile, VWAP và bộ lọc Volume Impulse; không dùng đặt lệnh trực tiếp real-time",
  },
  {
    source: "Propr (Hyperliquid xyz:*)",
    assets: "xyz:GOLD, xyz:XYZ100, xyz:SP500 (thiếu US30)",
    volumeQuality: "Volume perp nội sàn 24/7 ($80,4M–$661,5M/24h)",
    latency: "Real-time 0–1s (L2 20 tầng + Tick B/A)",
    usage: "Giá bám Oracle tốt cho ORB + FVG; không nên dùng volume nội sàn làm bộ lọc Breakout",
  },
  {
    source: "Gate TradFi CFD",
    assets: "XAUUSD, NAS100, US500, US30",
    volumeQuality: "XAUUSD có tick vol; Indices vol = 0",
    latency: "Real-time REST/WS (Spread: $0,09–1,18 pts)",
    usage: "Phù hợp chạy thuần cấu trúc NY ORB(30m) + FVG trên m5 (Gold/NAS/SP500) và m15 (US30)",
  },
  {
    source: "Tradovate / Rithmic / Databento",
    assets: "CME Globex đầy đủ (MGC, GC, MNQ, NQ, MES, ES, MYM, YM)",
    volumeQuality: "Volume & MBO/DOM cấp sàn chính thống",
    latency: "Real-time mili-giây",
    usage: "Phí data CME Non-Pro từ $4–$48/tháng (Tradovate) hoặc qua tài khoản quỹ Futures; Databento từ $199/tháng",
  },
];

const CME_VOLUME_COMPARISON = [
  {
    contract: "GC=F (COMEX Gold 5m)",
    baseStats: "43 lệnh · WR 46,5% · +15,34R · PF 1,66 · DD 3,63%",
    volStats: "31 lệnh · WR 48,4% · +12,84R · PF 1,80 · DD 2,08%",
    impact: "Giảm gần một nửa MaxDD (3,63% → 2,08%), PF tăng lên 1,80",
  },
  {
    contract: "NQ=F (CME Nasdaq 5m)",
    baseStats: "37 lệnh · WR 48,6% · +15,81R · PF 1,83 · DD 1,50%",
    volStats: "19 lệnh · WR 52,6% · +10,66R · PF 2,18 · DD 1,00%",
    impact: "Đạt Win Rate 52,6% và PF 2,18 với MaxDD chỉ 1,00%",
  },
  {
    contract: "ES=F (CME S&P 500 5m)",
    baseStats: "43 lệnh · WR 39,5% · +6,27R · PF 1,24 · DD 1,72%",
    volStats: "32 lệnh · WR 46,9% · +11,64R · PF 1,67 · DD 1,51%",
    impact: "Tổng lợi nhuận R tăng gần gấp đôi (+6,27R → +11,64R)",
  },
  {
    contract: "YM=F (CBOT Dow 5m)",
    baseStats: "40 lệnh · WR 37,5% · +3,87R · PF 1,15 · DD 3,99%",
    volStats: "21 lệnh · WR 47,6% · +8,48R · PF 1,77 · DD 1,50%",
    impact: "Tổng R tăng hơn gấp đôi và cắt MaxDD từ 3,99% xuống 1,50%",
  },
];

const GATE_10K_RESULTS = [
  {
    asset: "XAUUSD m5",
    trades: 42,
    wr: "52,4%",
    pf: "2,13",
    totR: "+22,62R",
    r05: "$11.183,30 (+$1.183 / +11,83%) · DD 4,01%",
    r10: "$12.474,80 (+$2.475 / +24,75%) · DD 7,90%",
  },
  {
    asset: "NAS100 m5",
    trades: 34,
    wr: "50,0%",
    pf: "1,92",
    totR: "+15,76R",
    r05: "$10.809,04 (+$809 / +8,09%) · DD 1,50%",
    r10: "$11.660,22 (+$1.660 / +16,60%) · DD 2,98%",
  },
  {
    asset: "US500 m5",
    trades: 39,
    wr: "41,0%",
    pf: "1,33",
    totR: "+7,61R",
    r05: "$10.377,12 (+$377 / +3,77%) · DD 1,64%",
    r10: "$10.746,41 (+$746 / +7,46%) · DD 3,30%",
  },
  {
    asset: "US30 m15",
    trades: 21,
    wr: "47,6%",
    pf: "1,80",
    totR: "+8,80R",
    r05: "$10.443,47 (+$443 / +4,43%) · DD 2,48%",
    r10: "$10.893,06 (+$893 / +8,93%) · DD 4,91%",
  },
  {
    asset: "US30 m5",
    trades: 38,
    wr: "39,5%",
    pf: "1,27",
    totR: "+6,32R",
    r05: "$10.310,75 (+$311 / +3,11%) · DD 4,45%",
    r10: "$10.609,91 (+$610 / +6,10%) · DD 8,74%",
  },
  {
    asset: "XAUUSD m15 (Tránh)",
    trades: 28,
    wr: "32,1%",
    pf: "0,93",
    totR: "-1,40R",
    r05: "$9.923,69 (-$76 / -0,76%) · DD 5,38%",
    r10: "$9.834,84 (-$165 / -1,65%) · DD 10,51%",
  },
  {
    asset: "Portfolio gộp 4 mã (m5)",
    trades: 153,
    wr: "45,8%",
    pf: "1,63",
    totR: "+52,32R",
    r05: "$12.933,75 (+$2.934 / +29,34%) · DD 5,49%",
    r10: "$16.584,99 (+$6.585 / +65,85%) · DD 10,75%",
  },
];

const OTHER_MODELS_BENCHMARK = [
  {
    strategy: "VWAP ±1,5σ Mean-Reversion Fade",
    gold: "Thua nặng: -27,46R (CFD m5), -18,52R (CME 15m), -38,07R (Propr 15m)",
    indices: "Chỉ dương trên ES=F 15m (37L, PF 1,53, +12,60R); NQ=F 15m âm -10,56R",
    conclusion: "Cấm đánh ngược biên VWAP trên Vàng và Nasdaq; chỉ giữ cho S&P 500 15m",
  },
  {
    strategy: "NY Open Judas Sweep (09:30–12:00 NY)",
    gold: "Âm đều: -6,41R (CFD m5), -4,46R (CME 5m), -4,12R (Propr 5m)",
    indices: "Sắc bén trên Nasdaq (NAS100 m5 PF 3,58; NQ=F 5m PF 1,64); YM=F PF 0,09",
    conclusion: "Chỉ dùng riêng cho NAS100/NQ trong phiên sáng Mỹ, không áp sang Vàng hoặc Dow",
  },
  {
    strategy: "PrevDay VA/POC Volume Rejection",
    gold: "m5 nhiễu (PF 0,35–0,42); nâng lên m15 CFD đạt PF 1,75 (+9,08R, 20L)",
    indices: "Âm đa phần trên 5m/15m CME (PF 0,51–1,00)",
    conclusion: "Chỉ tham khảo khung m15 cho Vàng với bộ lọc volume >= 1,25x SMA20",
  },
];

const VN_SOP_ROWS = [
  {
    vnTime: "20:30–21:00 (Hè) / 21:30–22:00 (Đông)",
    nyTime: "09:30–10:00 NY",
    action: "Quan sát Cash Open Mỹ. Đánh dấu đỉnh cao nhất (ORH) và đáy thấp nhất (ORL) trên khung m5 (XAUUSD, NAS100, US500) hoặc m15 (US30). Không bấm lệnh.",
  },
  {
    vnTime: "21:00–23:30 (Hè) / 22:00–00:30 (Đông)",
    nyTime: "10:00–12:30 NY",
    action: "Chờ nến đóng vượt ORH hoặc thủng ORL kèm FVG 3 nến. Đặt 1 lệnh Limit tại mép FVG, SL sau cấu trúc FVG, TP 2,0R. Giới hạn hiệu lực 10 nến.",
  },
  {
    vnTime: "Sau 23:30 (Hè) / Sau 00:30 (Đông)",
    nyTime: "Sau 12:30 NY",
    action: "Hủy các lệnh Limit chưa khớp. Nếu đã khớp, giữ nguyên SL cứng và TP 2,0R; tuyệt đối không nhồi lệnh thứ 2 trong ngày.",
  },
];

const SIM_PROFILES = {
  XAUUSD: {
    label: "XAUUSD (m5)",
    unitLabel: "lot (100 oz)",
    usdPerUnitPerPoint: 100,
    minSl: 0.8,
    slPresets: [4, 6, 8, 12],
    spreadNote: "Spread Gate đo trực tiếp $0,09 (giả định test $0,20 + trượt $0,05)",
    gate65: "42 lệnh · WR 52,4% · PF 2,13 · +22,62R · DD 4,01% (ở 0,5% risk)",
  },
  NAS100: {
    label: "NAS100 (m5)",
    unitLabel: "hợp đồng ($1/điểm)",
    usdPerUnitPerPoint: 1,
    minSl: 6,
    slPresets: [35, 50, 75, 100],
    spreadNote: "Spread Gate đo trực tiếp 0,70 pt (giả định test 1,0 pt + trượt 0,4 pt)",
    gate65: "34 lệnh · WR 50,0% · PF 1,92 · +15,76R · DD 1,50% (ở 0,5% risk)",
  },
  US500: {
    label: "US500 (m5)",
    unitLabel: "hợp đồng ($1/điểm)",
    usdPerUnitPerPoint: 1,
    minSl: 1.5,
    slPresets: [8, 12, 18, 25],
    spreadNote: "Spread Gate đo trực tiếp 0,38 pt (giả định test 0,5 pt + trượt 0,15 pt)",
    gate65: "39 lệnh · WR 41,0% · PF 1,33 · +7,61R · DD 1,64% (ở 0,5% risk)",
  },
  US30: {
    label: "US30 (m15)",
    unitLabel: "hợp đồng ($1/điểm)",
    usdPerUnitPerPoint: 1,
    minSl: 10,
    slPresets: [60, 90, 130, 180],
    spreadNote: "Spread Gate đo trực tiếp 1,18 pt (giả định test 1,5 pt + trượt 0,5 pt)",
    gate65: "21 lệnh · WR 47,6% · PF 1,80 · +8,80R · DD 2,48% (ở 0,5% risk)",
  },
} as const;

type SimAsset = keyof typeof SIM_PROFILES;

export function NyOrbFvgOrderflow2026Article() {
  const [selectedAsset, setSelectedAsset] = useState<SimAsset>("XAUUSD");
  const [riskPct, setRiskPct] = useState<number>(0.5);
  const [slDist, setSlDist] = useState<number>(6);

  const profile = SIM_PROFILES[selectedAsset];

  const handleAssetChange = (asset: SimAsset) => {
    setSelectedAsset(asset);
    setSlDist(SIM_PROFILES[asset].slPresets[1]);
  };

  const simCalc = useMemo(() => {
    const account = 10_000;
    const riskUsd = Number(((account * riskPct) / 100).toFixed(2));
    const rewardUsd = Number((riskUsd * 2).toFixed(2));
    const size = riskUsd / (slDist * profile.usdPerUnitPerPoint);
    const sameHourMaxLossPct = Number((riskPct * 3).toFixed(2));
    return {
      riskUsd,
      rewardUsd,
      size: size.toFixed(2),
      sameHourMaxLossPct,
      sameHourMaxLossUsd: Number((riskUsd * 3).toFixed(2)),
    };
  }, [profile.usdPerUnitPerPoint, riskPct, slDist]);

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="emerald"
      topicLabel="Orderflow · NY ORB & FVG"
      readTime="14 phút đọc"
    >
      <ArticleEpigraph
        kicker="Orderflow Thực Nghiệm · Vàng & Chỉ Số Mỹ"
        icon={ShieldCheckIcon}
        quote="Orderflow thực chiến không nhất thiết phải nhìn Footprint 24/24. Trên cả dữ liệu CME Futures có volume lẫn CFD không volume, dấu vết dòng tiền tổ chức xuất hiện rõ nhất trong 30 phút mở cửa sàn Mỹ và khoảng trống mất cân bằng FVG ngay sau khi phá vỡ biên độ."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 my-5">
        {KPI_OVERVIEW.map((kpi, idx) => (
          <ArticlePillarCard
            key={kpi.value}
            pillarNumber={idx + 1}
            kicker="Thực nghiệm"
            badgeColor="emerald"
            title={kpi.value}
          >
            {kpi.label}
          </ArticlePillarCard>
        ))}
      </div>

      <ArticleDivider />

      <ArticleSection
        id="nghich-ly-orderflow-tren-cfd-va-futures"
        badge="Phần 1 · Hạ tầng dữ liệu"
        title="Nghịch lý Orderflow giữa dữ liệu CME Futures, Propr Hyperliquid và CFD"
        subtitle="Tại sao cùng một chiến thuật nhưng cách đọc Volume trên CME, Hyperliquid và Gate TradFi lại cho ra 3 hành vi khác nhau"
        icon={DatabaseIcon}
      >
        <ArticleSubheading badge="1.1" title="Bức tranh thực tế từ 3 nguồn dữ liệu đã kiểm tra" />
        <ArticleParagraph>
          Khi nghiên cứu chiến thuật Orderflow cho <strong>Vàng (XAUUSD)</strong> và 3 chỉ số Mỹ tiêu biểu (<strong>NAS100, US500, US30</strong>), trở ngại đầu tiên không nằm ở công thức vào lệnh mà nằm ở <strong>bản chất dữ liệu khối lượng (volume)</strong>. Trong cơ sở dữ liệu lịch sử CFD tại sàn Gate TradFi, toàn bộ các mã chỉ số <code>NAS100</code>, <code>US500</code>, <code>US30</code> đều có <code>volume = 0</code>, chỉ riêng <code>XAUUSD</code> có tick volume.
        </ArticleParagraph>
        <ArticleParagraph>
          Ngược lại, khi kéo trực tiếp dữ liệu từ hợp đồng tương lai <strong>CME (<code>GC=F</code>, <code>NQ=F</code>, <code>ES=F</code>, <code>YM=F</code>)</strong> hoặc sàn perp on-chain <strong>Hyperliquid (<code>xyz:GOLD</code>, <code>xyz:XYZ100</code>, <code>xyz:SP500</code>)</strong> mà quỹ Propr đang dùng, 100% số nến đều có volume — nhưng ý nghĩa của hai loại volume này khác nhau hoàn toàn.
        </ArticleParagraph>

        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nguồn dữ liệu</Table.Head>
                <Table.Head>Mã hỗ trợ</Table.Head>
                <Table.Head>Chất lượng Volume</Table.Head>
                <Table.Head>Độ trễ đo thực tế</Table.Head>
                <Table.Head>Vai trò trong Orderflow</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {DATA_SOURCE_MATRIX.map((row) => (
                <Table.Row key={row.source}>
                  <Table.Cell className="font-semibold text-xs">{row.source}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.assets}</Table.Cell>
                  <Table.Cell className="text-xs">{row.volumeQuality}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.latency}</Table.Cell>
                  <Table.Cell className="text-xs leading-relaxed">{row.usage}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>

        <ArticleSubheading badge="1.2" title="Sự thật về dữ liệu CME live miễn phí và feed của Propr" />
        <ArticleCallout variant="warning" title="Không có nguồn CME real-time (<1s) miễn phí">
          Đo trực tiếp trong phiên giao dịch CME đang mở cho thấy dữ liệu công khai như Yahoo Finance bị trễ đúng <strong>601–609 giây (~10 phút)</strong> do quy định thu phí bản quyền bắt buộc của sàn CME Group. Muốn lấy stream CME mili-giây để đọc Footprint/DOM trực tiếp, trader phải đi qua broker hoặc vendor trả phí như <strong>Tradovate</strong> ($4–$48/tháng Non-Pro), <strong>Rithmic</strong>, <strong>IBKR</strong> hoặc <strong>Databento</strong> ($199/tháng).
        </ArticleCallout>
        <ArticleParagraph>
          Trong khi đó, feed của <strong>Propr (<code>api.hyperliquid.xyz/info</code>)</strong> trả về độ trễ thực tế chỉ <strong>0–1 giây</strong> kèm sổ lệnh L2 20 tầng và luồng giao dịch Buy/Sell giúp tính được CVD nội sàn, với thanh khoản 24h đạt <code>$633,3M</code> trên <code>xyz:XYZ100</code>, <code>$661,5M</code> trên <code>xyz:SP500</code> và <code>$80,4M</code> trên <code>xyz:GOLD</code> (không niêm yết <code>US30</code>). Tuy nhiên, đây là thị trường phái sinh bám theo Oracle nên Market Maker tự dịch chuyển thanh khoản theo giá gốc — vì vậy <strong>volume của Hyperliquid không phản ánh dòng tiền tổ chức CME</strong>.
        </ArticleParagraph>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="co-che-ny-orb-va-fvg-imbalance"
        badge="Phần 2 · Cơ chế chiến thuật"
        title="Cơ chế Orderflow đằng sau NY ORB(30m) + Fair Value Gap Retest"
        subtitle="Đọc sự mất cân bằng dòng lệnh (Imbalance) qua cửa sổ thanh khoản Cash Open và vùng giá thiếu đối ứng FVG"
        icon={LayersIcon}
      >
        <ArticleSubheading badge="2.1" title="Opening Range 09:30–10:00 NY: Điểm va chạm thanh khoản lớn nhất ngày" />
        <ArticleParagraph>
          Tại thời điểm <strong>09:30 giờ New York</strong> (sàn chứng khoán Mỹ mở cửa phiên tiền mặt), dòng vốn ETF, lệnh tái cân bằng rổ chỉ số, quỹ phòng hộ và thanh khoản thuật toán đồng loạt nhập cuộc. Trong 30 phút đầu (<code>09:30–10:00 NY</code>), biên độ cao nhất (<code>ORH</code>) và thấp nhất (<code>ORL</code>) đóng vai trò là <strong>vùng cân bằng đấu giá ban đầu (Initial Balance)</strong>.
        </ArticleParagraph>
        <ArticleParagraph>
          Phía trên <code>ORH</code> và phía dưới <code>ORL</code> tích tụ đồng thời hai loại lệnh đối nghịch: lệnh dừng lỗ (Buy/Sell Stop) của phe giữ vị thế trong vùng cân bằng và lệnh kích hoạt phá vỡ của phe theo xu hướng.
        </ArticleParagraph>

        <ArticleSubheading badge="2.2" title="Fair Value Gap (FVG): Dấu vết của Aggressive Market Orders" />
        <ArticleParagraph>
          Khi một phe giành quyền kiểm soát hoàn toàn sau 10:00 NY, các lệnh thị trường chủ động (Aggressive Market Orders) quét sạch thanh khoản trên sổ lệnh nhanh đến mức không kịp tạo vùng khớp hai chiều ở mức giá giữa. Trên biểu đồ nến, hiện tượng <strong>Orderflow Imbalance</strong> này hiện ra thành một khoảng trống 3 nến gọi là <strong>Fair Value Gap (FVG)</strong>.
        </ArticleParagraph>
        <ArticleQuote
          quote="Thay vì mua đuổi ngay khi nến phá vỡ đóng cửa (vốn dễ bị kẹt ở đỉnh nhịp mở rộng), chiến thuật đặt lệnh Limit ngay tại cạnh FVG để chờ dòng tiền lớn kiểm định lại vùng mất cân bằng trước khi đẩy sóng tiếp theo."
          context="Nguyên lý thực thi Imbalance"
        />
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="quy-tac-co-hoc-5-buoc-chuan-hoa"
        badge="Phần 3 · Quy tắc vào lệnh"
        title="Bộ quy tắc cơ học 5 bước và tham số SL/TP cho 4 tài sản"
        subtitle="Loại bỏ hoàn toàn cảm tính khi giao dịch: chỉ vào lệnh khi đủ điều kiện đóng nến, đúng cửa sổ giờ và đúng tỷ lệ R:R"
        icon={TargetIcon}
      >
        <ArticleSubheading badge="3.1" title="Lưu đồ ra quyết định từ 09:30 đến 12:30 NY" />
        <MermaidDiagram
          title="Lưu đồ quyết định NY ORB(30m) + FVG"
          description="Quy trình cơ học 5 bước của chiến thuật NY ORB(30m) + FVG (chỉ tối đa 1 lệnh/ngày/mã)"
          chart={`flowchart LR
    A["09:30–10:00 NY<br/>Đo ORH & ORL"] --> B["10:00–12:30 NY<br/>Chờ nến đóng phá OR"]
    B --> C{"Có FVG 3 nến<br/>tại điểm phá?"}
    C -- "Không" --> D["Bỏ qua ngày hôm đó"]
    C -- "Có" --> E["Đặt Limit tại mép FVG<br/>SL sau đáy/đỉnh FVG · TP 2R"]
    E --> F{"Khớp trong<br/>10 nến?"}
    F -- "Không / Chạm SL" --> G["Hủy lệnh chờ"]
    F -- "Có" --> H["Giữ cố định tới TP 2R hoặc SL"]`}
        />

        <ArticleSubheading badge="3.2" title="Thông số chi tiết cho chiều Mua (chiều Bán đảo ngược tương ứng)" />
        <ArticleList ordered>
          <li>
            <strong>Chọn đúng khung thời gian:</strong> Sử dụng khung <strong>m5</strong> cho <code>XAUUSD</code>, <code>NAS100</code>, <code>US500</code> và khung <strong>m15</strong> cho <code>US30</code> (giảm râu nhiễu trên Dow Jones).
          </li>
          <li>
            <strong>Xác định Opening Range (09:30–10:00 NY):</strong> Đánh dấu <code>ORH</code> và <code>ORL</code> từ tất cả các nến nằm trong 30 phút mở cửa.
          </li>
          <li>
            <strong>Tín hiệu FVG phá vỡ (10:00–12:30 NY):</strong> Tại nến đóng <code>i</code>, yêu cầu nến giữa <code>i-1</code> là nến tăng, tồn tại khoảng trống <code>high[i-2] &lt; low[i]</code>, nến <code>i</code> đóng trên <code>ORH</code> và điểm xuất phát <code>low[i-2] &lt;= ORH * 1,005</code>.
          </li>
          <li>
            <strong>Lệnh chờ Limit &amp; Giới hạn thời gian:</strong> Đặt <strong>Buy Limit</strong> tại <code>low[i]</code> (cạnh trên FVG). Nếu sau <strong>10 nến</strong> chưa khớp hoặc giá chạy chạm <code>SL</code>/<code>TP</code> trước khi hồi về, hủy lệnh.
          </li>
          <li>
            <strong>Stop Loss &amp; Take Profit cố định 2R:</strong> Đặt <code>SL</code> dưới <code>min(low[i-2], low[i-1])</code> trừ thêm <code>max(spread, 0,25 * ATR14)</code>. Bỏ qua nếu khoảng SL quá nhỏ (dưới $0,8 Vàng, 1,5 pt US500, 6 pt NAS100, 10 pt US30) hoặc quá rộng (<code>&gt; 4,5 * ATR14</code>). Mục tiêu cố định <strong>TP = 2,0R</strong>.
          </li>
        </ArticleList>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="kiem-chung-cme-vs-propr-vs-gate-10k"
        badge="Phần 4 · Dữ liệu thực nghiệm"
        title="Kiểm chứng thực nghiệm trên CME, Propr và tài khoản $10.000 Gate TradFi"
        subtitle="Toàn bộ kết quả đều áp dụng kiểm định nghiêm ngặt: không lookahead, không tính TP cùng nến khớp lệnh, tính đủ spread và trượt giá"
        icon={ActivityIcon}
      >
        <ArticleSubheading badge="4.1" title="Tác động của Volume CME thật so với Volume Perp của Propr" />
        <ArticleParagraph>
          Thử nghiệm song song trên 71 ngày dữ liệu CME (<code>~13.500</code> nến <code>5m</code>/mã) cho thấy một quy luật rất rõ: khi lọc thêm <strong>Volume nến giữa FVG &gt; 1,1x SMA20</strong> bằng volume CME thật, <strong>Profit Factor tăng lên đồng loạt trên cả 4 mã từ 1,67 đến 2,18</strong>. Ngược lại, trên dữ liệu Propr/Hyperliquid (<code>5.000</code> nến gần nhất), việc bật bộ lọc volume lại làm giảm hiệu quả ở cả <code>xyz:GOLD</code> (PF 2,10 → 1,52), <code>xyz:XYZ100 15m</code> (PF 2,25 → 1,42) và <code>xyz:SP500 15m</code> (PF 1,36 → 1,19).
        </ArticleParagraph>

        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Hợp đồng CME (5m, 71 ngày)</Table.Head>
                <Table.Head>ORB + FVG thuần</Table.Head>
                <Table.Head>ORB + FVG + CME Vol &gt; 1,1x</Table.Head>
                <Table.Head>Mức cải thiện thực tế</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {CME_VOLUME_COMPARISON.map((row) => (
                <Table.Row key={row.contract}>
                  <Table.Cell className="font-semibold text-xs">{row.contract}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.baseStats}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    {row.volStats}
                  </Table.Cell>
                  <Table.Cell className="text-xs">{row.impact}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>

        <ArticleSubheading badge="4.2" title="Hiệu suất thực tế trên tài khoản $10.000 với dữ liệu Gate TradFi (65 ngày)" />
        <ArticleParagraph>
          Trên 65 ngày dữ liệu đồng bộ trực tiếp từ API <strong>Gate TradFi</strong> (<code>2026-10-06 → 2026-12-10</code>, ~<code>12.870</code> nến <code>m5</code>/mã), chiến thuật thuần cấu trúc giá <code>NY ORB(30m) + FVG</code> dương trên cả 4 mã khi chọn đúng khung thời gian:
        </ArticleParagraph>

        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Mã &amp; Khung</Table.Head>
                <Table.Head>Lệnh</Table.Head>
                <Table.Head>WR%</Table.Head>
                <Table.Head>PF</Table.Head>
                <Table.Head>Tổng R</Table.Head>
                <Table.Head>Risk 0,5% ($50)</Table.Head>
                <Table.Head>Risk 1,0% ($100)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {GATE_10K_RESULTS.map((row) => (
                <Table.Row key={row.asset}>
                  <Table.Cell className="font-semibold text-xs">{row.asset}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.trades}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.wr}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold">{row.pf}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold">{row.totR}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.r05}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.r10}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="bo-mo-phong-von-10k-va-bai-hoc-loai-tru"
        badge="Phần 5 · Quản trị vốn $10K"
        title="Quản trị rủi ro $10.000, bộ tính Lot tương tác và các biến thể nên tránh"
        subtitle="Tại sao 0,5%/lệnh là ngưỡng vàng cho danh mục đa mã và những mô hình Orderflow nào đã thất bại trong kiểm chứng"
        icon={SlidersIcon}
      >
        <ArticleSubheading badge="5.1" title="Công cụ tính khối lượng & Rủi ro trùng pha cho tài khoản $10.000" />
        <ArticleCard className="my-4 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">Tài sản:</span>
              <ButtonGroup>
                {(Object.keys(SIM_PROFILES) as SimAsset[]).map((asset) => (
                  <Button
                    key={asset}
                    size="xs"
                    variant={selectedAsset === asset ? "default" : "outline"}
                    onClick={() => handleAssetChange(asset)}
                  >
                    {SIM_PROFILES[asset].label}
                  </Button>
                ))}
              </ButtonGroup>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">Risk / lệnh:</span>
              <ButtonGroup>
                {[0.5, 1.0].map((r) => (
                  <Button
                    key={r}
                    size="xs"
                    variant={riskPct === r ? "default" : "outline"}
                    onClick={() => setRiskPct(r)}
                  >
                    {r.toFixed(1)}%
                  </Button>
                ))}
              </ButtonGroup>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted-foreground">
              Khoảng Stop-Loss ({selectedAsset === "XAUUSD" ? "USD/oz" : "điểm"}):
            </span>
            <ButtonGroup>
              {profile.slPresets.map((pts) => (
                <Button
                  key={pts}
                  size="xs"
                  variant={slDist === pts ? "default" : "outline"}
                  onClick={() => setSlDist(pts)}
                >
                  {pts} {selectedAsset === "XAUUSD" ? "giá" : "pts"}
                </Button>
              ))}
            </ButtonGroup>
            <Badge variant="outline" size="sm" className="font-mono text-[11px]">
              {profile.spreadNote}
            </Badge>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-border/60">
            <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
              <div className="text-[11px] text-muted-foreground">Khối lượng chuẩn</div>
              <div className="mt-1 font-mono text-lg font-bold text-foreground tabular-nums">
                {simCalc.size} {selectedAsset === "XAUUSD" ? "lot" : "HĐ"}
              </div>
              <div className="text-[11px] text-muted-foreground">{profile.unitLabel}</div>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
              <div className="text-[11px] text-muted-foreground">SL / TP 2,0R</div>
              <div className="mt-1 font-mono text-lg font-bold text-foreground tabular-nums">
                -${simCalc.riskUsd} / +${simCalc.rewardUsd}
              </div>
              <div className="text-[11px] text-muted-foreground">Risk {riskPct.toFixed(1)}% tài khoản</div>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
              <div className="text-[11px] text-muted-foreground">Rủi ro nếu 3 chỉ số cùng SL</div>
              <div className="mt-1 font-mono text-lg font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                -{simCalc.sameHourMaxLossPct}% (-${simCalc.sameHourMaxLossUsd})
              </div>
              <div className="text-[11px] text-muted-foreground">Đồng pha lúc 10:00 NY</div>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
              <div className="text-[11px] text-muted-foreground">Gate TradFi 65 ngày</div>
              <div className="mt-1 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 leading-snug">
                {profile.gate65}
              </div>
            </div>
          </div>
        </ArticleCard>

        <ArticleSubheading badge="5.2" title="So sánh với các chiến thuật Orderflow khác đã kiểm chứng" />
        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Chiến thuật Orderflow</Table.Head>
                <Table.Head>Hành vi trên Vàng</Table.Head>
                <Table.Head>Hành vi trên Chỉ số Mỹ</Table.Head>
                <Table.Head>Kết luận sàng lọc</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {OTHER_MODELS_BENCHMARK.map((row) => (
                <Table.Row key={row.strategy}>
                  <Table.Cell className="font-semibold text-xs">{row.strategy}</Table.Cell>
                  <Table.Cell className="text-xs">{row.gold}</Table.Cell>
                  <Table.Cell className="text-xs">{row.indices}</Table.Cell>
                  <Table.Cell className="text-xs font-medium">{row.conclusion}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="ket-luan-va-sop-phien-my-gio-vn"
        badge="Phần 6 · Kết luận & SOP"
        title="Kết luận cốt lõi và lịch thực chiến phiên Mỹ theo giờ Việt Nam"
        subtitle="Tổng kết những gì thực sự có lợi thế thống kê và lộ trình áp dụng an toàn trên tài khoản $10.000"
        icon={CalendarClockIcon}
      >
        <ArticleSubheading badge="6.1" title="Lịch thực chiến 1 phiên duy nhất mỗi tối (giờ Việt Nam UTC+7)" />
        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Giờ Việt Nam (UTC+7)</Table.Head>
                <Table.Head>Giờ New York</Table.Head>
                <Table.Head>Thao tác chuẩn</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {VN_SOP_ROWS.map((row) => (
                <Table.Row key={row.nyTime}>
                  <Table.Cell className="font-mono text-xs font-semibold">{row.vnTime}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.nyTime}</Table.Cell>
                  <Table.Cell className="text-xs leading-relaxed">{row.action}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>

        <ArticleSubheading badge="6.2" title="4 kết luận thực chiến quan trọng nhất" />
        <ArticleList ordered>
          <li>
            <strong>NY ORB(30m) + FVG là bộ khung Orderflow ổn định nhất qua mọi loại feed:</strong> Chiến thuật thắng đều trên cả 3 nguồn dữ liệu độc lập (CME, Hyperliquid/Propr, Gate TradFi) nhờ khai thác đúng cửa sổ thanh khoản thật của sàn Mỹ và sự mất cân bằng FVG thay vì phụ thuộc mù quáng vào tick volume broker.
          </li>
          <li>
            <strong>Phân vai đúng khung thời gian theo tài sản:</strong> Chỉ đánh <strong>m5</strong> trên <code>XAUUSD</code> (PF 2,13), <code>NAS100</code> (PF 1,92), <code>US500</code> (PF 1,33) và chuyển sang <strong>m15</strong> cho <code>US30</code> (PF 1,80). Tránh dùng chiến thuật này trên <code>XAUUSD m15</code> (PF 0,93).
          </li>
          <li>
            <strong>Chỉ lọc Volume khi có dữ liệu CME thật:</strong> Nếu tham chiếu feed CME có phí (<code>Tradovate</code>, <code>Rithmic</code>, <code>Databento</code>), bật lọc <code>Volume FVG &gt; 1,1x SMA20</code> để tối ưu Profit Factor lên <code>1,67–2,18</code>. Khi giao dịch trên Gate TradFi hoặc Propr, chạy thuần cấu trúc giá <code>ORB + FVG</code>.
          </li>
          <li>
            <strong>Khóa rủi ro 0,5%/lệnh cho tài khoản $10.000:</strong> Ở mức $50/lệnh, danh mục 4 mã đạt <code>+$2.933,75 (+29,34%)</code> với MaxDD chỉ <code>5,49%</code> trong 65 ngày. Không nâng lên <code>1,0%</code> khi đánh cùng lúc cả 3 chỉ số Mỹ vì độ tương quan giờ 10:00 NY sẽ đẩy MaxDD lên <code>10,75%</code>.
          </li>
        </ArticleList>

        <ArticleCallout variant="success" title="Giới hạn dữ liệu & bước kiểm chứng tiếp theo">
          Mẫu kiểm chứng hiện tại bao phủ 60–71 ngày (giai đoạn biến động cao cuối năm 2026). Trước khi mở rộng quy mô vốn hoặc ghép vào tài khoản quỹ thực, hãy chạy forward-test tối thiểu 30 phiên liên tiếp với <strong>cặp ưu tiên XAUUSD (m5) + NAS100 (m5)</strong> ở mức risk cố định 0,5%/lệnh.
        </ArticleCallout>
      </ArticleSection>
    </BlogArticleShell>
  );
}

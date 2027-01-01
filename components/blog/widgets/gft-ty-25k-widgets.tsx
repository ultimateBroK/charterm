"use client";

import { useState } from "react";
import { ArticleCard, ArticleList } from "@/components/blog/blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";

type SimInstrumentId = "gold" | "nasdaq" | "sp500";
type SimRiskUsd = 75 | 125 | 200 | 250;

interface SimInstrumentConfig {
  id: SimInstrumentId;
  label: string;
  gftSymbol: string;
  tySymbol: string;
  slDescription: string;
  gftLotFormula: (risk: number) => string;
  tyMicroCount: (risk: number) => number;
  tyMicroRiskPerUnit: number;
  tyMiniWarning: string;
}

const SIM_INSTRUMENTS: Record<SimInstrumentId, SimInstrumentConfig> = {
  gold: {
    id: "gold",
    label: "Vàng (XAU / MGC)",
    gftSymbol: "XAUUSD (CFD, 1 lot = $100/giá)",
    tySymbol: "MGC Micro Gold ($10/ounce)",
    slDescription: "SL 10 giá (100 pips)",
    gftLotFormula: (risk) => `${(risk / 1000).toFixed(2)} lot`,
    tyMicroCount: (risk) => Math.max(1, Math.round(risk / 100)),
    tyMicroRiskPerUnit: 100,
    tyMiniWarning: "Tránh GC Mini: 1 GC với SL 10 giá lỗ $1.000, vượt $750 Max DD của TY Standard.",
  },
  nasdaq: {
    id: "nasdaq",
    label: "Nasdaq 100 (NAS100 / MNQ)",
    gftSymbol: "NAS100 (CFD, $1/điểm trên 1 lot)",
    tySymbol: "MNQ Micro Nasdaq ($2/điểm)",
    slDescription: "SL 25 điểm",
    gftLotFormula: (risk) => `${(risk / 25).toFixed(1)} lot ($1/pt)`,
    tyMicroCount: (risk) => Math.max(1, Math.round(risk / 50)),
    tyMicroRiskPerUnit: 50,
    tyMiniWarning: "Tránh NQ Mini: 1 NQ với SL 25 điểm lỗ $500, mất 67% Max DD chỉ sau 1 lệnh.",
  },
  sp500: {
    id: "sp500",
    label: "S&P 500 (US500 / MES)",
    gftSymbol: "US500 (CFD, $1/điểm trên 1 lot)",
    tySymbol: "MES Micro S&P 500 ($5/điểm)",
    slDescription: "SL 10 điểm",
    gftLotFormula: (risk) => `${(risk / 10).toFixed(1)} lot ($1/pt)`,
    tyMicroCount: (risk) => Math.max(1, Math.round(risk / 50)),
    tyMicroRiskPerUnit: 50,
    tyMiniWarning: "Tránh ES Mini: 1 ES với SL 10 điểm đã mất $500, chưa tới hai lệnh thua là cháy TY Standard.",
  },
};

const SIM_RISKS: SimRiskUsd[] = [75, 125, 200, 250];


export function GftTy25kSimulator() {
  const [instrument, setInstrument] = useState<SimInstrumentId>("gold");
  const [riskUsd, setRiskUsd] = useState<SimRiskUsd>(125);
  const inst = SIM_INSTRUMENTS[instrument];
  const gftLots = inst.gftLotFormula(riskUsd);
  const tyMicros = inst.tyMicroCount(riskUsd);
  const tyActualRisk = tyMicros * inst.tyMicroRiskPerUnit;
  const gftMaxLossTrades = (2500 / riskUsd).toFixed(1);
  const gftGoatGuardTrades = (500 / riskUsd).toFixed(1);
  const tyStdTrades = (750 / tyActualRisk).toFixed(1);
  const tyPrmTrades = (1000 / tyActualRisk).toFixed(1);
  const gftPassTradesRr2 = Math.ceil(2000 / (riskUsd * 2));
  const tyPassTradesRr2 = Math.ceil(1250 / (tyActualRisk * 2));

  return (

        <ArticleCard variant="amber" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                Mô phỏng sizing, Tài khoản $25.000
              </div>
              <h4 className="font-serif text-lg font-semibold text-foreground mt-1">
                {inst.label} ({inst.slDescription})
              </h4>
            </div>
            <Badge variant="warning" size="sm" className="font-mono">
              Rủi ro: {`$${riskUsd}`}/lệnh
            </Badge>
          </div>

          <div className="space-y-3">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              1. Chọn thị trường
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(SIM_INSTRUMENTS) as SimInstrumentId[]).map((id) => (
                <Button
                  key={id}
                  size="xs"
                  variant={instrument === id ? "default" : "outline"}
                  onClick={() => setInstrument(id)}
                >
                  {SIM_INSTRUMENTS[id].label}
                </Button>
              ))}
            </div>

            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground pt-1">
              2. Chọn mức cắt lỗ (USD/lệnh)
            </div>
            <div className="flex flex-wrap gap-2">
              {SIM_RISKS.map((val) => (
                <Button
                  key={val}
                  size="xs"
                  variant={riskUsd === val ? "default" : "outline"}
                  onClick={() => setRiskUsd(val)}
                >
                  <span className="font-mono">${val} / lệnh</span>
                </Button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-border bg-background/60 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-serif font-semibold text-foreground">GFT $25K (2-Step GOAT)</span>
                <Badge variant="warning" size="sm" className="font-mono">Max DD $2.500</Badge>
              </div>
              <div className="text-xs text-muted-foreground font-mono">{inst.gftSymbol}</div>
              <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Khối lượng</div>
                  <div className="font-mono text-sm font-bold text-foreground mt-0.5 tabular-nums">{gftLots}</div>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Chịu thua (Max DD)</div>
                  <div className="font-mono text-sm font-bold text-bull mt-0.5 tabular-nums">{gftMaxLossTrades} lệnh</div>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Chạm Goat Guard (-$500)</div>
                  <div className="font-mono text-sm font-bold text-warn mt-0.5 tabular-nums">{gftGoatGuardTrades} lệnh âm</div>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Đạt V1 ($2K, R:R 1:2)</div>
                  <div className="font-mono text-sm font-bold text-foreground mt-0.5 tabular-nums">{gftPassTradesRr2} lệnh thắng</div>
                </div>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed pt-1">
                Lên Funded, GFT giảm nửa đòn bẩy (Vàng và Chỉ số từ 1:20 về 1:10), xóa lãi lệnh đóng dưới 120 giây và yêu cầu 4 ngày lãi từ $125 trở lên (0,5%) mới mở nút rút.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-background/60 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-serif font-semibold text-foreground">TradersYard $25K (Std / Prm)</span>
                <Badge variant="success" size="sm" className="font-mono">EoD $750 / $1.000</Badge>
              </div>
              <div className="text-xs text-muted-foreground font-mono">{inst.tySymbol}</div>
              <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Số Micros</div>
                  <div className="font-mono text-sm font-bold text-primary mt-0.5 tabular-nums">
                    {tyMicros} Micro (${tyActualRisk})
                  </div>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Chịu thua (Std / Prm)</div>
                  <div className="font-mono text-sm font-bold text-bear mt-0.5 tabular-nums">
                    {tyStdTrades} / {tyPrmTrades} lệnh
                  </div>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Daily DD &amp; Goat Guard</div>
                  <div className="font-mono text-sm font-bold text-bull mt-0.5">0% (Không có)</div>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Đạt V1 ($1,25K, R:R 1:2)</div>
                  <div className="font-mono text-sm font-bold text-foreground mt-0.5 tabular-nums">{tyPassTradesRr2} lệnh thắng</div>
                </div>
              </div>
              <p className="text-xs text-warn leading-relaxed pt-1">
                {inst.tyMiniWarning}
              </p>
            </div>
          </div>
        </ArticleCard>
  );
}

export function GftTySummaryCardsGrid() {
  return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard variant="amber" className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="font-serif text-lg font-semibold text-foreground">
                Goat Funded Trader (GFT)
              </div>
              <Badge variant="warning" size="sm" className="font-mono">CFD</Badge>
            </div>
            <ArticleList spacing="tight" className="text-xs sm:text-sm">
              <li>Thành lập cuối 2022–2023 bởi CEO Dalla Torre Edoardo, điều hành tại Las Palmas (Tây Ban Nha) qua Wishes Tower International Ltd (Hong Kong <code>76428795</code>) và Goat Funded LTD (Saint Lucia <code>2025-00240</code>).</li>
              <li>Hơn 250.000 trader, tổng chi trả $20M–$30M+. FundedTrading ghi nhận Payout Score 94/100 với <strong>$1.160.018</strong> qua 1.825 lệnh rút trong 30 ngày ($3.328.707 trong 90 ngày).</li>
              <li>Cam kết duyệt payout trong 2 ngày làm việc (chậm thưởng $1.000). Bài này đối chiếu dòng GFT CFD với TradersYard Futures, không tính nhánh Goat Funded Futures.</li>
            </ArticleList>
          </ArticleCard>

          <ArticleCard variant="emerald" className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="font-serif text-lg font-semibold text-foreground">
                TradersYard (tradersyard.com)
              </div>
              <Badge variant="success" size="sm" className="font-mono">CME Futures</Badge>
            </div>
            <ArticleList spacing="tight" className="text-xs sm:text-sm">
              <li>Pháp nhân EU TradersYard GmbH (<code>FN 543439a</code>, Vienna, Áo) do CEO Manuel Sonnleithner (AgenaTrader) sáng lập, có Andromeda Capital Partners Suisse AG (Ingmar Mattus, đồng sáng lập Tickmill) hậu thuẫn.</li>
              <li>Sau 30/09/2026, quỹ đóng mảng FX/CFD để chỉ chạy CME Futures với giấy phép dữ liệu trực tiếp $117.120/năm.</li>
              <li>FundedTrading chấm 8,5/10, Payout Score 74/100 ($65.209 qua 39 giao dịch on-chain trong 30 ngày). Nhánh Futures mới chạy từ 01/2026 và Trustpilot đang tạm đình chỉ xếp hạng (69 review).</li>
            </ArticleList>
          </ArticleCard>
        </div>
  );
}

export function GftTyHiddenCostsGrid() {
  return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard className="p-4 sm:p-5 space-y-2.5">
            <div className="font-serif font-semibold text-foreground">
              Giữ lệnh tối thiểu: 120 giây vs. 10 giây
            </div>
            <ArticleList spacing="tight" className="text-xs sm:text-sm">
              <li>GFT Funded xóa lãi mọi lệnh đóng dưới <strong>120 giây</strong> (2 phút), nhưng vẫn trừ tiền lệnh thua dưới 120 giây.</li>
              <li>TradersYard chỉ giới hạn lệnh đóng dưới 10 giây (trần 30% tổng lãi); lệnh scalp từ 15 giây đến 2 phút hợp lệ bình thường.</li>
            </ArticleList>
          </ArticleCard>

          <ArticleCard className="p-4 sm:p-5 space-y-2.5">
            <div className="font-serif font-semibold text-foreground">
              Tin mạnh &amp; giữ qua đêm/cuối tuần
            </div>
            <ArticleList spacing="tight" className="text-xs sm:text-sm">
              <li>GFT cho giữ qua đêm và cuối tuần (tránh mở 3h cuối T6, đóng 3h đầu T2), cho đánh tin với trần lãi 1% ($250) trong khung ±5 phút.</li>
              <li>TradersYard cấm giữ qua đêm/cuối tuần và cấm đánh tin -10/+5 phút trên Funded (SL và TP không khớp trong khung giờ đó).</li>
            </ArticleList>
          </ArticleCard>
        </div>
  );
}

export function GftTyVnLimitsGrid() {
  return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard variant="amber" className="p-4 sm:p-5 space-y-2.5">
            <div className="font-serif font-semibold text-foreground">
              GFT $25K (14 ngày, Scaling $2M)
            </div>
            <ArticleList spacing="tight" className="text-xs sm:text-sm">
              <li>Hai kỳ đầu có trần 6% ($1.500): lãi $1.500 với chia 80% bạn thực nhận <strong>$1.200</strong> (hoặc $1.500 nếu mua add-on 100%).</li>
              <li>Từ kỳ 3 quỹ bỏ trần 6%, mở đường lên Scaling Plan $2.000.000 (trần lãi ngày $3.000, yêu cầu 4 ngày lãi &gt;= $125 mỗi kỳ).</li>
              <li>Sau 42 ngày (3 kỳ × 14 ngày), tổng thực nhận đạt <strong>$3.600</strong>.</li>
            </ArticleList>
          </ArticleCard>

          <ArticleCard variant="emerald" className="p-4 sm:p-5 space-y-2.5">
            <div className="font-serif font-semibold text-foreground">
              TradersYard $25K (10 ngày, Move to Live)
            </div>
            <ArticleList spacing="tight" className="text-xs sm:text-sm">
              <li>Kỳ 1 rút 50% của $1.500 ($750), thực nhận <strong>$705</strong> (94% số rút) và để lại $750 làm đệm.</li>
              <li>Standard trần $930 net mỗi kỳ (3 kỳ = <strong>$2.565 net</strong> sau 30 ngày). Premium trần $1.830 net mỗi kỳ (3 kỳ = <strong>$2.961 net</strong>).</li>
              <li>Hết kỳ 3 (ngày 30), tài khoản vào diện xét Move to Live (góp tối đa $375 Standard hoặc $500 Premium, sau đó rút ngày không trần 90/10).</li>
            </ArticleList>
          </ArticleCard>
        </div>
  );
}

"use client";

import { useState } from "react";
import { ArticleCard, ArticleList } from "../blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";

type TierKey = "tight" | "low" | "medium";
type SizeKey = 5000 | 10000 | 25000 | 50000 | 100000 | 200000;

const FEE_SCHEDULE: Record<SizeKey, { tight: number; low: number; medium: number }> = {
  5000: { tight: 25, low: 60, medium: 80 },
  10000: { tight: 50, low: 110, medium: 150 },
  25000: { tight: 120, low: 275, medium: 365 },
  50000: { tight: 200, low: 500, medium: 675 },
  100000: { tight: 400, low: 1000, medium: 1350 },
  200000: { tight: 800, low: 1950, medium: 2700 },
};

const TIER_SPEC: Record<
  TierKey,
  { name: string; targetPct: number; dailyPct: number; maxDdPct: number; passRate: string }
> = {
  tight: { name: "Tight Risk", targetPct: 9, dailyPct: 3, maxDdPct: 3, passRate: "19,5%" },
  low: { name: "Low Risk", targetPct: 10, dailyPct: 3, maxDdPct: 6, passRate: "21,7%" },
  medium: { name: "Medium Risk", targetPct: 10, dailyPct: 4, maxDdPct: 7, passRate: "30,7%" },
};

const ACCOUNT_SIZES: SizeKey[] = [5000, 10000, 25000, 50000, 100000, 200000];
const NOVA_DISCOUNTS = [0, 20, 40, 50, 75, 80] as const;

function formatUsd(value: number, decimals = 0): string {
  return `$${value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function HypernovaOverviewCardsGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-4">
      <ArticleCard variant="indigo" className="p-4 space-y-1.5">
        <div className="font-serif font-semibold text-sm text-foreground">Ví tự quản, tài trợ gas</div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Khi bạn đăng ký, hệ thống tự tạo một ví Arbitrum nhúng và cho phép xuất private key bất cứ lúc nào. Quỹ trả 100% phí gas ETH cho các thao tác ký hợp đồng, mua gói và rút tiền.
        </p>
      </ArticleCard>
      <ArticleCard variant="emerald" className="p-4 space-y-1.5">
        <div className="font-serif font-semibold text-sm text-foreground">Hỗ trợ VN, cấm VPN</div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Điều 14 Terms of Use chỉ chặn nhóm nước OFAC, tiêu biểu là Cuba, Iran, Triều Tiên, Syria và Nga. Trader Việt xác minh KYC bình thường qua Sumsub nhưng không được bật VPN khi đăng nhập hoặc giao dịch.
        </p>
      </ArticleCard>
      <ArticleCard variant="amber" className="p-4 space-y-1.5">
        <div className="font-serif font-semibold text-sm text-foreground">Trần $300K, không hoàn phí</div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Các gói thi chạy từ $5K đến $200K. Tổng vốn gốc cộng dồn trên mọi tài khoản Assessment và Funded bị giới hạn ở $300.000, và từ bản v1.4 quỹ đã bỏ trần 2 tài khoản Assessment. Bạn đóng phí bằng USDC một lần, không hoàn lại.
        </p>
      </ArticleCard>
    </div>
  );
}

export function HypernovaStatsCardsGrid() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 my-4">
      <ArticleCard className="p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-serif font-semibold text-sm text-foreground">Đà payout (05–12/2026)</span>
          <Badge variant="info">USDC</Badge>
        </div>
        <ArticleList spacing="tight">
          <li>05/2026: $61.950 (Closed Alpha).</li>
          <li>06/2026: $135.452 (~2,2x tháng 05).</li>
          <li>07/2026: $136.309, đi ngang.</li>
          <li>08/2026: $330.377 (~2,4x sau khi mở Tight $25).</li>
          <li>30 ngày đến 04/12: thêm $1.900.000 (~43,9% tổng).</li>
          <li>Tổng: $4.331.514 (TB ~$1.117/lệnh, đỉnh $9.000).</li>
        </ArticleList>
      </ArticleCard>

      <ArticleCard className="p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-serif font-semibold text-sm text-foreground">Top 5 mã theo bảng tỷ trọng</span>
          <Badge variant="secondary">86,3%</Badge>
        </div>
        <ArticleList spacing="tight">
          <li>BTC: $4,7B (31,2%, 10x / $1M).</li>
          <li>ETH: $2,5B (16,4%, 10x / $1M).</li>
          <li>XYZ100: $2,4B (15,9%, 10x / $1M).</li>
          <li>GOLD: $1,7B (11,5%, 10x / $1M).</li>
          <li>CL: $1,7B (11,3%, 5x / $500K).</li>
        </ArticleList>
        <p className="text-[11px] text-muted-foreground">
          Tính theo bảng tỷ trọng từng mã, không chia trên tổng $23,99B toàn kỳ.
        </p>
      </ArticleCard>
    </div>
  );
}

export function HypernovaSimulator() {
  const [selectedTier, setSelectedTier] = useState<TierKey>("low");
  const [selectedSize, setSelectedSize] = useState<SizeKey>(50000);
  const [split90, setSplit90] = useState<boolean>(false);
  const [novaDiscount, setNovaDiscount] = useState<(typeof NOVA_DISCOUNTS)[number]>(0);

  const spec = TIER_SPEC[selectedTier];
  const baseFee = FEE_SCHEDULE[selectedSize][selectedTier];
  const addOnCost = split90 ? baseFee * 0.15 : 0;
  const grossFee = baseFee + addOnCost;
  const finalFee = grossFee * (1 - novaDiscount / 100);

  const profitTargetUsd = (selectedSize * spec.targetPct) / 100;
  const maxDdUsd = (selectedSize * spec.maxDdPct) / 100;
  const dailyDdUsd = (selectedSize * spec.dailyPct) / 100;
  const staticFloorUsd = selectedSize - maxDdUsd;
  const dailyFloorDay1Usd = selectedSize - dailyDdUsd;
  const pressureRatio = spec.targetPct / spec.maxDdPct;
  const costPer100Dd = (finalFee / maxDdUsd) * 100;

  const splitRate = split90 ? 0.9 : 0.8;
  const sampleTenPctGross = selectedSize * 0.1;
  const sampleNetPayout = sampleTenPctGross * splitRate;
  const effectiveAddOnExtra = baseFee * 0.15 * (1 - novaDiscount / 100);
  const addOnBreakEvenGrossProfit = effectiveAddOnExtra / 0.1;
  const addOnBreakEvenPct = (addOnBreakEvenGrossProfit / selectedSize) * 100;

  return (
    <ArticleCard variant="indigo" className="p-4 sm:p-5 space-y-5 my-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <div className="font-serif font-semibold text-base text-foreground">
            Mô phỏng Assessment Hypernova (Rulebook v1.6)
          </div>
          <p className="text-xs text-muted-foreground">
            Add-on 90/10 chỉ áp dụng cho Tight, Low và Medium (không áp High Risk Edition).
          </p>
        </div>
        <Badge variant="info">1-STEP, STATIC DD</Badge>
      </div>

      <div className="space-y-3">
        <div>
          <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
            1. Hạng rủi ro
          </div>
          <div className="flex flex-wrap gap-2">
            {(["tight", "low", "medium"] as const).map((tier) => (
              <Button
                key={tier}
                size="sm"
                variant={selectedTier === tier ? "default" : "outline"}
                onClick={() => setSelectedTier(tier)}
              >
                {TIER_SPEC[tier].name}
              </Button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
            2. Quy mô tài khoản
          </div>
          <div className="flex flex-wrap gap-2">
            {ACCOUNT_SIZES.map((sz) => (
              <Button
                key={sz}
                size="sm"
                variant={selectedSize === sz ? "default" : "outline"}
                onClick={() => setSelectedSize(sz)}
              >
                {formatUsd(sz)}
              </Button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
              3. Tỷ lệ chia lời
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={!split90 ? "default" : "outline"}
                onClick={() => setSplit90(false)}
              >
                80/20 mặc định (+0%)
              </Button>
              <Button
                size="sm"
                variant={split90 ? "default" : "outline"}
                onClick={() => setSplit90(true)}
              >
                90/10 add-on (+15%)
              </Button>
            </div>
          </div>

          <div>
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
              4. Giảm giá Nova Score
            </div>
            <div className="flex flex-wrap gap-1.5">
              {NOVA_DISCOUNTS.map((disc) => (
                <Button
                  key={disc}
                  size="sm"
                  variant={novaDiscount === disc ? "default" : "outline"}
                  onClick={() => setNovaDiscount(disc)}
                >
                  {disc === 0 ? "0%" : `-${disc}%`}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
        <div className="rounded-lg border border-border bg-card p-3 space-y-1">
          <div className="text-[11px] font-mono uppercase text-muted-foreground">Phí thực trả (USDC)</div>
          <div className="font-mono text-lg font-semibold text-primary tabular-nums">{formatUsd(finalFee, 2)}</div>
          <div className="text-[11px] text-muted-foreground">
            Gốc {formatUsd(baseFee)}, ${costPer100Dd.toFixed(2)}/$100 DD
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-3 space-y-1">
          <div className="text-[11px] font-mono uppercase text-muted-foreground">Mục tiêu ({spec.targetPct}%)</div>
          <div className="font-mono text-lg font-semibold text-bull tabular-nums">+{formatUsd(profitTargetUsd)}</div>
          <div className="text-[11px] text-muted-foreground">
            Áp lực {pressureRatio.toFixed(2)}x, Pass {spec.passRate}
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-3 space-y-1">
          <div className="text-[11px] font-mono uppercase text-muted-foreground">Static Max DD ({spec.maxDdPct}%)</div>
          <div className="font-mono text-lg font-semibold text-destructive tabular-nums">{formatUsd(staticFloorUsd)}</div>
          <div className="text-[11px] text-muted-foreground">Đệm -{formatUsd(maxDdUsd)} cố định</div>
        </div>

        <div className="rounded-lg border border-border bg-card p-3 space-y-1">
          <div className="text-[11px] font-mono uppercase text-muted-foreground">Daily ngày 1 ({spec.dailyPct}%)</div>
          <div className="font-mono text-lg font-semibold text-warn tabular-nums">{formatUsd(dailyFloorDay1Usd)}</div>
          <div className="text-[11px] text-muted-foreground">Đệm -{formatUsd(dailyDdUsd)}, reset 07:00 VN</div>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-muted/40 p-3.5 text-xs sm:text-sm text-muted-foreground space-y-1">
        <div>
          Khi lên Funded và lãi +10% (+{formatUsd(sampleTenPctGross)}), bạn thực nhận{" "}
          <span className="font-mono font-semibold text-bull">{formatUsd(sampleNetPayout)}</span> USDC (tỷ lệ {split90 ? "90%" : "80%"}), gấp{" "}
          <span className="font-mono font-semibold text-foreground">{(sampleNetPayout / Math.max(finalFee, 1)).toFixed(1)}x</span> phí đã trả.
        </div>
        <div>
          Để hòa vốn phần add-on 90/10 (+15%, tức {formatUsd(effectiveAddOnExtra, 2)} sau giảm giá), bạn cần rút tổng{" "}
          <span className="font-mono font-semibold text-primary">
            {formatUsd(addOnBreakEvenGrossProfit)} lãi gộp ({addOnBreakEvenPct.toFixed(2)}% vốn)
          </span>{" "}
          trên Funded, tương đương 1,5x phí cơ bản sau giảm giá.
        </div>
      </div>
    </ArticleCard>
  );
}

export function HypernovaDrawdownCardsGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
      <ArticleCard variant="amber" className="p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-serif font-semibold text-sm text-foreground">Max Daily Loss (3% / 4% / 5%)</span>
          <Badge variant="warning">00:00 UTC</Badge>
        </div>
        <div className="font-mono text-xs bg-muted/60 rounded px-2.5 py-2 text-foreground">
          Daily Limit = Balance 00:00 UTC × (1 − Daily %)
        </div>
        <ArticleList spacing="tight" className="text-xs sm:text-[0.86em]">
          <li>Chốt theo Balance 00:00 UTC (07:00 VN), không dùng <code>max(Balance, Equity)</code>.</li>
          <li>Quét theo Equity thả nổi. Chạm vạch là hệ thống khóa ngay.</li>
          <li>Rút tiền tự hạ sàn Daily tương ứng, không tính là lỗ ngày.</li>
        </ArticleList>
      </ArticleCard>

      <ArticleCard variant="emerald" className="p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-serif font-semibold text-sm text-foreground">Max Drawdown (3% / 6% / 7% / 8%)</span>
          <Badge variant="success">STATIC</Badge>
        </div>
        <div className="font-mono text-xs bg-muted/60 rounded px-2.5 py-2 text-foreground">
          Max DD Limit = Starting Balance × (1 − DD %)
        </div>
        <ArticleList spacing="tight" className="text-xs sm:text-[0.86em]">
          <li><code>TradingAccounts</code> khóa sàn lúc mở, không trượt theo lãi.</li>
          <li>$50K Low giữ sàn $47.000 mãi. Lên $56K rút $6K vẫn đệm $3K.</li>
          <li>Cảnh báo ở 90%, nhưng đòn bẩy 10x vẫn có thể xuyên sàn.</li>
        </ArticleList>
      </ArticleCard>
    </div>
  );
}

export function HypernovaPayoutConditionsGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 my-3">
      <ArticleCard className="p-4 space-y-1">
        <div className="font-serif font-semibold text-sm text-foreground">Flat hoàn toàn trước khi bấm rút</div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Đảm bảo không còn vị thế mở, lệnh Limit hay Stop chờ, TWAP hoặc Pair Trade đang chạy. Bạn có thể bấm nút Clear Blockers trên trang Payouts để dọn nhanh.
        </p>
      </ArticleCard>
      <ArticleCard className="p-4 space-y-1">
        <div className="font-serif font-semibold text-sm text-foreground">KYC Sumsub và ký hợp đồng Funded</div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Lúc mua gói thi chưa cần KYC. Nhưng khi lên Funded, bạn phải duyệt Sumsub (từ 18 tuổi, cần hộ chiếu/CCCD/GPLX và selfie) rồi ký Funded Trader Agreement bằng ví.
        </p>
      </ArticleCard>
      <ArticleCard className="p-4 space-y-1">
        <div className="font-serif font-semibold text-sm text-foreground">1 lệnh round-trip giữa hai lần rút</div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Sau mỗi lần rút tiền thành công, bạn phải mở và đóng ít nhất 1 lệnh khứ hồi thì chu kỳ thanh toán tiếp theo mới được mở lại.
        </p>
      </ArticleCard>
      <ArticleCard className="p-4 space-y-1">
        <div className="font-serif font-semibold text-sm text-foreground">Trần Private Beta: $10.000 gộp / ngày UTC</div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Trần này cộng gộp trên mọi tài khoản Funded của cùng một người và reset lúc 00:00 UTC. Lệnh rút thực nhận lớn nhất từng ghi nhận là $9.000 ($10.000 gộp nhân 90%).
        </p>
      </ArticleCard>
    </div>
  );
}

export function HypernovaMarketFeaturesGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-4">
      <ArticleCard variant="blue" className="p-4 space-y-1">
        <div className="font-serif font-semibold text-sm text-foreground">Tăng phí từ 04/12/2026</div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Phí Crypto tăng từ 0,01%/0,04% lên 0,015%/0,045%. Nhóm TradFi nâng Maker từ 0% lên 0,005%, còn Taker ở mức 0,03% cho cổ phiếu và 0,01% cho FX, Vàng và Indices. Lệnh Market, Stop, TP và SL đều chịu Taker tính trên giá khớp thực tế.
        </p>
      </ArticleCard>
      <ArticleCard variant="indigo" className="p-4 space-y-1">
        <div className="font-serif font-semibold text-sm text-foreground">Funding theo giờ UTC</div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Quỹ không chia nhỏ phí funding theo phút. Bạn giữ lệnh qua mốc tròn giờ UTC là trả trọn kỳ Hyperliquid (mở 10:59 qua 11:00 vẫn mất đủ phí); đóng trước mốc tròn giờ thì miễn phí.
        </p>
      </ArticleCard>
      <ArticleCard variant="emerald" className="p-4 space-y-1">
        <div className="font-serif font-semibold text-sm text-foreground">Lệnh nâng cao &amp; API v1</div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Nền tảng có sẵn lệnh Scale (tối đa 20 lệnh limit), TWAP (1 phút đến 24 giờ), Chase Limit và Pair Trading. Cổng REST API <code>hypernova.xyz/api/v1</code> đang chạy thử nghiệm, cho tạo tối đa 5 khóa <code>hn_live_</code>.
        </p>
      </ArticleCard>
    </div>
  );
}

export function HypernovaRulesCompareGrid() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 my-3">
      <ArticleCard variant="emerald" className="p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-serif font-semibold text-sm text-foreground">10 rào cản đã dỡ bỏ (Mục 13)</span>
          <Badge variant="success">ĐƯỢC PHÉP</Badge>
        </div>
        <ArticleList spacing="tight" className="text-xs sm:text-[0.86em]">
          <li>Không Consistency Rule.</li>
          <li>Không ngày giao dịch tối thiểu.</li>
          <li>Không giới hạn thời gian thi/Funded.</li>
          <li>Không Profit Cap (trừ trần rút beta $10K/N).</li>
          <li>Trade tin vĩ mô 24/7.</li>
          <li>Giữ lệnh qua cuối tuần.</li>
          <li>Không bắt buộc Stop Loss.</li>
          <li>Không giới hạn rủi ro mỗi lệnh (chỉ bị chặn bởi margin và trần vị thế).</li>
          <li>Hedge Mode trong cùng 1 tài khoản (scalping/swing/grid).</li>
          <li>Bot tự viết và Hypernova API.</li>
        </ArticleList>
      </ArticleCard>

      <ArticleCard variant="red" className="p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-serif font-semibold text-sm text-foreground">9 điều cấm vĩnh viễn (Mục 14)</span>
          <Badge variant="destructive">CẤM</Badge>
        </div>
        <ArticleList ordered spacing="tight" className="text-xs sm:text-[0.86em]">
          <li>Hedging đa tài khoản cùng mã hoặc mã tương quan (v1.5–v1.6).</li>
          <li>Copy trade, nhóm tín hiệu, EA &ldquo;vượt quỹ&rdquo;.</li>
          <li>Dùng chung tài khoản hoặc trùng IP chưa duyệt.</li>
          <li>Lợi dụng lỗi, độ trễ hoặc giá sai.</li>
          <li>Gian lận danh tính lách trần $300K / $10K/N.</li>
          <li>Giao dịch nội gián, front-running.</li>
          <li>Đổi hẳn chiến lược khi lên Funded (vùng xám).</li>
          <li>Chiến lược không lặp lại ngoài thị trường thật (vùng xám).</li>
          <li>Hành vi hại pháp lý hoặc đối tác thanh khoản.</li>
        </ArticleList>
      </ArticleCard>
    </div>
  );
}

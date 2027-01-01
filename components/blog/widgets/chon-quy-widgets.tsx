"use client";

import { useState } from "react";
import { AwardIcon, CalculatorIcon, TrendingUpIcon, WalletIcon } from "lucide-react";
import { ArticleCard, ArticleList } from "@/components/blog/blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";

type BudgetBand = "under40" | "mid45to100" | "scale150to250";
type MarketPref = "cfd" | "crypto";
type StylePref = "safe" | "cheap" | "fast";

interface PackageRecommendation {
  rank: string;
  firm: string;
  planName: string;
  accountSize: number;
  feeUsd: number;
  feeVndApprox: string;
  maxDdPct: number;
  maxDdType: string;
  dailyDdPct: number;
  splitPct: number;
  minPayoutUsd: number;
  resetVn: string;
  whyFit: string;
  watchOut: string;
}

const RECOMMENDATIONS: Record<
  `${BudgetBand}_${MarketPref}_${StylePref}`,
  [PackageRecommendation, PackageRecommendation]
> = {
  under40_cfd_safe: [
    {
      rank: "Ưu tiên 1",
      firm: "The5ers",
      planName: "High Stakes Classic $5K (2-Step 8%/5%)",
      accountSize: 5000,
      feeUsd: 39,
      feeVndApprox: "~1,0 triệu VNĐ",
      maxDdPct: 10,
      maxDdType: "Static ($500)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 150,
      resetVn: "05:00 sáng VN (mùa đông)",
      whyFit: "Không luật consistency, 10% Static DD ($500) dễ thở cho vốn nhỏ, Trustpilot 4,8/5, hoàn phí khi lên Pro.",
      watchOut: "Cần 3 ngày lãi >=0,5%/phase, cấm đặt/khớp lệnh ±2 phút quanh tin đỏ, min rút $150 (3,5% phí rút).",
    },
    {
      rank: "Ưu tiên 2",
      firm: "The5ers",
      planName: "High Stakes New $5K (2-Step 10%/5%)",
      accountSize: 5000,
      feeUsd: 35,
      feeVndApprox: "~900K VNĐ",
      maxDdPct: 10,
      maxDdType: "Static ($500)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 150,
      resetVn: "05:00 sáng VN (mùa đông)",
      whyFit: "Tiết kiệm thêm $4 so với Classic, vẫn giữ 10% Static DD ($500) và uy tín payout cao.",
      watchOut: "Vòng 1 phải kéo tới 10% thay vì 8% (thêm 2% mục tiêu chỉ để bớt $4), nên Classic $39 vẫn đáng hơn.",
    },
  ],
  under40_cfd_cheap: [
    {
      rank: "Ưu tiên 1",
      firm: "Maven Trading",
      planName: "2-Step Standard $5K (8%/5%)",
      accountSize: 5000,
      feeUsd: 22,
      feeVndApprox: "~565K VNĐ",
      maxDdPct: 8,
      maxDdType: "Static ($400)",
      dailyDdPct: 4,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Chi phí hiệu dụng rẻ nhất ngành CFD ($5,50/$100 Static DD), không consistency ở 2-Step thường, min rút $20 mỗi 10 ngày làm việc.",
      watchOut: "Tránh tin đỏ ±2 phút trên tài khoản funded (kể cả lệnh chạm SL/TP tự động) và giữ >=50% lệnh trên 60 giây.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "The5ers",
      planName: "High Stakes New $2,5K (2-Step 10%/5%)",
      accountSize: 2500,
      feeUsd: 19,
      feeVndApprox: "~490K VNĐ",
      maxDdPct: 10,
      maxDdType: "Static ($250)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 150,
      resetVn: "05:00 sáng VN (mùa đông)",
      whyFit: "Phí dưới 500K VNĐ để làm quen quy trình quỹ Tier 1 trước khi nâng lên $5K–$10K.",
      watchOut: "Min rút $150 tương đương 7,5% lãi gộp trên $2,5K mới đủ 1 lượt rút, hợp luyện tay hơn rút đều.",
    },
  ],
  under40_cfd_fast: [
    {
      rank: "Ưu tiên 1",
      firm: "E8 Markets",
      planName: "E8 Pro 1-Phase $5K (8% Target)",
      accountSize: 5000,
      feeUsd: 32,
      feeVndApprox: "~820K VNĐ",
      maxDdPct: 8,
      maxDdType: "Static ($400, khóa sau Payout 1)",
      dailyDdPct: 2.5,
      splitPct: 80,
      minPayoutUsd: 100,
      resetVn: "05:00 sáng VN (mùa đông)",
      whyFit: "1 vòng thi 8% với Static DD 8% giá $32, không Best Day Rule và rút hằng ngày khi có lãi.",
      watchOut: "Daily DD hẹp (2,5% = $125), xóa lãi vượt 2%/ngày, rút 50% (giữ 50% buffer), Trustpilot E8 đang bị ẩn điểm.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "Maven Trading",
      planName: "1-Step Standard $5K (8% Target)",
      accountSize: 5000,
      feeUsd: 19,
      feeVndApprox: "~490K VNĐ",
      maxDdPct: 5,
      maxDdType: "Trailing ($250)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "1 vòng giá $19, min rút $20; hợp trader scalping quen đánh 1 pha ngắn.",
      watchOut: "5% Trailing theo đỉnh equity dễ quét cháy khi lãi quay đầu; đa số người mới nên thêm $3 lấy 2-Step Static.",
    },
  ],
  under40_crypto_safe: [
    {
      rank: "Ưu tiên 1",
      firm: "Breakout Prop",
      planName: "1-Step Pro $5K (12% Target, 5% Static)",
      accountSize: 5000,
      feeUsd: 33,
      feeVndApprox: "~850K VNĐ",
      maxDdPct: 5,
      maxDdType: "Static ($250)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 50,
      resetVn: "07:30 sáng VN (00:30 UTC)",
      whyFit: "Hậu thuẫn Kraken, không ngày tối thiểu, không consistency, rút USDC 24/7. An toàn hơn gói Turbo $20 (3% DD).",
      watchOut: "Thêm $12 ($45) lên Breakout Classic sẽ có 6% Static DD và mục tiêu hạ từ 12% xuống 10%.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "HyroTrader",
      planName: "Hyro Core 1-Step $2,5K (10% Target)",
      accountSize: 2500,
      feeUsd: 9,
      feeVndApprox: "~230K VNĐ",
      maxDdPct: 5,
      maxDdType: "Static ($125)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 25,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Vé vào rẻ nhất nhóm Crypto ($9), chạy trên Bybit/BloFin thật, có dùng thử miễn phí 7 ngày.",
      watchOut: "Bắt buộc đặt SL mọi lệnh, có luật 40%/ngày ở vòng thi và không hoàn phí $9.",
    },
  ],
  under40_crypto_cheap: [
    {
      rank: "Ưu tiên 1",
      firm: "HyroTrader",
      planName: "Hyro Core 1-Step $2,5K (10% Target)",
      accountSize: 2500,
      feeUsd: 9,
      feeVndApprox: "~230K VNĐ",
      maxDdPct: 5,
      maxDdType: "Static ($125)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 25,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Chỉ 230K VNĐ cho tài khoản Crypto Perps nghiêm túc, min rút $25 phần trader về ví USDT/USDC trong 24h.",
      watchOut: "Đệm lỗ tối đa chỉ $125 (lỗ ngày $75), cần chia rủi ro nhỏ (~$12/lệnh) để chịu râu nến BTC.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "Breakout Prop",
      planName: "1-Step Turbo $5K (9% Target, 3% Static)",
      accountSize: 5000,
      feeUsd: 20,
      feeVndApprox: "~515K VNĐ",
      maxDdPct: 3,
      maxDdType: "Static ($150)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 50,
      resetVn: "07:30 sáng VN (00:30 UTC)",
      whyFit: "Chỉ $20, không consistency, không min days, rút USDC 24/7 trên hạ tầng Kraken.",
      watchOut: "Tỷ lệ Target/DD = 3,0x (kiếm 9%, chỉ sai tối đa 3% = $150), không hợp người mới.",
    },
  ],
  under40_crypto_fast: [
    {
      rank: "Ưu tiên 1",
      firm: "Breakout Prop",
      planName: "1-Step Pro $5K (0 Min Days, USDC 24/7)",
      accountSize: 5000,
      feeUsd: 33,
      feeVndApprox: "~850K VNĐ",
      maxDdPct: 5,
      maxDdType: "Static ($250)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 50,
      resetVn: "07:30 sáng VN (00:30 UTC)",
      whyFit: "Đánh 1 pha có thể pass ngay trong ngày nếu đúng sóng, không consistency, rút theo yêu cầu 24/7.",
      watchOut: "Lỗ ngày 3% ($150) tính cả lệnh đang mở lúc 00:30 UTC, tránh giữ lệnh quá khổ qua giờ đóng nến.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "Propr",
      planName: "Turbo 1-Step $5K (Hyperliquid On-chain)",
      accountSize: 5000,
      feeUsd: 25,
      feeVndApprox: "~645K VNĐ",
      maxDdPct: 3,
      maxDdType: "Static ($150)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Hỗ trợ API/Bot Python/JS, rút USDC on-chain trung vị 2h58m, min rút chỉ $20.",
      watchOut: "Đệm DD chỉ 3% ($150); pass rate toàn nền tảng Propr ~14,05%, nên cân nhắc Classic $60 (6% DD).",
    },
  ],
  mid45to100_cfd_safe: [
    {
      rank: "Ưu tiên 1",
      firm: "FTMO",
      planName: "2-Step Standard $10K (10%/5%)",
      accountSize: 10000,
      feeUsd: 89,
      feeVndApprox: "~1,6–2,3 tr VNĐ (tùy sale)",
      maxDdPct: 10,
      maxDdType: "Static ($1.000)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "06:00 sáng VN (mùa đông)",
      whyFit: "Lựa chọn ổn định nhất cho đường dài: 11 năm payout, phí rút $0, min rút $20, lỗ ngày $500 cố định dễ tính lot Vàng.",
      watchOut: "Cần tối thiểu 4 ngày giao dịch mỗi vòng; Standard Funded né tin đỏ ±2 phút (Swing được miễn nhưng đòn bẩy 1:30).",
    },
    {
      rank: "Ưu tiên 2",
      firm: "The5ers",
      planName: "High Stakes Classic $10K (2-Step 8%/5%)",
      accountSize: 10000,
      feeUsd: 78,
      feeVndApprox: "~1,8–2,0 tr VNĐ",
      maxDdPct: 10,
      maxDdType: "Static ($1.000)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 150,
      resetVn: "05:00 sáng VN (mùa đông)",
      whyFit: "Rẻ hơn FTMO niêm yết, vòng 1 nhẹ hơn (8% thay vì 10%), chia lãi tăng dần tới 100%, scaling rộng.",
      watchOut: "Cần 3 ngày lãi >=0,5% và phí rút 3,5% nếu rút tiền mặt/crypto thay vì Hub Credits.",
    },
  ],
  mid45to100_cfd_cheap: [
    {
      rank: "Ưu tiên 1",
      firm: "Maven Trading",
      planName: "2-Step Standard $10K (8%/5%)",
      accountSize: 10000,
      feeUsd: 44,
      feeVndApprox: "~1,13 triệu VNĐ",
      maxDdPct: 8,
      maxDdType: "Static ($800)",
      dailyDdPct: 4,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Giá $44 cho cỡ $10K Static DD $800; lãi đều 4%/tháng rút $320 net (~8 tr VNĐ), hoàn phí ở lần rút thứ 3.",
      watchOut: "Lỗ ngày 4% ($400) chặt hơn FTMO/The5ers ($500); tuân thủ cửa sổ tin đỏ ±2 phút và giữ >=60 giây.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "The5ers",
      planName: "High Stakes Classic $10K (hoặc 2 gói $5K)",
      accountSize: 10000,
      feeUsd: 78,
      feeVndApprox: "~1,8–2,0 tr VNĐ",
      maxDdPct: 10,
      maxDdType: "Static ($1.000)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 150,
      resetVn: "05:00 sáng VN (mùa đông)",
      whyFit: "Thêm $34 so với Maven đổi lấy thêm $200 đệm Static DD, thêm $100 lỗ ngày và uy tín payout cao hơn.",
      watchOut: "Min rút $150 nên trên $10K cần đạt ~1,9% lãi gộp (chính xác 1,875%) mới đủ 1 lượt rút.",
    },
  ],
  mid45to100_cfd_fast: [
    {
      rank: "Ưu tiên 1",
      firm: "FTMO",
      planName: "1-Step $10K (10% Target, 90% Split)",
      accountSize: 10000,
      feeUsd: 79,
      feeVndApprox: "~1,45–2,0 tr VNĐ",
      maxDdPct: 10,
      maxDdType: "EOD Trailing ($1.000)",
      dailyDdPct: 3,
      splitPct: 90,
      minPayoutUsd: 20,
      resetVn: "06:00 sáng VN (mùa đông)",
      whyFit: "Thi 1 vòng, không yêu cầu ngày tối thiểu, chia thẳng 90% và hưởng độ tin cậy chi trả của FTMO.",
      watchOut: "Có 50% consistency và 10% EOD Trailing không khóa ở vốn gốc (rút sạch lãi có thể kéo sàn sát balance).",
    },
    {
      rank: "Ưu tiên 2",
      firm: "Hola Prime",
      planName: "2-Step Prime $5K (Rút 1 giờ, Tin tức tự do)",
      accountSize: 5000,
      feeUsd: 55,
      feeVndApprox: "~1,4 triệu VNĐ",
      maxDdPct: 10,
      maxDdType: "Static ($500)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 50,
      resetVn: "05:00 sáng VN (17:00 EST)",
      whyFit: "Xử lý payout trong 1 giờ, dòng Prime cho trade tin đỏ cả vòng thi lẫn funded, Trustpilot 4,5/5.",
      watchOut: "Tránh chọn On-Demand (dính consistency 20%–40%); rút nhiều lần mất phí xử lý ~2,5%.",
    },
  ],
  mid45to100_crypto_safe: [
    {
      rank: "Ưu tiên 1",
      firm: "Breakout Prop",
      planName: "1-Step Classic $10K (10% Target, 6% Static)",
      accountSize: 10000,
      feeUsd: 85,
      feeVndApprox: "~2,2 triệu VNĐ",
      maxDdPct: 6,
      maxDdType: "Static ($600)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 50,
      resetVn: "07:30 sáng VN (00:30 UTC)",
      whyFit: "Cân bằng nhất ở $10K Crypto: Kraken hậu thuẫn, 1 vòng 10%, 6% Static DD, 0 min days, 0 consistency, rút USDC 24/7.",
      watchOut: "Daily loss 3% ($300) đo cả floating PnL lúc 00:30 UTC; giữ rủi ro mỗi lệnh ở mức 0,5% ($50).",
    },
    {
      rank: "Ưu tiên 2",
      firm: "HyroTrader",
      planName: "One-Step $5K (10% Target, 8% Static)",
      accountSize: 5000,
      feeUsd: 69,
      feeVndApprox: "~1,78 triệu VNĐ",
      maxDdPct: 8,
      maxDdType: "Static ($400)",
      dailyDdPct: 4,
      splitPct: 80,
      minPayoutUsd: 25,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Tỷ lệ Target/DD rộng nhất nhánh Crypto (1,25x), nối API Bybit/BloFin và hoàn phí $69 ở lần rút đầu.",
      watchOut: "Bắt buộc đặt SL, Eval giới hạn 40%/ngày (tối đa 4%/ngày tính vào target), trần mỗi lần rút là 5% vốn gốc ($250).",
    },
  ],
  mid45to100_crypto_cheap: [
    {
      rank: "Ưu tiên 1",
      firm: "Breakout Prop",
      planName: "1-Step Classic $5K (10% Target, 6% Static)",
      accountSize: 5000,
      feeUsd: 45,
      feeVndApprox: "~1,16 triệu VNĐ",
      maxDdPct: 6,
      maxDdType: "Static ($300)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 50,
      resetVn: "07:30 sáng VN (00:30 UTC)",
      whyFit: "Rẻ hơn Propr Classic $15 trên cùng cấu hình 10%/6% Static, không ràng buộc số ngày hay consistency.",
      watchOut: "Nâng lên 90% profit split phải mua add-on lúc thanh toán; nên giữ mặc định 80% để tiết kiệm.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "HyroTrader",
      planName: "Two-Step $5K (10%/5%, 10% Static)",
      accountSize: 5000,
      feeUsd: 59,
      feeVndApprox: "~1,52 triệu VNĐ",
      maxDdPct: 10,
      maxDdType: "Static ($500)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 25,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Đệm lỗ ngang quỹ CFD chuẩn (10% Static / 5% Daily) trên 700+ cặp USDT perp và hoàn lại $59 khi rút lần 1.",
      watchOut: "Cần 4 ngày trade tối thiểu mỗi vòng và không được mở lệnh thiếu SL.",
    },
  ],
  mid45to100_crypto_fast: [
    {
      rank: "Ưu tiên 1",
      firm: "Propr",
      planName: "Classic 1-Step $5K (Hyperliquid + API)",
      accountSize: 5000,
      feeUsd: 60,
      feeVndApprox: "~1,55 triệu VNĐ",
      maxDdPct: 6,
      maxDdType: "Static ($300)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Rút USDC on-chain trung vị 2h58m, tra được tx hash công khai, đánh cả Vàng/FX/Crypto 24/7 trên Hyperliquid, hỗ trợ Bot/API.",
      watchOut: "Cơ chế Full Profit Sweep quét toàn bộ lãi vượt vốn gốc mỗi lần rút và giới hạn tối đa 6 lệnh mở.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "Breakout Prop",
      planName: "1-Step Classic $10K (0 Min Days, USDC 24/7)",
      accountSize: 10000,
      feeUsd: 85,
      feeVndApprox: "~2,2 triệu VNĐ",
      maxDdPct: 6,
      maxDdType: "Static ($600)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 50,
      resetVn: "07:30 sáng VN (00:30 UTC)",
      whyFit: "Phí/vốn tốt hơn Propr ở cỡ $10K, thanh khoản gắn Kraken, rút bất cứ khi nào đạt $50 net.",
      watchOut: "Không hỗ trợ chạy bot API tự do như Propr.",
    },
  ],
  scale150to250_cfd_safe: [
    {
      rank: "Ưu tiên 1",
      firm: "The5ers",
      planName: "High Stakes Classic $25K (2-Step 8%/5%)",
      accountSize: 25000,
      feeUsd: 195,
      feeVndApprox: "~4,5–5,0 tr VNĐ (sale $176)",
      maxDdPct: 10,
      maxDdType: "Static ($2.500)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 150,
      resetVn: "05:00 sáng VN (mùa đông)",
      whyFit: "Lỗ ngày $1.250 chịu tốt biên độ XAUUSD (~$108/ngày); lãi 3%/tháng rút $600 net (~15 tr VNĐ).",
      watchOut: "Nên chia thành 2 tài khoản $10K khác quỹ nếu chưa từng rút payout trên $5K–$10K.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "FTMO",
      planName: "2-Step Standard $25K (10%/5%)",
      accountSize: 25000,
      feeUsd: 250,
      feeVndApprox: "~5,1–6,4 tr VNĐ (sale $199)",
      maxDdPct: 10,
      maxDdType: "Static ($2.500)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "06:00 sáng VN (mùa đông)",
      whyFit: "Rủi ro đối tác thấp nhất khi dòng tiền lên $500–$1.000/tháng; phí rút $0 giữ trọn phần chia.",
      watchOut: "Chờ đợt sale chính hãng (~$199) thay vì mua giá gốc $250 nếu chưa gấp.",
    },
  ],
  scale150to250_cfd_cheap: [
    {
      rank: "Ưu tiên 1",
      firm: "FTMO + The5ers",
      planName: "Combo: FTMO $10K ($89) + The5ers $10K ($78)",
      accountSize: 20000,
      feeUsd: 167,
      feeVndApprox: "~4,3 triệu VNĐ",
      maxDdPct: 10,
      maxDdType: "Static ($2.000 tổng)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "05:00 (5ers) & 06:00 (FTMO)",
      whyFit: "Rẻ hơn 1 gói $25K đơn lẻ, giảm 50% rủi ro đối tác và luân phiên chờ payout thuận tiện.",
      watchOut: "Không đánh lệnh đối ứng (reverse hedging) giữa hai tài khoản và nhớ lệch 1 giờ reset sáng VN.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "Maven Trading",
      planName: "2-Step Standard $25K (hoặc 2× $10K = $88)",
      accountSize: 20000,
      feeUsd: 88,
      feeVndApprox: "~2,26 triệu VNĐ",
      maxDdPct: 8,
      maxDdType: "Static ($1.600 tổng)",
      dailyDdPct: 4,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Giữ sẵn vốn dự phòng thi lại nếu gặp chuỗi thua ngoài ý muốn.",
      watchOut: "Luôn chừa ít nhất 50% ngân sách làm quỹ dự phòng thay vì dồn hết vào 1 lượt thi.",
    },
  ],
  scale150to250_cfd_fast: [
    {
      rank: "Ưu tiên 1",
      firm: "FTMO",
      planName: "1-Step $25K (10% Target, 90% Split)",
      accountSize: 25000,
      feeUsd: 199,
      feeVndApprox: "~4,1–5,1 tr VNĐ (sale $159)",
      maxDdPct: 10,
      maxDdType: "EOD Trailing ($2.500)",
      dailyDdPct: 3,
      splitPct: 90,
      minPayoutUsd: 20,
      resetVn: "06:00 sáng VN (mùa đông)",
      whyFit: "Chia 90% ngay từ payout đầu, không ngày tối thiểu, đáng cân nhắc trong đợt sale $159.",
      watchOut: "Có 50% consistency và sàn EOD Trailing không khóa ở vốn gốc; luôn chừa 3%–4% đệm khi rút.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "E8 Markets",
      planName: "E8 Pro $25K ($148) hoặc E8 One $25K ($188)",
      accountSize: 25000,
      feeUsd: 148,
      feeVndApprox: "~3,8 triệu VNĐ",
      maxDdPct: 8,
      maxDdType: "Static ($2.000, khóa sau Payout 1)",
      dailyDdPct: 2.5,
      splitPct: 80,
      minPayoutUsd: 100,
      resetVn: "05:00 sáng VN (mùa đông)",
      whyFit: "1 vòng $25K dưới $150, duyệt rút trung vị 11h qua Rise/WorkMarket.",
      watchOut: "Cân nhắc cờ cảnh báo Trustpilot 12/2026, lỗ ngày 2,5% ($625) và xóa lãi vượt 2%/ngày của E8 Pro.",
    },
  ],
  scale150to250_crypto_safe: [
    {
      rank: "Ưu tiên 1",
      firm: "HyroTrader",
      planName: "Two-Step $25K ($249) hoặc One-Step $10K",
      accountSize: 25000,
      feeUsd: 249,
      feeVndApprox: "~6,4 triệu VNĐ",
      maxDdPct: 10,
      maxDdType: "Static ($2.500)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 25,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "10% Static ($2.500) trên Bybit/BloFin chịu biến động BTC/ETH tốt và hoàn lại $249 ở lần rút đầu.",
      watchOut: "Trần mỗi lượt rút 5% vốn gốc ($1.250), muốn rút hơn phải chia nhiều đợt.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "Breakout Prop",
      planName: "1-Step Classic $25K (6% Static, Kraken)",
      accountSize: 25000,
      feeUsd: 215,
      feeVndApprox: "~5,5 triệu VNĐ",
      maxDdPct: 6,
      maxDdType: "Static ($1.500)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 50,
      resetVn: "07:30 sáng VN (00:30 UTC)",
      whyFit: "Không consistency, không trần rút theo % mỗi lượt, rút USDC 24/7 theo nhu cầu.",
      watchOut: "Lỗ ngày 3% ($750) đo theo equity mở; nên hạ rủi ro còn 0,4%/lệnh ($100).",
    },
  ],
  scale150to250_crypto_cheap: [
    {
      rank: "Ưu tiên 1",
      firm: "Breakout + Propr",
      planName: "Combo: Breakout Classic $10K ($85) + Propr Classic $10K ($115)",
      accountSize: 20000,
      feeUsd: 200,
      feeVndApprox: "~5,15 triệu VNĐ",
      maxDdPct: 6,
      maxDdType: "Static ($1.200 tổng)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "07:00 (Propr) & 07:30 (Breakout)",
      whyFit: "Phân tán trên 2 hạ tầng độc lập: Kraken + on-chain Hyperliquid có API.",
      watchOut: "Cả hai đều có lỗ ngày 3%; tránh mở nhiều vị thế altcoin tương quan cao cùng lúc.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "Propr",
      planName: "Pro 1-Step $25K ($185, 5% Static)",
      accountSize: 25000,
      feeUsd: 185,
      feeVndApprox: "~4,75 triệu VNĐ",
      maxDdPct: 5,
      maxDdType: "Static ($1.250)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Rẻ hơn Classic $25K ($275) tới $90, giữ đủ quyền API/bot và rút on-chain ~3 giờ.",
      watchOut: "Mục tiêu 12% trên đệm 5% (tỷ lệ 2,40x); chỉ nên chọn khi có backtest dương rõ ràng.",
    },
  ],
  scale150to250_crypto_fast: [
    {
      rank: "Ưu tiên 1",
      firm: "Propr",
      planName: "Classic 1-Step $25K (hoặc $10K + dự phòng)",
      accountSize: 25000,
      feeUsd: 275,
      feeVndApprox: "~7,0 tr VNĐ ($10K ~$2,9 tr)",
      maxDdPct: 6,
      maxDdType: "Static ($1.500)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "1 vòng không min days, đánh cả Crypto lẫn Vàng/Chỉ số 24/7 trên Hyperliquid, USDC về ví trong vài giờ.",
      watchOut: "Full Profit Sweep quét sạch phần lãi dư mỗi lần rút; nên chốt rõ nhịp rút.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "Breakout Prop",
      planName: "1-Step Pro $25K ($160, 5% Static)",
      accountSize: 25000,
      feeUsd: 160,
      feeVndApprox: "~4,1 triệu VNĐ",
      maxDdPct: 5,
      maxDdType: "Static ($1.250)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 50,
      resetVn: "07:30 sáng VN (00:30 UTC)",
      whyFit: "Phí gọn $160, không ngày tối thiểu, không consistency, rút USDC 24/7.",
      watchOut: "Target 12% đòi hỏi giữ kỷ luật R:R >= 2:1 thay vì đánh gấp thếp.",
    },
  ],
};

function formatUsd(n: number): string {
  return `$${n.toLocaleString("en-US")}`;
}

export function ChonQuyAdvisorSimulator() {
  const [budget, setBudget] = useState<BudgetBand>("mid45to100");
  const [market, setMarket] = useState<MarketPref>("cfd");
  const [style, setStyle] = useState<StylePref>("safe");

  const [primaryPick, secondaryPick] = RECOMMENDATIONS[`${budget}_${market}_${style}`];

  const primaryRiskPerTrade = Math.round(primaryPick.accountSize * 0.005);
  const primarySelfDailyCap = Math.round((primaryPick.accountSize * primaryPick.dailyDdPct) / 100 / 2);
  const primaryNet3Pct = Math.round((primaryPick.accountSize * 0.03 * primaryPick.splitPct) / 100);
  const primaryNet5Pct = Math.round((primaryPick.accountSize * 0.05 * primaryPick.splitPct) / 100);
  const primaryCostPer100Dd = (
    primaryPick.feeUsd /
    ((primaryPick.accountSize * primaryPick.maxDdPct) / 100 / 100)
  ).toFixed(2);

  return (
        <ArticleCard className="p-4 sm:p-5 space-y-5 my-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                1. Ngân sách mỗi lần thi
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant={budget === "under40" ? "default" : "outline"}
                  onClick={() => setBudget("under40")}
                >
                  Dưới $40 (&lt;1 tr)
                </Button>
                <Button
                  size="sm"
                  variant={budget === "mid45to100" ? "default" : "outline"}
                  onClick={() => setBudget("mid45to100")}
                >
                  $45–$100 (1,1–2,5 tr)
                </Button>
                <Button
                  size="sm"
                  variant={budget === "scale150to250" ? "default" : "outline"}
                  onClick={() => setBudget("scale150to250")}
                >
                  $150–$250 (3,8–6,4 tr)
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                2. Thị trường ưu tiên
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant={market === "cfd" ? "default" : "outline"}
                  onClick={() => setMarket("cfd")}
                >
                  CFD Vàng / Forex (MT5)
                </Button>
                <Button
                  size="sm"
                  variant={market === "crypto" ? "default" : "outline"}
                  onClick={() => setMarket("crypto")}
                >
                  Crypto Perps 24/7
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                3. Tiêu chí ưu tiên nhất
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant={style === "safe" ? "default" : "outline"}
                  onClick={() => setStyle("safe")}
                >
                  An toàn, ít luật
                </Button>
                <Button
                  size="sm"
                  variant={style === "cheap" ? "default" : "outline"}
                  onClick={() => setStyle("cheap")}
                >
                  Tối ưu phí mềm
                </Button>
                <Button
                  size="sm"
                  variant={style === "fast" ? "default" : "outline"}
                  onClick={() => setStyle("fast")}
                >
                  1 vòng / Rút nhanh
                </Button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-border">
            {[primaryPick, secondaryPick].map((pick, idx) => (
              <div
                key={`${pick.firm}-${pick.planName}`}
                className="rounded-xl border border-border bg-muted/30 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={idx === 0 ? "success" : "info"}>{pick.rank}</Badge>
                  <span className="font-mono text-xs font-semibold text-primary">
                    {formatUsd(pick.feeUsd)} ({pick.feeVndApprox})
                  </span>
                </div>
                <div>
                  <div className="text-xs font-mono text-muted-foreground">{pick.firm}</div>
                  <div className="font-serif text-base font-semibold text-foreground">
                    {pick.planName}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  <div className="rounded-lg border border-border bg-card px-2.5 py-1.5">
                    <span className="text-muted-foreground block text-[11px]">Max Drawdown</span>
                    <span className="font-semibold text-foreground">
                      {pick.maxDdPct}%, {pick.maxDdType}
                    </span>
                  </div>
                  <div className="rounded-lg border border-border bg-card px-2.5 py-1.5">
                    <span className="text-muted-foreground block text-[11px]">Lỗ ngày / Reset VN</span>
                    <span className="font-semibold text-foreground">
                      {pick.dailyDdPct}%, {pick.resetVn}
                    </span>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-foreground">
                  Lý do hợp: {pick.whyFit}
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Lưu ý FAQ: {pick.watchOut}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-primary">
              <CalculatorIcon className="h-3.5 w-3.5" />
              <span>Thông số vận hành cho {primaryPick.firm} ({formatUsd(primaryPick.accountSize)})</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div>
                <div className="text-[11px] text-muted-foreground">Chi phí / $100 Max DD</div>
                <div className="font-mono text-base font-bold text-foreground tabular-nums">
                  ${primaryCostPer100Dd}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground">Rủi ro / lệnh (0,5%)</div>
                <div className="font-mono text-base font-bold text-foreground tabular-nums">
                  {formatUsd(primaryRiskPerTrade)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground">Trần lỗ ngày tự khóa (50%)</div>
                <div className="font-mono text-base font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                  {formatUsd(primarySelfDailyCap)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground">Lãi net (3%–5%/tháng)</div>
                <div className="font-mono text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatUsd(primaryNet3Pct)}–{formatUsd(primaryNet5Pct)}
                </div>
              </div>
            </div>
            <p className="text-xs text-muted-foreground pt-1">
              Min rút {formatUsd(primaryPick.minPayoutUsd)} (chia {primaryPick.splitPct}%). Ở nhịp 3%–5%/tháng, bạn cần khoảng{" "}
              {primaryNet3Pct >= primaryPick.minPayoutUsd ? "1 chu kỳ (2–4 tuần)" : "2 chu kỳ tích lũy"} cho lượt rút đầu tiên.
            </p>
          </div>
        </ArticleCard>
  );
}

export function ChonQuyTiersGrid() {
  return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 my-5">
          <ArticleCard variant="emerald" className="p-4 space-y-2.5">
            <div className="flex flex-col items-start gap-1.5">
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                Dưới $40
              </span>
              <Badge variant="success" className="whitespace-nowrap">
                The5ers, High Stakes
              </Badge>
            </div>
            <div className="font-serif text-lg font-semibold text-foreground">
              High Stakes Classic $5K ($39)
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              High Stakes tách bản New (10%/5%: $2,5K $19, $5K $35, $10K $69) và Classic (8%/5%: $2,5K $22, $5K $39, $10K $78). Trả thêm $4 cho bản Classic giúp giảm 2% mục tiêu vòng 1.
            </p>
            <ArticleList spacing="tight" className="text-xs leading-relaxed text-muted-foreground">
              <li>10% Static ($500), Daily 5% ($250) tính trên max(Balance, Equity) lúc 05:00 sáng VN mùa đông.</li>
              <li>Không giới hạn thời gian, không consistency, chia 80% tiến lên 100%, Trustpilot 4,8/5.</li>
              <li>Cần 3 ngày lãi &gt;=0,5%/phase, cấm tin ±2 phút, min rút $150 (phí 3,5% ngoài Hub Credits).</li>
            </ArticleList>
          </ArticleCard>

          <ArticleCard variant="blue" className="p-4 space-y-2.5">
            <div className="flex flex-col items-start gap-1.5">
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                An toàn $10K
              </span>
              <Badge variant="info" className="whitespace-nowrap">
                FTMO, 2-Step
              </Badge>
            </div>
            <div className="font-serif text-lg font-semibold text-foreground">
              FTMO 2-Step $10K ($89, sale ~$62)
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Ở tầm 1,6–2,3 triệu VNĐ, chọn <strong>2-Step</strong> để giữ đệm tĩnh sạch nhất. Cẩn thận với 1-Step vì bản đó có 10% EOD Trailing không khóa và 50% consistency.
            </p>
            <ArticleList spacing="tight" className="text-xs leading-relaxed text-muted-foreground">
              <li>10% Static ($1.000), lỗ ngày $500 cố định trừ từ balance lúc 06:00 sáng VN.</li>
              <li>11 năm lịch sử chi trả, phí rút $0, min rút $20, không consistency ở 2-Step.</li>
              <li>Tối thiểu 4 ngày lệnh/phase; Standard Funded né tin ±2 phút (Swing được miễn, đòn bẩy 1:30).</li>
            </ArticleList>
          </ArticleCard>

          <ArticleCard variant="amber" className="p-4 space-y-2.5">
            <div className="flex flex-col items-start gap-1.5">
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                Tiết kiệm nhất
              </span>
              <Badge variant="warning" className="whitespace-nowrap">
                Maven, 2-Step
              </Badge>
            </div>
            <div className="font-serif text-lg font-semibold text-foreground">
              Maven 2-Step $5K ($22) / $10K ($44)
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Chọn đúng <strong>2-Step Standard</strong> (8% Static). Tránh Instant Mini (70% split, 3% intraday trailing, 15% consistency) và 1-Step Trailing.
            </p>
            <ArticleList spacing="tight" className="text-xs leading-relaxed text-muted-foreground">
              <li>8% Static ($400 trên $5K, $800 trên $10K), Daily 4% lúc 07:00 sáng VN (00:00 UTC).</li>
              <li>Rẻ nhất ngành ($5,50/$100 Static DD), không consistency ở 2-Step, min rút $20 mỗi 10 ngày làm việc.</li>
              <li>Funded cấm tin đỏ ±2 phút (gồm khớp SL/TP) và giữ &gt;=50% lệnh tối thiểu 60 giây.</li>
            </ArticleList>
          </ArticleCard>
        </div>
  );
}

export function ChonQuyStrategyGrid() {
  return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-4">
          <ArticleCard className="p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-mono text-xs text-primary">
              <WalletIcon className="h-3.5 w-3.5" />
              <span>Tầng 1, Vốn túi ($35–$45)</span>
            </div>
            <div className="font-serif font-semibold text-foreground">
              1 gói $5K làm bước đệm
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Chọn The5ers Classic $5K ($39), Breakout Classic $5K ($45) hoặc Maven 2-Step $5K ($22). Mục tiêu đầu tiên là rút về $150–$200.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-mono text-xs text-primary">
              <AwardIcon className="h-3.5 w-3.5" />
              <span>Tầng 2, $0 vốn túi</span>
            </div>
            <div className="font-serif font-semibold text-foreground">
              Lấy Payout 1 mua gói $10K
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Rút $200 net từ $5K: hoàn lại $40 vốn túi, trích $62–$89 mua FTMO 2-Step $10K, phần dư ~$71–$98 giữ tiêu dùng.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-mono text-xs text-primary">
              <TrendingUpIcon className="h-3.5 w-3.5" />
              <span>Tầng 3, $15K–$35K</span>
            </div>
            <div className="font-serif font-semibold text-foreground">
              Chạy song song 2 quỹ Tier 1
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Ví dụ FTMO $10K + The5ers $5K/$10K (hoặc thêm Breakout $10K). Đánh đều 3%–4%/tháng trên mỗi quỹ để giảm rủi ro phụ thuộc một nơi.
            </p>
          </ArticleCard>
        </div>
  );
}

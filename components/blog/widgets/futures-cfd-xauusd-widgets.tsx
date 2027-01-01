"use client";

import { useState } from "react";
import { CheckCircle2Icon, ShieldAlertIcon } from "lucide-react";
import {
  ArticleCallout,
  ArticleCard,
  ArticleList,
} from "../blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Slider } from "@/components/panelui/slider";

type SimAccountId = "ty_std" | "ty_prm" | "gft_goat";

interface SimAccountSpec {
  id: SimAccountId;
  label: string;
  feeLabel: string;
  maxDd: number;
  targetStep1: number;
  guardOrDaily: string;
  maxMgcCap: number;
  step1DailySafeCap: number | null;
  allowsSubMicro: boolean;
}

const SIM_ACCOUNTS: Record<SimAccountId, SimAccountSpec> = {
  ty_std: {
    id: "ty_std",
    label: "TY $25K Standard ($49, $750 EoD)",
    feeLabel: "$49 (1-Step)",
    maxDd: 750,
    targetStep1: 1250,
    guardOrDaily: "0% Daily DD, Đệm EoD $750",
    maxMgcCap: 10,
    step1DailySafeCap: 499,
    allowsSubMicro: false,
  },
  ty_prm: {
    id: "ty_prm",
    label: "TY $25K Premium ($109, $1.000 EoD)",
    feeLabel: "$109 (1-Step)",
    maxDd: 1000,
    targetStep1: 1500,
    guardOrDaily: "0% Daily DD, Đệm EoD $1.000",
    maxMgcCap: 20,
    step1DailySafeCap: 764,
    allowsSubMicro: false,
  },
  gft_goat: {
    id: "gft_goat",
    label: "GFT 2-Step GOAT ($79–$158, $2.500 Static)",
    feeLabel: "~$79 sale / $158 gốc",
    maxDd: 2500,
    targetStep1: 2000,
    guardOrDaily: "Daily $1.000, Goat Guard -$500 (Funded)",
    maxMgcCap: 25,
    step1DailySafeCap: null,
    allowsSubMicro: true,
  },
};

const MGC_CHECKLIST_ITEMS = [
  "Tắt hết VPN/VPS trên cả máy tính lẫn điện thoại trước khi đăng nhập WebTrader hoặc app; dính lỗi này quỹ khóa tài khoản vĩnh viễn.",
  "Kiểm tra đúng mã MGC kỳ hạn có thanh khoản cao nhất (G, J, M, Q, V, Z) và tránh giao dịch sát tuần First Notice Day.",
  "Xem biểu đồ trực tiếp trên COMEX:MGC1!, đừng nhìn giá Spot XAUUSD vì chênh lệch Basis có thể tới $15–$40+.",
  "Đánh dấu lịch tin đỏ USD và đứng ngoài từ -10 đến +5 phút quanh tin, vì Funded TY không khớp SL hay TP trong khung đó.",
  "Chỉ đánh MGC khi SL từ $7,5 giá trở xuống (tối đa $75 cộng $1 phí khứ hồi). Hôm nào ATR giãn $10–$14 thì đổi sang 1 MNQ hoặc 1 MES.",
  "Đặt sẵn OCO Bracket (SL và TP), giữ lệnh trên 10 giây, và ở Step 1 hãy tự nghỉ khi ngày chạm +$420 hoặc -$150.",
  "Hẹn báo thức 04:45 sáng giờ VN (mùa đông) hoặc 03:45 sáng (mùa hè) để đóng hết lệnh trước giờ chốt 17:00 ET.",
];

export function FuturesMgcSizingSimulator() {
  const [simAccount, setSimAccount] = useState<SimAccountId>("ty_std");
  const [slDollars, setSlDollars] = useState<number>(6);
  const [riskPctDd, setRiskPctDd] = useState<number>(10);

  const acc = SIM_ACCOUNTS[simAccount];
  const riskBudgetUsd = Math.round((acc.maxDd * riskPctDd) / 100);
  const riskPerOneMgc = slDollars * 10;
  const rawMgc = riskBudgetUsd / riskPerOneMgc;
  const recommendedMgc = Math.min(acc.maxMgcCap, Math.floor(rawMgc));
  const equivalentLot = acc.allowsSubMicro
    ? Number((riskBudgetUsd / (slDollars * 100)).toFixed(2))
    : Number((recommendedMgc * 0.1).toFixed(2));
  const actualRiskUsd = acc.allowsSubMicro
    ? Math.round(equivalentLot * slDollars * 100)
    : Math.round(recommendedMgc * riskPerOneMgc + recommendedMgc * 1);
  const tradesToBlow = actualRiskUsd > 0 ? Math.floor(acc.maxDd / actualRiskUsd) : 0;
  const oneMgcExceedsBudget = !acc.allowsSubMicro && riskPerOneMgc > riskBudgetUsd;
  const targetWinsAt2R =
    actualRiskUsd > 0 ? Math.ceil(acc.targetStep1 / (actualRiskUsd * 2)) : 0;

  return (
    <ArticleCard variant="amber" className="space-y-5 my-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-3.5">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
            Bộ tính Position Sizing cho Vàng (MGC vs. XAUUSD)
          </div>
          <h4 className="font-serif text-lg font-semibold text-foreground mt-1">
            {acc.label}
          </h4>
        </div>
        <Badge variant="warning" size="sm" className="font-mono">
          {acc.guardOrDaily}
        </Badge>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
          1. Chọn gói tài khoản $25.000
        </div>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(SIM_ACCOUNTS) as SimAccountId[]).map((id) => (
            <Button
              key={id}
              size="xs"
              variant={simAccount === id ? "default" : "outline"}
              onClick={() => setSimAccount(id)}
            >
              {SIM_ACCOUNTS[id].label}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
        <div className="space-y-2">
          <Slider
            variant="fill"
            color="warning"
            label="2. Khoảng Stoploss Vàng ($/oz)"
            min={2}
            max={18}
            step={0.5}
            value={slDollars}
            onValueChange={(val) =>
              setSlDollars(typeof val === "number" ? val : (val[0] ?? 6))
            }
            format={(v) => `$${v.toFixed(1)} (${Math.round(v * 10)} ticks)`}
          />
        </div>

        <div className="space-y-2">
          <Slider
            variant="fill"
            color="primary"
            label="3. Rủi ro / lệnh (% của Max DD)"
            min={5}
            max={20}
            step={1}
            value={riskPctDd}
            onValueChange={(val) =>
              setRiskPctDd(typeof val === "number" ? val : (val[0] ?? 10))
            }
            format={(v) => `${v}% (= $${Math.round((acc.maxDd * v) / 100)})`}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
        <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
          <div className="text-[11px] font-mono text-muted-foreground">Ngân sách lệnh</div>
          <div className="font-mono text-base sm:text-lg font-bold text-foreground mt-1 tabular-nums">
            ${riskBudgetUsd}
          </div>
        </div>

        <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
          <div className="text-[11px] font-mono text-muted-foreground">
            {acc.allowsSubMicro ? "Lot XAUUSD tối ưu" : "Số MGC vào lệnh"}
          </div>
          <div className="font-mono text-base sm:text-lg font-bold text-primary mt-1 tabular-nums">
            {acc.allowsSubMicro ? `${equivalentLot.toFixed(2)} lot` : `${recommendedMgc} MGC`}
          </div>
        </div>

        <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
          <div className="text-[11px] font-mono text-muted-foreground">Quy đổi CFD tương đương</div>
          <div className="font-mono text-base sm:text-lg font-bold text-foreground mt-1 tabular-nums">
            {equivalentLot.toFixed(2)} lot
          </div>
        </div>

        <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
          <div className="text-[11px] font-mono text-muted-foreground">Rủi ro thực (kèm phí)</div>
          <div className="font-mono text-base sm:text-lg font-bold text-bear mt-1 tabular-nums">
            {actualRiskUsd > 0 ? `-$${actualRiskUsd}` : "Vượt trần"}
          </div>
        </div>

        <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
          <div className="text-[11px] font-mono text-muted-foreground">Đạn chịu thua liên tiếp</div>
          <div className="font-mono text-base sm:text-lg font-bold text-warn mt-1 tabular-nums">
            {tradesToBlow > 0 ? `${tradesToBlow} lệnh` : "0 lệnh"}
          </div>
        </div>

        <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
          <div className="text-[11px] font-mono text-muted-foreground">Thắng R:R 1:2 để Pass</div>
          <div className="font-mono text-base sm:text-lg font-bold text-bull mt-1 tabular-nums">
            {targetWinsAt2R > 0 ? `${targetWinsAt2R} kèo` : "N/A"}
          </div>
        </div>
      </div>

      {oneMgcExceedsBudget ? (
        <ArticleCallout
          variant="danger"
          title="Cảnh báo: ngay cả 1 MGC cũng vượt ngân sách rủi ro"
          icon={ShieldAlertIcon}
        >
          Với SL ${slDollars.toFixed(1)}, chỉ 1 MGC đã rủi ro ${Math.round(riskPerOneMgc)}, vượt ngân sách ${riskBudgetUsd}. Bạn nên chờ giá hồi về M1/M5 để thu SL còn tối đa ${(riskBudgetUsd / 10).toFixed(1)}, hoặc đổi sang 1 MNQ hay 1 MES.
        </ArticleCallout>
      ) : (
        <div className="rounded-xl border border-border bg-muted/25 p-3.5 text-xs sm:text-sm text-muted-foreground flex flex-wrap items-center justify-between gap-2">
          <span>
            Phí vào cửa: <strong className="text-foreground">{acc.feeLabel}</strong>, Target Step 1:{" "}
            <strong className="text-foreground">+${acc.targetStep1.toLocaleString("en-US")}</strong>
          </span>
          <span>
            {acc.step1DailySafeCap !== null ? (
              <>
                Trần lãi ngày dưới Consistency:{" "}
                <strong className="text-primary">&lt;= ${acc.step1DailySafeCap}/ngày</strong>
              </>
            ) : (
              <>
                Funded GFT:{" "}
                <strong className="text-warn">Goat Guard cắt khi âm thả nổi chạm -$500</strong>
              </>
            )}
          </span>
        </div>
      )}
    </ArticleCard>
  );
}

export function FuturesEodRulesGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-3">
      <ArticleCard variant="emerald" className="p-4 space-y-2">
        <div className="font-serif font-semibold text-foreground">
          1. Tự cài trần lỗ ngày cá nhân
        </div>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          TradersYard không chặn lỗ ngày như GFT (Daily DD 4% và Goat Guard -$500 khi Funded). Một buổi tối nóng vội đủ đốt sạch $750 EoD, nên bạn hãy tự nghỉ ngay khi chạm <strong>-$150/ngày</strong> (2–3 lệnh thua 1 MGC).
        </p>
      </ArticleCard>

      <ArticleCard variant="amber" className="p-4 space-y-2">
        <div className="font-serif font-semibold text-foreground">
          2. Consistency &lt; 40% ở Step 1 Standard
        </div>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Muốn pass $1.250 ở đúng mốc $26.250, ngày lãi cao nhất không được quá <strong>$499</strong>. Lỡ ăn một phiên +$750 thì mốc pass bị đẩy lên <code>$750 / 0,40 = $1.875</code> ($26.875). Đẹp nhất là chốt phiên quanh +$350 đến +$450 rồi nghỉ.
        </p>
      </ArticleCard>
    </div>
  );
}

export function FuturesSampleTradeCard() {
  return (
    <ArticleCard variant="blue" className="p-4 sm:p-5 space-y-3 my-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-serif text-base sm:text-lg font-semibold text-foreground">
          Kèo mẫu buổi tối (21:05 VN, COMEX NY Open)
        </span>
        <Badge variant="info" size="sm" className="font-mono">
          1 MGC, R:R 1:2,44, +$149 NET
        </Badge>
      </div>
      <ArticleList ordered spacing="tight">
        <li>
          Kiểm tra môi trường lúc 20:50 VN: tắt VPN, xác nhận không có tin đỏ Mỹ từ 20:55 đến 21:25, rồi mở đúng mã MGC kỳ hạn active.
        </li>
        <li>
          Đọc chart <code>COMEX:MGC1!</code> thay vì Spot: giá quét đáy London tại <code>2662.0</code>, đóng M5 tạo CHoCH tăng qua <code>2665.5</code> và để lại FVG sạch.
        </li>
        <li>
          Đo SL và chốt khối lượng: đặt Buy Limit ở 50% FVG tại <code>2664.2</code>, SL tại <code>2658.2</code> ($6,0 = 60 ticks). Với 1 MGC, rủi ro là $60 cộng $1,00 phí khứ hồi, tức <strong>$61</strong> (8,1% đệm $750 EoD).
        </li>
        <li>
          Gắn cứng OCO Bracket: đặt TP tại đỉnh phiên Á <code>2679.2</code> (+$15,0 = +$150 gộp, +$149 sau phí), R:R thực đạt 1:2,44.
        </li>
        <li>
          Quản trị lệnh: khi chạm +1,5R (<code>2673.2</code>) thì dời SL lên <code>2664.4</code> (+2 ticks bù phí). Lệnh khớp TP lúc 22:18 VN (giữ 73 phút, xa ngưỡng 10s), đưa số dư lên $25.509.
        </li>
        <li>
          Khóa phiên và đóng lệnh: nghỉ máy để giữ lãi ngày dưới $499, kiểm tra không còn lệnh chờ trước báo thức 04:45 sáng VN (03:45 mùa hè).
        </li>
      </ArticleList>
    </ArticleCard>
  );
}

export function FuturesChecklistCard() {
  return (
    <ArticleCard className="p-4 sm:p-5 space-y-3">
      <div className="flex items-center gap-2 font-serif font-semibold text-foreground">
        <CheckCircle2Icon className="size-4 text-primary shrink-0" />
        <span>Checklist trước và trong phiên MGC</span>
      </div>
      <ArticleList ordered spacing="tight">
        {MGC_CHECKLIST_ITEMS.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ArticleList>
    </ArticleCard>
  );
}

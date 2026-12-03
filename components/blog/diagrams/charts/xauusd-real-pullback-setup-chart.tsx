"use client";

import { useState } from "react";
import {
  CandlestickChart as CandlestickIcon,
  CrosshairIcon,
  EyeOffIcon,
  ShieldAlertIcon,
} from "lucide-react";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import {
  CandlestickChart,
  type CandlestickChartDatum,
} from "@/components/panelui/candlestick-chart";
import { Frame } from "@/components/panelui/frame";

type RealCandle = {
  label: string;
  open: number;
  high: number;
  low: number;
  close: number;
  phase: string;
};

type TemplateMode = "clean" | "fomo_trap" | "combo1";

const DEC03_M15_CANDLES: RealCandle[] = [
  { label: "12:30", open: 3646.72, high: 3656.21, low: 3645.87, close: 3650.98, phase: "Tích lũy trước giờ chiều VN" },
  { label: "12:45", open: 3650.98, high: 3658.10, low: 3649.87, close: 3649.94, phase: "Nén quanh vùng +OB" },
  { label: "13:00", open: 3649.96, high: 3655.43, low: 3645.46, close: 3651.66, phase: "Nến gốc Bullish +OB (3645.46–3655.43)" },
  { label: "13:15", open: 3651.66, high: 3668.16, low: 3651.28, close: 3664.60, phase: "Displacement đẩy giá khỏi nền" },
  { label: "13:30", open: 3664.59, high: 3686.76, low: 3662.59, close: 3681.91, phase: "Cú phá giả vượt PDH 3679.84 (Dụ FOMO)" },
  { label: "13:45", open: 3681.91, high: 3690.47, low: 3677.06, close: 3681.69, phase: "Chững tại 3690.47 — Người mua đuổi bị kẹt" },
  { label: "14:00", open: 3681.69, high: 3689.68, low: 3666.99, close: 3668.43, phase: "Mở cửa London · Xả mạnh -22 USD" },
  { label: "14:15", open: 3668.43, high: 3671.27, low: 3664.66, close: 3666.78, phase: "Giữ nhịp điều chỉnh" },
  { label: "14:30", open: 3666.78, high: 3668.60, low: 3661.60, close: 3663.18, phase: "Rút về sát VWAP ngày" },
  { label: "14:45", open: 3663.18, high: 3664.57, low: 3658.97, close: 3664.32, phase: "Thử cung quanh 3660" },
  { label: "15:00", open: 3664.40, high: 3666.23, low: 3658.52, close: 3658.52, phase: "Đạp thủng nhẹ VWAP · Rũ SL nông" },
  { label: "15:15", open: 3658.50, high: 3659.54, low: 3653.92, close: 3656.88, phase: "Chạm vùng Bullish +OB (3655.43)" },
  { label: "15:30", open: 3656.80, high: 3657.24, low: 3647.82, close: 3655.96, phase: "Rũ xong (-42.65 USD từ đỉnh) · Chạm EMA 89 & 50% MT" },
  { label: "15:45", open: 3655.96, high: 3658.33, low: 3651.41, close: 3652.61, phase: "Kiểm tra lại đáy trong vùng +OB" },
  { label: "16:00", open: 3652.59, high: 3658.57, low: 3652.44, close: 3658.55, phase: "Nến xác nhận đóng xanh · Entry BUY 3658.55" },
  { label: "16:15", open: 3658.58, high: 3666.06, low: 3655.43, close: 3665.73, phase: "Chiếm lại VWAP (3660.96) · Xung lực tăng" },
  { label: "16:30", open: 3665.70, high: 3675.31, low: 3662.22, close: 3675.24, phase: "Tiến sát PDH 3679.84" },
  { label: "16:45", open: 3675.24, high: 3701.10, low: 3673.93, close: 3698.98, phase: "Chạm TP1 (3690.00) & phá thẳng qua PDH" },
  { label: "17:00", open: 3699.00, high: 3724.63, low: 3697.83, close: 3715.14, phase: "Vượt Fib R2 (3704.49) · Dời SL về hòa vốn" },
  { label: "17:15", open: 3715.08, high: 3726.51, low: 3713.11, close: 3717.38, phase: "Tích lũy trên 3715" },
  { label: "17:30", open: 3717.38, high: 3727.70, low: 3715.90, close: 3723.49, phase: "Áp sát TP2 (3728.50)" },
  { label: "17:45", open: 3723.49, high: 3740.40, low: 3722.86, close: 3735.54, phase: "Khớp TP2 (3728.50 · ~4,98R) · Dư âm tăng tiếp" },
  { label: "18:00", open: 3735.54, high: 3743.81, low: 3727.36, close: 3741.45, phase: "Tiền phiên Mỹ mở rộng" },
  { label: "18:15", open: 3741.45, high: 3747.54, low: 3736.25, close: 3736.59, phase: "Chốt lời ngắn quanh 3747" },
  { label: "18:30", open: 3736.58, high: 3737.11, low: 3720.47, close: 3733.16, phase: "Nhịp lùi kiểm tra 3720" },
  { label: "18:45", open: 3733.15, high: 3741.90, low: 3732.51, close: 3737.30, phase: "Hấp thụ lực bán" },
  { label: "19:00", open: 3737.30, high: 3740.73, low: 3725.19, close: 3728.52, phase: "Nén trước sóng tối" },
  { label: "19:15", open: 3728.52, high: 3756.69, low: 3728.33, close: 3749.18, phase: "Bứt phá mới lên 3756" },
  { label: "19:30", open: 3749.18, high: 3759.93, low: 3745.58, close: 3754.17, phase: "Đạt đỉnh ngày 3759.93 (+101 USD từ điểm Entry)" },
  { label: "19:45", open: 3754.17, high: 3757.62, low: 3748.48, close: 3755.59, phase: "Đóng cửa giữ thành quả" },
];

export function XauusdRealPullbackSetupChart() {
  const [template, setTemplate] = useState<TemplateMode>("combo1");
  const [activeBar, setActiveBar] = useState<RealCandle | null>(null);

  const handleActiveChange = (_idx: number, datum: CandlestickChartDatum | null) => {
    if (!datum) {
      setActiveBar(null);
      return;
    }
    setActiveBar({
      label: String(datum.label ?? ""),
      open: Number(datum.open ?? 0),
      high: Number(datum.high ?? 0),
      low: Number(datum.low ?? 0),
      close: Number(datum.close ?? 0),
      phase: String(datum.phase ?? ""),
    });
  };

  return (
    <Frame variant="band">
      <Frame.Header>
        <Frame.Title className="flex items-center gap-2 text-xs sm:text-sm font-mono font-semibold">
          <CandlestickIcon className="size-3.5 text-warning shrink-0" />
          <span>Chart thực tế #1 · XAUUSD M15 ngày 03/12/2026 (12:30 → 19:45 VN) — Combo 1 · Thuận Sóng</span>
        </Frame.Title>
        <Frame.Description className="text-micro font-mono">
          Chuyển đổi giữa Nến Trơn, Bẫy FOMO 13:30 và Template Combo 1 (EMA 89 + VWAP + Bullish +OB + Fib R1/R2) trên 30 cây nến thật
        </Frame.Description>
        <Frame.Action>
          <ButtonGroup aria-label="Chọn template hiển thị trên chart thực tế 03/12">
            <Button
              variant={template === "clean" ? "default" : "outline"}
              size="xs"
              aria-pressed={template === "clean"}
              onClick={() => setTemplate("clean")}
              className="font-mono"
            >
              <EyeOffIcon className="size-3" />
              <span>Nến Trơn (0/9)</span>
            </Button>
            <Button
              variant={template === "fomo_trap" ? "default" : "outline"}
              size="xs"
              aria-pressed={template === "fomo_trap"}
              onClick={() => setTemplate("fomo_trap")}
              className="font-mono"
            >
              <ShieldAlertIcon className="size-3 text-destructive" />
              <span>Bẫy FOMO 13:30</span>
            </Button>
            <Button
              variant={template === "combo1" ? "default" : "outline"}
              size="xs"
              aria-pressed={template === "combo1"}
              onClick={() => setTemplate("combo1")}
              className="font-mono"
            >
              <CrosshairIcon className="size-3 text-success" />
              <span>Combo 1 · Thuận Sóng</span>
            </Button>
          </ButtonGroup>
        </Frame.Action>
      </Frame.Header>

      <Frame.Panel className="p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2 px-2.5 py-1.5 rounded-lg bg-muted/40 text-micro font-mono tabular-nums text-muted-foreground border border-border-subtle">
          {activeBar ? (
            <div className="flex items-center gap-3 flex-wrap text-foreground">
              <span>
                Giờ VN: <strong className="text-warning">{activeBar.label}</strong>
              </span>
              <span>
                O: <strong>{activeBar.open.toFixed(2)}</strong>
              </span>
              <span>
                H: <strong>{activeBar.high.toFixed(2)}</strong>
              </span>
              <span>
                L: <strong>{activeBar.low.toFixed(2)}</strong>
              </span>
              <span>
                C:{" "}
                <strong className={activeBar.close >= activeBar.open ? "text-success" : "text-destructive"}>
                  {activeBar.close.toFixed(2)}
                </strong>
              </span>
              <span className="text-muted-foreground">· {activeBar.phase}</span>
            </div>
          ) : (
            <span>Rê chuột hoặc chạm vào từng cây nến M15 thật ngày 03/12 để xem giá OHLC và diễn biến từng nhịp sóng.</span>
          )}
        </div>

        <CandlestickChart
          data={DEC03_M15_CANDLES}
          xDataKey="label"
          height={350}
          fitOverlays
          onActiveIndexChange={handleActiveChange}
          label="Biểu đồ nến thực tế XAUUSD M15 ngày 03/12/2026 minh họa Combo 1 Thuận Sóng"
        >
          <CandlestickChart.Grid />
          {template === "combo1" && (
            <CandlestickChart.Band
              top={3655.43}
              bottom={3645.46}
              color="success"
              opacity={0.16}
              label="Bullish +OB (3645.46–3655.43)"
            />
          )}
          <CandlestickChart.Candles />
          <CandlestickChart.XAxis />
          <CandlestickChart.YAxis format={(v) => Number(v).toFixed(0)} />
          <CandlestickChart.Tooltip formatValue={(v) => Number(v).toFixed(2)} />

          {template === "fomo_trap" && (
            <CandlestickChart.ReferenceLine
              y={3679.84}
              color="warning"
              dashArray="4 3"
              label="PDH 02/12 (3679.84)"
            />
          )}
          {template === "fomo_trap" && (
            <CandlestickChart.Marker
              index={5}
              color="destructive"
              label="Đu đỉnh FOMO 3690.47"
            />
          )}
          {template === "fomo_trap" && (
            <CandlestickChart.Marker
              index={12}
              color="warning"
              label="Xả -42.65 USD về 3647.82"
            />
          )}

          {template === "combo1" && (
            <CandlestickChart.ReferenceLine
              y={3651.03}
              color="info"
              dashArray="4 3"
              label="EMA 89 M15 (3651.03)"
            />
          )}
          {template === "combo1" && (
            <CandlestickChart.ReferenceLine
              y={3660.96}
              color="primary"
              dashArray="5 3"
              label="VWAP (3660.96)"
            />
          )}
          {template === "combo1" && (
            <CandlestickChart.ReferenceLine
              y={3679.84}
              color="warning"
              dashArray="3 3"
              label="PDH / Fib R1 (3679.84)"
            />
          )}
          {template === "combo1" && (
            <CandlestickChart.ReferenceLine
              y={3644.50}
              color="destructive"
              dashArray="2 2"
              label="SL An toàn (3644.50)"
            />
          )}
          {template === "combo1" && (
            <CandlestickChart.ReferenceLine
              y={3728.50}
              color="success"
              dashArray=""
              label="TP2 (3728.50 · 4,98R)"
            />
          )}
          {template === "combo1" && (
            <CandlestickChart.Marker
              index={12}
              color="warning"
              label="Rũ chạm +OB 3647.82"
            />
          )}
          {template === "combo1" && (
            <CandlestickChart.Marker
              index={14}
              color="success"
              label="Entry BUY 3658.55"
            />
          )}
          {template === "combo1" && (
            <CandlestickChart.Marker
              index={21}
              color="primary"
              label="Khớp TP2 (17:45)"
            />
          )}
        </CandlestickChart>
      </Frame.Panel>

      <Frame.Footer className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-micro font-mono tabular-nums">
        <div className="p-2 rounded-lg bg-card border border-border-subtle">
          <span className="text-muted-foreground block">1. Bẫy đầu giờ</span>
          <strong className="text-foreground">13:30–13:45 phá PDH lên 3690.47</strong>
        </div>
        <div className="p-2 rounded-lg bg-warning/10 border border-warning/25">
          <span className="text-warning block">2. Vùng hồi hợp lưu</span>
          <strong className="text-foreground">15:30 chạm EMA 89 &amp; 50% +OB</strong>
        </div>
        <div className="p-2 rounded-lg bg-success/10 border border-success/25">
          <span className="text-success block">3. Điểm Entry &amp; SL</span>
          <strong className="text-foreground">BUY 3658.55 · SL 3644.50 ($14,05)</strong>
        </div>
        <div className="p-2 rounded-lg bg-primary/10 border border-primary/25">
          <span className="text-primary block">4. Kết quả thực tế</span>
          <strong className="text-foreground">TP1 3690 (2,24R) · TP2 3728.5 (4,98R)</strong>
        </div>
      </Frame.Footer>
    </Frame>
  );
}

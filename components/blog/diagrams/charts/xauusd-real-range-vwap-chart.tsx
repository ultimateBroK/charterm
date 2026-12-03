"use client";

import { useState } from "react";
import {
  CandlestickChart as CandlestickIcon,
  CompassIcon,
  ShieldCheckIcon,
  WavesIcon,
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

const NOV26_M30_CANDLES: RealCandle[] = [
  { label: "11:00", open: 3575.37, high: 3591.88, low: 3574.75, close: 3590.66, phase: "Kéo lên chạm PDH 3589.62" },
  { label: "11:30", open: 3590.66, high: 3599.96, low: 3589.83, close: 3594.03, phase: "Vượt dải +1.5σ VWAP (3593.48)" },
  { label: "12:00", open: 3594.04, high: 3601.28, low: 3590.57, close: 3596.64, phase: "Nén sát vùng quá giãn +1.5σ" },
  { label: "12:30", open: 3596.64, high: 3605.14, low: 3577.89, close: 3580.43, phase: "Sweep 3605.14 rồi nhấn chìm giảm → Kèo Short 3A" },
  { label: "13:00", open: 3580.42, high: 3583.85, low: 3561.37, close: 3571.70, phase: "Test 3583.85 rồi xả thẳng tới TP 3561.50" },
  { label: "13:30", open: 3571.75, high: 3573.76, low: 3564.77, close: 3569.30, phase: "Ổn định quanh VWAP" },
  { label: "14:00", open: 3569.25, high: 3575.20, low: 3566.46, close: 3570.34, phase: "Sideways giữa biên" },
  { label: "14:30", open: 3570.28, high: 3574.28, low: 3562.97, close: 3564.91, phase: "Chạm vùng cầu thấp" },
  { label: "15:00", open: 3564.91, high: 3570.12, low: 3562.48, close: 3565.97, phase: "Giữ đáy 3562" },
  { label: "15:30", open: 3565.97, high: 3575.35, low: 3563.33, close: 3572.37, phase: "Hồi về trục VWAP ~3577" },
  { label: "16:00", open: 3572.37, high: 3574.87, low: 3569.01, close: 3571.79, phase: "Biên độ co hẹp dưới 6 USD" },
  { label: "16:30", open: 3571.78, high: 3577.21, low: 3571.45, close: 3575.09, phase: "Chạm đúng VWAP 3576.69" },
  { label: "17:00", open: 3575.09, high: 3575.09, low: 3559.71, close: 3561.89, phase: "Bắt đầu trượt về biên dưới -1.5σ" },
  { label: "17:30", open: 3561.89, high: 3563.91, low: 3552.13, close: 3555.82, phase: "Sweep thủng -1.5σ (3559.81) & S1 (3553.62) về 3552.13" },
  { label: "18:00", open: 3555.82, high: 3569.62, low: 3555.77, close: 3566.59, phase: "Reclaim đóng xanh vào biên → Entry BUY 3B (3566.59)" },
  { label: "18:30", open: 3566.59, high: 3570.51, low: 3564.21, close: 3567.06, phase: "Xây nền cao hơn trên 3564" },
  { label: "19:00", open: 3567.06, high: 3574.92, low: 3562.75, close: 3568.10, phase: "Kéo về trục VWAP 3574.26" },
  { label: "19:30", open: 3568.10, high: 3573.16, low: 3564.22, close: 3568.82, phase: "Giữ trên đáy 3564" },
  { label: "20:00", open: 3568.82, high: 3575.38, low: 3562.89, close: 3570.08, phase: "Tích lũy sát VWAP" },
  { label: "20:30", open: 3570.08, high: 3573.65, low: 3567.26, close: 3571.65, phase: "Ép biên hướng lên" },
  { label: "21:00", open: 3571.66, high: 3577.43, low: 3568.61, close: 3574.43, phase: "Vượt trục giữa VWAP 3573.76" },
  { label: "21:30", open: 3574.44, high: 3586.42, low: 3572.12, close: 3581.75, phase: "Chạm TP 3586.00 (1,21R) sát biên +1.5σ 3588.08" },
  { label: "22:00", open: 3581.77, high: 3581.83, low: 3570.73, close: 3574.23, phase: "Hồi về đúng trục VWAP 3574.02" },
];

export function XauusdRealRangeVwapChart() {
  const [showVwapBands, setShowVwapBands] = useState(true);
  const [showPivots, setShowPivots] = useState(true);
  const [showTrades, setShowTrades] = useState(true);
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
          <CandlestickIcon className="size-3.5 text-primary shrink-0" />
          <span>Chart thực tế #3 · XAUUSD M30 ngày 26/11/2026 (11:00 → 22:00 VN) — Combo 3 · Biên VWAP</span>
        </Frame.Title>
        <Frame.Description className="text-micro font-mono">
          Phiên đi ngang chuẩn mực ($55,84 D1 range): đánh hồi quy 2 đầu từ biên ±1,5σ VWAP về trục giữa khi thị trường không có xu hướng
        </Frame.Description>
        <Frame.Action>
          <ButtonGroup aria-label="Bộ lọc lớp chỉ báo Combo 3 Biên VWAP">
            <Button
              variant="outline"
              size="xs"
              aria-pressed={showVwapBands}
              onClick={() => setShowVwapBands((v) => !v)}
              className="font-mono"
            >
              <WavesIcon className="size-3 text-info" />
              <span>{showVwapBands ? "Ẩn VWAP ±1.5σ" : "Hiện VWAP ±1.5σ"}</span>
            </Button>
            <Button
              variant="outline"
              size="xs"
              aria-pressed={showPivots}
              onClick={() => setShowPivots((v) => !v)}
              className="font-mono"
            >
              <CompassIcon className="size-3 text-warning" />
              <span>{showPivots ? "Ẩn PDH & Fib S1" : "Hiện PDH & Fib S1"}</span>
            </Button>
            <Button
              variant="outline"
              size="xs"
              aria-pressed={showTrades}
              onClick={() => setShowTrades((v) => !v)}
              className="font-mono"
            >
              <ShieldCheckIcon className="size-3 text-success" />
              <span>{showTrades ? "Ẩn 2 Kèo Biên" : "Hiện 2 Kèo Biên"}</span>
            </Button>
          </ButtonGroup>
        </Frame.Action>
      </Frame.Header>

      <Frame.Panel className="p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2 px-2.5 py-1.5 rounded-lg bg-muted/40 text-micro font-mono tabular-nums text-muted-foreground border border-border-subtle">
          {activeBar ? (
            <div className="flex items-center gap-3 flex-wrap text-foreground">
              <span>
                Giờ VN: <strong className="text-primary">{activeBar.label}</strong>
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
            <span>Rê chuột hoặc chạm vào từng cây nến M30 ngày 26/11 để xem giá bị hút ngược về trục VWAP sau khi rướn khỏi dải ±1,5σ.</span>
          )}
        </div>

        <CandlestickChart
          data={NOV26_M30_CANDLES}
          xDataKey="label"
          height={350}
          fitOverlays
          onActiveIndexChange={handleActiveChange}
          label="Biểu đồ nến thực tế XAUUSD M30 ngày 26/11/2026 minh họa Combo 3 Biên VWAP"
        >
          <CandlestickChart.Grid />
          {showVwapBands && (
            <CandlestickChart.Band
              top={3593.5}
              bottom={3560.5}
              color="info"
              opacity={0.09}
              label="Vùng cân bằng VWAP ±1,5σ"
            />
          )}
          <CandlestickChart.Candles />
          <CandlestickChart.XAxis />
          <CandlestickChart.YAxis format={(v) => Number(v).toFixed(0)} />
          <CandlestickChart.Tooltip formatValue={(v) => Number(v).toFixed(2)} />

          {showVwapBands && (
            <CandlestickChart.ReferenceLine
              y={3596.53}
              color="destructive"
              dashArray="4 3"
              label="+1.5σ VWAP (3596.53)"
            />
          )}
          {showVwapBands && (
            <CandlestickChart.ReferenceLine
              y={3574.95}
              color="info"
              dashArray="5 3"
              label="Trục VWAP / Pivot P (3574.95)"
            />
          )}
          {showVwapBands && (
            <CandlestickChart.ReferenceLine
              y={3559.81}
              color="success"
              dashArray="4 3"
              label="-1.5σ VWAP (3559.81)"
            />
          )}
          {showPivots && (
            <CandlestickChart.ReferenceLine
              y={3589.62}
              color="warning"
              dashArray="3 3"
              label="PDH 25/11 (3589.62)"
            />
          )}
          {showPivots && (
            <CandlestickChart.ReferenceLine
              y={3553.62}
              color="warning"
              dashArray="3 3"
              label="Fib S1 (3553.62)"
            />
          )}

          {showTrades && (
            <CandlestickChart.Marker
              index={3}
              color="destructive"
              label="3A Short 3583.50 (12:30)"
            />
          )}
          {showTrades && (
            <CandlestickChart.Marker
              index={4}
              color="warning"
              label="TP 3A 3561.50 (13:00)"
            />
          )}
          {showTrades && (
            <CandlestickChart.Marker
              index={14}
              color="success"
              label="3B Long 3566.59 (18:00)"
            />
          )}
          {showTrades && (
            <CandlestickChart.Marker
              index={21}
              color="primary"
              label="TP 3B 3586.00 (21:30)"
            />
          )}
        </CandlestickChart>
      </Frame.Panel>

      <Frame.Footer className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-micro font-mono tabular-nums">
        <div className="p-2 rounded-lg bg-info/10 border border-info/25">
          <span className="text-info block">1. Bối cảnh đi ngang</span>
          <strong className="text-foreground">Biên ngày $55,84 · MTF xung đột</strong>
        </div>
        <div className="p-2 rounded-lg bg-destructive/10 border border-destructive/25">
          <span className="text-destructive block">2. Kèo 3A (Short biên trên)</span>
          <strong className="text-foreground">3583.50 · SL 3606.50 → TP 3561.50</strong>
        </div>
        <div className="p-2 rounded-lg bg-success/10 border border-success/25">
          <span className="text-success block">3. Kèo 3B (Long biên dưới)</span>
          <strong className="text-foreground">3566.59 · SL 3550.50 → TP 3586.00</strong>
        </div>
        <div className="p-2 rounded-lg bg-card border border-border-subtle">
          <span className="text-muted-foreground block">4. Bài học sống còn</span>
          <strong className="text-foreground">Cấm đánh Breakout ngày nén</strong>
        </div>
      </Frame.Footer>
    </Frame>
  );
}

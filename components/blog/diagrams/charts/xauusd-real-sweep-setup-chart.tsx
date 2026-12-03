"use client";

import { useState } from "react";
import {
  CandlestickChart as CandlestickIcon,
  LayersIcon,
  MagnetIcon,
  ShieldCheckIcon,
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

const DEC02_M30_CANDLES: RealCandle[] = [
  { label: "09:00", open: 3582.84, high: 3588.41, low: 3571.57, close: 3578.44, phase: "Phá xuống dưới PDL 3587.41" },
  { label: "09:30", open: 3578.44, high: 3588.02, low: 3574.37, close: 3576.60, phase: "Giằng co tạo thanh khoản đáy" },
  { label: "10:00", open: 3576.60, high: 3582.33, low: 3570.78, close: 3578.55, phase: "Sweep SSL xuống 3570.78 (trên Fib S2 3568.14)" },
  { label: "10:30", open: 3578.55, high: 3588.35, low: 3574.12, close: 3587.64, phase: "Reclaim đóng sát mép PDL 3587.41" },
  { label: "11:00", open: 3587.64, high: 3599.49, low: 3586.49, close: 3597.64, phase: "Xác nhận CHoCH tăng · Thoát khỏi bẫy bán" },
  { label: "11:30", open: 3597.61, high: 3606.45, low: 3597.59, close: 3601.43, phase: "Mở rộng nhịp tăng 1" },
  { label: "12:00", open: 3601.43, high: 3615.14, low: 3599.93, close: 3613.75, phase: "Tạo đỉnh ngắn 3615.14" },
  { label: "12:30", open: 3613.75, high: 3619.65, low: 3593.23, close: 3603.24, phase: "Rút chân kiểm tra vùng Discount 3593.23" },
  { label: "13:00", open: 3603.24, high: 3606.87, low: 3596.11, close: 3606.37, phase: "Xác nhận giữ vùng +OB · Entry BUY 3606.00" },
  { label: "13:30", open: 3606.37, high: 3614.18, low: 3605.66, close: 3608.29, phase: "Nén quanh điểm Entry" },
  { label: "14:00", open: 3608.33, high: 3610.88, low: 3604.12, close: 3608.73, phase: "Kiểm tra lại mép trên +OB 3604.12" },
  { label: "14:30", open: 3608.73, high: 3613.78, low: 3605.86, close: 3612.90, phase: "Mở phiên London · Giữ vững hỗ trợ" },
  { label: "15:00", open: 3612.89, high: 3626.26, low: 3612.55, close: 3625.23, phase: "Vượt Pivot P (3623.79)" },
  { label: "15:30", open: 3625.23, high: 3626.78, low: 3618.61, close: 3624.71, phase: "Tích lũy trên Pivot P" },
  { label: "16:00", open: 3624.71, high: 3628.76, low: 3622.50, close: 3624.75, phase: "Siết biên trước phiên Mỹ" },
  { label: "16:30", open: 3624.75, high: 3626.63, low: 3620.95, close: 3623.42, phase: "Test lại đúng trục Pivot P" },
  { label: "17:00", open: 3623.42, high: 3630.48, low: 3622.23, close: 3629.34, phase: "Bật lên 3630" },
  { label: "17:30", open: 3629.34, high: 3634.51, low: 3628.14, close: 3631.10, phase: "Đáy cao dần trên 3628" },
  { label: "18:00", open: 3631.10, high: 3634.34, low: 3626.42, close: 3634.13, phase: "Tiếp cận TP1 (3636.00)" },
  { label: "18:30", open: 3634.13, high: 3636.48, low: 3631.38, close: 3633.47, phase: "Khớp TP1 (3636.00 · 2,0R)" },
  { label: "19:00", open: 3633.47, high: 3639.83, low: 3631.55, close: 3637.96, phase: "Mở rộng hướng Fib R1 (3658.19)" },
  { label: "19:30", open: 3637.96, high: 3641.99, low: 3634.08, close: 3639.59, phase: "Tích lũy tiền phiên NY" },
  { label: "20:00", open: 3639.59, high: 3649.37, low: 3630.45, close: 3647.61, phase: "Vào Killzone NY AM · Bứt tốc" },
  { label: "20:30", open: 3647.61, high: 3679.84, low: 3645.30, close: 3660.09, phase: "Chạm TP2 3666 (4,0R) & vọt tới Fib R2 3679.84" },
  { label: "21:00", open: 3660.09, high: 3662.30, low: 3644.59, close: 3645.14, phase: "Chốt lời tại cụm Fib R2 (3679.44)" },
];

export function XauusdRealSweepSetupChart() {
  const [showHtf, setShowHtf] = useState(true);
  const [showSweepZone, setShowSweepZone] = useState(true);
  const [showTrade, setShowTrade] = useState(true);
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
          <CandlestickIcon className="size-3.5 text-info shrink-0" />
          <span>Chart thực tế #2 · XAUUSD M30 ngày 02/12/2026 (09:00 → 21:00 VN) — Combo 2 · Săn Sweep</span>
        </Frame.Title>
        <Frame.Description className="text-micro font-mono">
          Quét đáy ngày trước PDL 3587.41 xuống 3570.78 rồi hồi phục chạm Fib R2 3679.44 — 25 cây nến M30 thực tế
        </Frame.Description>
        <Frame.Action>
          <ButtonGroup aria-label="Bộ lọc lớp chỉ báo Combo 2 Săn Sweep">
            <Button
              variant="outline"
              size="xs"
              aria-pressed={showHtf}
              onClick={() => setShowHtf((v) => !v)}
              className="font-mono"
            >
              <LayersIcon className="size-3 text-info" />
              <span>{showHtf ? "Ẩn HTF / Pivot" : "Hiện HTF / Pivot"}</span>
            </Button>
            <Button
              variant="outline"
              size="xs"
              aria-pressed={showSweepZone}
              onClick={() => setShowSweepZone((v) => !v)}
              className="font-mono"
            >
              <MagnetIcon className="size-3 text-warning" />
              <span>{showSweepZone ? "Ẩn Sweep & +OB" : "Hiện Sweep & +OB"}</span>
            </Button>
            <Button
              variant="outline"
              size="xs"
              aria-pressed={showTrade}
              onClick={() => setShowTrade((v) => !v)}
              className="font-mono"
            >
              <ShieldCheckIcon className="size-3 text-success" />
              <span>{showTrade ? "Ẩn Entry / SL / TP" : "Hiện Entry / SL / TP"}</span>
            </Button>
          </ButtonGroup>
        </Frame.Action>
      </Frame.Header>

      <Frame.Panel className="p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2 px-2.5 py-1.5 rounded-lg bg-muted/40 text-micro font-mono tabular-nums text-muted-foreground border border-border-subtle">
          {activeBar ? (
            <div className="flex items-center gap-3 flex-wrap text-foreground">
              <span>
                Giờ VN: <strong className="text-info">{activeBar.label}</strong>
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
            <span>Rê chuột hoặc chạm vào từng cây nến M30 ngày 02/12 để theo dõi cú quét đáy và nhịp kéo +109 USD.</span>
          )}
        </div>

        <CandlestickChart
          data={DEC02_M30_CANDLES}
          xDataKey="label"
          height={350}
          fitOverlays
          onActiveIndexChange={handleActiveChange}
          label="Biểu đồ nến thực tế XAUUSD M30 ngày 02/12/2026 minh họa Combo 2 Săn Sweep"
        >
          <CandlestickChart.Grid />
          {showSweepZone && (
            <CandlestickChart.Band
              top={3604.12}
              bottom={3593.23}
              color="info"
              opacity={0.14}
              label="Vùng Retest +OB (3593.23–3604.12)"
            />
          )}
          <CandlestickChart.Candles />
          <CandlestickChart.XAxis />
          <CandlestickChart.YAxis format={(v) => Number(v).toFixed(0)} />
          <CandlestickChart.Tooltip formatValue={(v) => Number(v).toFixed(2)} />

          {showHtf && (
            <CandlestickChart.ReferenceLine
              y={3568.14}
              color="destructive"
              dashArray="3 3"
              label="Fib S2 (3568.14)"
            />
          )}
          {showHtf && (
            <CandlestickChart.ReferenceLine
              y={3587.41}
              color="warning"
              dashArray="4 3"
              label="PDL 01/12 (3587.41)"
            />
          )}
          {showHtf && (
            <CandlestickChart.ReferenceLine
              y={3623.79}
              color="info"
              dashArray="5 3"
              label="Pivot P (3623.79)"
            />
          )}
          {showHtf && (
            <CandlestickChart.ReferenceLine
              y={3679.44}
              color="primary"
              dashArray="4 3"
              label="Fib R2 (3679.44)"
            />
          )}

          {showTrade && (
            <CandlestickChart.ReferenceLine
              y={3591.00}
              color="destructive"
              dashArray="2 2"
              label="SL (3591.00)"
            />
          )}
          {showTrade && (
            <CandlestickChart.ReferenceLine
              y={3636.00}
              color="primary"
              dashArray="3 3"
              label="TP1 (3636.00 · 2,0R)"
            />
          )}
          {showTrade && (
            <CandlestickChart.ReferenceLine
              y={3666.00}
              color="success"
              dashArray=""
              label="TP2 (3666.00 · 4,0R)"
            />
          )}

          {showSweepZone && (
            <CandlestickChart.Marker
              index={2}
              color="destructive"
              label="Sweep SSL 3570.78"
            />
          )}
          {showSweepZone && (
            <CandlestickChart.Marker
              index={8}
              color="success"
              label="Entry BUY 3606.00"
            />
          )}
          {showTrade && (
            <CandlestickChart.Marker
              index={23}
              color="primary"
              label="Đạt 3679.84 (20:30)"
            />
          )}
        </CandlestickChart>
      </Frame.Panel>

      <Frame.Footer className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-micro font-mono tabular-nums">
        <div className="p-2 rounded-lg bg-destructive/10 border border-destructive/25">
          <span className="text-destructive block">1. Quét thanh khoản (10:00)</span>
          <strong className="text-foreground">Thủng PDL 3587.41 → đáy 3570.78</strong>
        </div>
        <div className="p-2 rounded-lg bg-info/10 border border-info/25">
          <span className="text-info block">2. Reclaim &amp; Retest (12:30)</span>
          <strong className="text-foreground">Hồi về 3593.23 rồi đóng 3606.37</strong>
        </div>
        <div className="p-2 rounded-lg bg-success/10 border border-success/25">
          <span className="text-success block">3. Thực thi chuẩn</span>
          <strong className="text-foreground">BUY 3606.00 · SL 3591.00 ($15)</strong>
        </div>
        <div className="p-2 rounded-lg bg-primary/10 border border-primary/25">
          <span className="text-primary block">4. Đích Pivot Fib R2</span>
          <strong className="text-foreground">TP1 2,0R · TP2 4,0R · Đỉnh 3679.84</strong>
        </div>
      </Frame.Footer>
    </Frame>
  );
}

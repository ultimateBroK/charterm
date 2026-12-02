"use client";

import { useState } from "react";
import { CandlestickChart as CandlestickIcon, LayersIcon, ShieldCheckIcon, TargetIcon } from "lucide-react";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import {
  CandlestickChart,
  type CandlestickChartDatum,
} from "@/components/panelui/candlestick-chart";
import { Frame } from "@/components/panelui/frame";

type SetupCandle = {
  label: string;
  open: number;
  high: number;
  low: number;
  close: number;
  phase: string;
};

const SETUP_CANDLES: SetupCandle[] = [
  { label: "06:00", open: 2641.2, high: 2643.8, low: 2639.4, close: 2642.1, phase: "Phiên Á · Tích lũy" },
  { label: "06:30", open: 2642.1, high: 2644.5, low: 2640.2, close: 2640.8, phase: "Phiên Á · Kháng cự" },
  { label: "07:00", open: 2640.8, high: 2642.4, low: 2638.3, close: 2639.2, phase: "Phiên Á · Nén biên" },
  { label: "07:30", open: 2639.2, high: 2641.9, low: 2638.0, close: 2641.0, phase: "Phiên Á · Đáy Á 2638" },
  { label: "08:00", open: 2641.0, high: 2643.1, low: 2637.6, close: 2638.1, phase: "Tiền London · Dẫn dụ" },
  { label: "08:30", open: 2638.1, high: 2638.9, low: 2634.1, close: 2635.2, phase: "London Open · Phá giả PDL" },
  { label: "09:00", open: 2635.2, high: 2639.4, low: 2631.8, close: 2638.7, phase: "London Sweep SSL (2631.80)" },
  { label: "09:15", open: 2638.7, high: 2642.6, low: 2636.2, close: 2642.0, phase: "Hồi phục + Hình thành +OB" },
  { label: "09:30", open: 2642.0, high: 2646.9, low: 2641.5, close: 2646.2, phase: "Displacement · Xác nhận CHoCH" },
  { label: "09:45", open: 2646.2, high: 2649.8, low: 2645.1, close: 2648.6, phase: "Đỉnh xung lực 1" },
  { label: "10:00", open: 2648.6, high: 2649.1, low: 2642.8, close: 2643.5, phase: "Nhịp hồi về vùng Discount" },
  { label: "10:15", open: 2643.5, high: 2644.2, low: 2638.1, close: 2641.8, phase: "Entry Long 2638.50 tại 50% MT +OB" },
  { label: "10:30", open: 2641.8, high: 2647.4, low: 2641.2, close: 2646.9, phase: "Phản ứng mạnh từ +OB & VWAP" },
  { label: "11:00", open: 2646.9, high: 2651.2, low: 2645.8, close: 2650.6, phase: "Chạm TP1 / Pivot R1 (2650.50)" },
  { label: "11:30", open: 2650.6, high: 2654.8, low: 2649.3, close: 2653.9, phase: "Dời SL về hòa vốn (BE)" },
  { label: "13:30", open: 2653.9, high: 2658.4, low: 2652.1, close: 2657.6, phase: "NY AM · Mở rộng xu hướng" },
  { label: "14:00", open: 2657.6, high: 2663.4, low: 2656.8, close: 2662.5, phase: "Chạm TP2 / PDH (2662.50 · 3.0R)" },
  { label: "14:30", open: 2662.5, high: 2664.2, low: 2659.8, close: 2661.1, phase: "Phân phối tại PDH" },
];

export function IndicatorConfluenceSetupChart() {
  const [showLevels, setShowLevels] = useState(true);
  const [showOb, setShowOb] = useState(true);
  const [showExecution, setShowExecution] = useState(true);
  const [activeBar, setActiveBar] = useState<SetupCandle | null>(null);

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
          <span>Minh họa hợp lưu 4 lớp trên XAU/USD M15 (Killzone London → NY AM)</span>
        </Frame.Title>
        <Frame.Description className="text-micro font-mono">
          Bật/tắt từng lớp chỉ báo để thấy cách lọc vùng vào lệnh từ nến trơn đến điểm Entry 2638.50 (R:R 1:3,0)
        </Frame.Description>
        <Frame.Action>
          <ButtonGroup aria-label="Bộ lọc lớp chỉ báo minh họa">
            <Button
              variant="outline"
              size="xs"
              aria-pressed={showLevels}
              onClick={() => setShowLevels((v) => !v)}
              className="font-mono"
            >
              <LayersIcon className="size-3 text-info" />
              <span>{showLevels ? "Ẩn HTF / VWAP" : "Hiện HTF / VWAP"}</span>
            </Button>
            <Button
              variant="outline"
              size="xs"
              aria-pressed={showOb}
              onClick={() => setShowOb((v) => !v)}
              className="font-mono"
            >
              <TargetIcon className="size-3 text-warn" />
              <span>{showOb ? "Ẩn +OB 50% MT" : "Hiện +OB 50% MT"}</span>
            </Button>
            <Button
              variant="outline"
              size="xs"
              aria-pressed={showExecution}
              onClick={() => setShowExecution((v) => !v)}
              className="font-mono"
            >
              <ShieldCheckIcon className="size-3 text-bull" />
              <span>{showExecution ? "Ẩn Sweep & SL/TP" : "Hiện Sweep & SL/TP"}</span>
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
                <strong className={activeBar.close >= activeBar.open ? "text-bull" : "text-bear"}>
                  {activeBar.close.toFixed(2)}
                </strong>
              </span>
              <span className="text-muted-foreground">· {activeBar.phase}</span>
            </div>
          ) : (
            <span>Rê chuột hoặc chạm vào từng cây nến để đọc cấu trúc OHLC và kịch bản hợp lưu qua 4 giai đoạn.</span>
          )}
        </div>

        <CandlestickChart
          data={SETUP_CANDLES}
          xDataKey="label"
          height={340}
          fitOverlays
          onActiveIndexChange={handleActiveChange}
          label="Minh họa kèo BUY XAU/USD M15 hợp lưu 4 lớp chỉ báo"
        >
          <CandlestickChart.Grid />
          {showOb && (
            <CandlestickChart.Band
              top={2639.8}
              bottom={2636.2}
              color="success"
              opacity={0.16}
              label="Bullish +OB (2636.20–2639.80)"
            />
          )}
          <CandlestickChart.Candles />
          <CandlestickChart.XAxis />
          <CandlestickChart.YAxis format={(v) => Number(v).toFixed(2)} />
          <CandlestickChart.Tooltip formatValue={(v) => Number(v).toFixed(2)} />
          {showLevels && (
            <CandlestickChart.ReferenceLine
              y={2634.5}
              color="destructive"
              dashArray="4 3"
              label="PDL / SSL (2634.50)"
            />
          )}
          {showLevels && (
            <CandlestickChart.ReferenceLine
              y={2638.2}
              color="info"
              dashArray="5 3"
              label="VWAP & Pivot P (2638.20)"
            />
          )}
          {showOb && (
            <CandlestickChart.ReferenceLine
              y={2638.0}
              color="warning"
              dashArray="3 3"
              label="50% MT +OB (2638.00)"
            />
          )}
          {showLevels && (
            <CandlestickChart.ReferenceLine
              y={2650.5}
              color="primary"
              dashArray="4 3"
              label="TP1 / Pivot R1 (2650.50)"
            />
          )}
          {showLevels && (
            <CandlestickChart.ReferenceLine
              y={2662.5}
              color="success"
              dashArray=""
              label="TP2 / PDH (2662.50)"
            />
          )}
          {showExecution && (
            <CandlestickChart.ReferenceLine
              y={2630.5}
              color="destructive"
              dashArray="2 2"
              label="SL An toàn (2630.50)"
            />
          )}
          {showExecution && (
            <CandlestickChart.Marker
              index={6}
              color="destructive"
              label="Sweep SSL 2631.80"
            />
          )}
          {showExecution && (
            <CandlestickChart.Marker
              index={11}
              color="primary"
              label="Entry 2638.50"
            />
          )}
        </CandlestickChart>
      </Frame.Panel>

      <Frame.Footer className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-micro font-mono tabular-nums">
        <div className="p-2 rounded-lg bg-card border border-border-subtle">
          <span className="text-muted-foreground block">1. Bias (H4/H1)</span>
          <strong className="text-foreground">MTF 75% Bull · Trên EMA 89</strong>
        </div>
        <div className="p-2 rounded-lg bg-bear/8 border border-bear/25">
          <span className="text-bear block">2. Thanh khoản (London)</span>
          <strong className="text-foreground">Sweep PDL 2631.80 → Reclaim</strong>
        </div>
        <div className="p-2 rounded-lg bg-warn/8 border border-warn/25">
          <span className="text-warn block">3. Điểm Entry (M15)</span>
          <strong className="text-foreground">2638.50 · 50% MT + VWAP + P</strong>
        </div>
        <div className="p-2 rounded-lg bg-primary/8 border border-primary/25">
          <span className="text-primary block">4. Thực thi & R:R</span>
          <strong className="text-foreground">SL 2630.50 → TP2 2662.50 (3.0R)</strong>
        </div>
      </Frame.Footer>
    </Frame>
  );
}

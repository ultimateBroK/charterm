"use client";

import { useState, memo } from "react";
import { BarChart3Icon, TargetIcon, ZapIcon } from "lucide-react";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Frame } from "@/components/panelui/frame";
import {
  CandlestickChart,
  type CandlestickChartDatum,
} from "@/components/panelui/candlestick-chart";

type SmcCandle = {
  label: string;
  open: number;
  high: number;
  low: number;
  close: number;
};

const SMC_CANDLE_DATA: SmcCandle[] = [
  { label: "07:00", open: 1.0810, high: 1.0820, low: 1.0805, close: 1.0815 },
  { label: "08:00", open: 1.0815, high: 1.0824, low: 1.0808, close: 1.0822 },
  { label: "09:00", open: 1.0822, high: 1.0825, low: 1.0812, close: 1.0816 },
  { label: "10:00", open: 1.0816, high: 1.0821, low: 1.0802, close: 1.0806 },
  { label: "11:00", open: 1.0806, high: 1.0824, low: 1.0804, close: 1.0823 },
  { label: "12:00", open: 1.0823, high: 1.0825, low: 1.0809, close: 1.0812 },
  { label: "13:00", open: 1.0812, high: 1.0848, low: 1.0810, close: 1.0818 },
  { label: "14:00", open: 1.0818, high: 1.0822, low: 1.0785, close: 1.0789 },
  { label: "15:00", open: 1.0789, high: 1.0793, low: 1.0765, close: 1.0772 },
  { label: "16:00", open: 1.0772, high: 1.0790, low: 1.0768, close: 1.0786 },
  { label: "17:00", open: 1.0786, high: 1.0812, low: 1.0784, close: 1.0809 },
  { label: "18:00", open: 1.0809, high: 1.0814, low: 1.0788, close: 1.0792 },
  { label: "19:00", open: 1.0792, high: 1.0796, low: 1.0758, close: 1.0762 },
  { label: "20:00", open: 1.0762, high: 1.0768, low: 1.0736, close: 1.0741 },
  { label: "21:00", open: 1.0741, high: 1.0746, low: 1.0718, close: 1.0724 },
];

export const InteractiveSmcCandlestickChart = memo(
  function InteractiveSmcCandlestickChart() {
    const [showLiquidity, setShowLiquidity] = useState(true);
    const [showFvgCe, setShowFvgCe] = useState(true);
    const [activeBar, setActiveBar] = useState<SmcCandle | null>(null);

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
      });
    };

    return (
      <Frame variant="band">
        <Frame.Header>
          <Frame.Title className="flex items-center gap-2 text-xs sm:text-sm font-mono font-semibold">
            <BarChart3Icon className="size-3.5 text-primary shrink-0" />
            <span>Biểu Đồ Nến Tương Tác SMC (PanelUI Candlestick)</span>
          </Frame.Title>
          <Frame.Description className="text-micro font-mono">
            Kịch Bản Thực Chiến: EUR/USD • H1 Order Flow Delivery
          </Frame.Description>
          <Frame.Action>
            <ButtonGroup aria-label="Lớp phủ biểu đồ SMC">
              <Button
                variant="outline"
                size="xs"
                aria-pressed={showLiquidity}
                onClick={() => setShowLiquidity((v) => !v)}
                className="font-mono"
              >
                <TargetIcon className="size-3 text-bear" />
                <span>{showLiquidity ? "Ẩn BSL/SSL" : "Hiện BSL/SSL"}</span>
              </Button>
              <Button
                variant="outline"
                size="xs"
                aria-pressed={showFvgCe}
                onClick={() => setShowFvgCe((v) => !v)}
                className="font-mono"
              >
                <ZapIcon className="size-3 text-warn" />
                <span>{showFvgCe ? "Ẩn FVG CE" : "Hiện FVG CE"}</span>
              </Button>
            </ButtonGroup>
          </Frame.Action>
        </Frame.Header>

        <Frame.Panel className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2 px-2.5 py-1.5 rounded-lg bg-muted/40 text-micro font-mono tabular-nums text-muted-foreground border border-border-subtle">
            {activeBar ? (
              <div className="flex items-center gap-3 flex-wrap text-foreground">
                <span>
                  Giờ: <strong className="text-primary">{activeBar.label}</strong>
                </span>
                <span>O: <strong>{activeBar.open.toFixed(4)}</strong></span>
                <span>H: <strong>{activeBar.high.toFixed(4)}</strong></span>
                <span>L: <strong>{activeBar.low.toFixed(4)}</strong></span>
                <span>
                  C:{" "}
                  <strong className={activeBar.close >= activeBar.open ? "text-bull" : "text-bear"}>
                    {activeBar.close.toFixed(4)}
                  </strong>
                </span>
              </div>
            ) : (
              <span>Di chuyển chuột / chạm vào nến để xem chi tiết OHLC và vùng thanh khoản.</span>
            )}
          </div>

          <CandlestickChart
            data={SMC_CANDLE_DATA}
            xDataKey="label"
            height={320}
            fitOverlays
            onActiveIndexChange={handleActiveChange}
            label="EUR/USD H1 SMC Order Flow Delivery"
          >
            <CandlestickChart.Grid />
            <CandlestickChart.Candles />
            <CandlestickChart.XAxis />
            <CandlestickChart.YAxis format={(v) => Number(v).toFixed(4)} />
            <CandlestickChart.Tooltip formatValue={(v) => Number(v).toFixed(4)} />
            {showLiquidity && (
              <CandlestickChart.ReferenceLine
                y={1.0848}
                color="destructive"
                dashArray="4 3"
                label="BSL Sweep (1.0848)"
              />
            )}
            {showFvgCe && (
              <CandlestickChart.ReferenceLine
                y={1.0810}
                color="warning"
                dashArray="4 3"
                label="FVG 50% CE (1.0810)"
              />
            )}
            {showLiquidity && (
              <CandlestickChart.ReferenceLine
                y={1.0720}
                color="info"
                dashArray=""
                label="Target SSL (1.0720)"
              />
            )}
          </CandlestickChart>
        </Frame.Panel>

        <Frame.Footer className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-micro font-mono tabular-nums">
          <div className="p-2 rounded-lg bg-card border border-border-subtle">
            <span className="text-muted-foreground block">1. Accumulation</span>
            <strong className="text-foreground">Asian 1.0805–1.0825</strong>
          </div>
          <div className="p-2 rounded-lg bg-bear/8 border border-bear/25">
            <span className="text-bear block">2. Manipulation</span>
            <strong className="text-foreground">Sweep 1.0848 → CHoCH</strong>
          </div>
          <div className="p-2 rounded-lg bg-warn/8 border border-warn/25">
            <span className="text-warn block">3. Retest POI</span>
            <strong className="text-foreground">50% CE FVG 1.0810</strong>
          </div>
          <div className="p-2 rounded-lg bg-info/8 border border-info/25">
            <span className="text-info block">4. Distribution</span>
            <strong className="text-foreground">Hit SSL 1.0720</strong>
          </div>
        </Frame.Footer>
      </Frame>
    );
  },
);

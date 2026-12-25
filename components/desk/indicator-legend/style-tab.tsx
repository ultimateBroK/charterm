"use client";

import { cn } from "@/lib/utils";
import type { IndicatorKey, IndicatorVisibility } from "@/lib/desk/indicator-profiles";
import type { IndicatorMutedMap, IndicatorParams } from "@/lib/desk/indicator-params";
import { Button } from "@/components/panelui/button";
import {
  COLOR_SWATCHES,
  LINE_WIDTH_OPTIONS,
  PIVOT_WIDTH_OPTIONS,
} from "./constants";
import {
  CHIP_ACTIVE_NEUTRAL,
  CHIP_IDLE_NEUTRAL,
  FROSTED_PANEL_CARD,
  LineStyleSelector,
  ToggleRow,
} from "./primitives";

export interface IndicatorStyleTabProps {
  indicatorKey: IndicatorKey;
  indicators: IndicatorVisibility;
  onIndicatorsChange: (next: IndicatorVisibility) => void;
  muted: IndicatorMutedMap;
  onToggleMuted: (key: IndicatorKey) => void;
  params: IndicatorParams;
  onParamsChange: (next: IndicatorParams) => void;
  isVi: boolean;
}

export function IndicatorStyleTab({
  indicatorKey,
  indicators,
  onIndicatorsChange,
  muted,
  onToggleMuted,
  params,
  onParamsChange,
  isVi,
}: IndicatorStyleTabProps) {
  return (
    <div className="space-y-2.5">
      {/* Core Visibility Switches */}
      <div className={cn("divide-y divide-border/60 rounded-lg overflow-hidden", FROSTED_PANEL_CARD)}>
        <ToggleRow
          label={isVi ? "Kích hoạt chỉ báo" : "Enable Indicator"}
          description={isVi ? "Gắn vào danh sách chỉ báo biểu đồ" : "Keep attached on chart"}
          checked={Boolean(indicators[indicatorKey])}
          onCheckedChange={(checked) =>
            onIndicatorsChange({ ...indicators, [indicatorKey]: checked })
          }
        />
        <ToggleRow
          label={isVi ? "Hiển thị trên biểu đồ" : "Show on chart"}
          description={isVi ? "Ẩn tạm lớp vẽ mà không gỡ chỉ báo" : "Mute plot without removing"}
          checked={Boolean(indicators[indicatorKey]) && !muted[indicatorKey]}
          disabled={!indicators[indicatorKey]}
          onCheckedChange={() => onToggleMuted(indicatorKey)}
        />
      </div>

      {/* Indicator-Specific Style & Label Options */}
      {indicatorKey === "pp" && (
        <>
          <div className={cn("divide-y divide-border/60 rounded-lg overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label={isVi ? "Hiện nhãn mức (P, R1, S1...)" : "Show Level Labels (P, R1...)"}
              checked={params.pp.showLabels}
              onCheckedChange={(showLabels) =>
                onParamsChange({ ...params, pp: { ...params.pp, showLabels } })
              }
            />
            <ToggleRow
              label={isVi ? "Hiện giá trên đường" : "Show Price Values"}
              checked={params.pp.showPrices}
              onCheckedChange={(showPrices) =>
                onParamsChange({ ...params, pp: { ...params.pp, showPrices } })
              }
            />
          </div>

          <LineStyleSelector
            label={isVi ? "Kiểu nét đường Pivot" : "Pivot Line Style"}
            value={params.pp.lineStyle}
            isVi={isVi}
            onChange={(lineStyle) =>
              onParamsChange({ ...params, pp: { ...params.pp, lineStyle } })
            }
          />

          <div className={cn("rounded-lg p-2.5 space-y-1.5", FROSTED_PANEL_CARD)}>
            <div className="text-xs font-semibold text-foreground">
              {isVi ? "Độ dày đường Pivot" : "Pivot Line Width"}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {PIVOT_WIDTH_OPTIONS.map((w) => (
                <Button
                  key={w}
                  aria-pressed={params.pp.lineWidth === w}
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    onParamsChange({ ...params, pp: { ...params.pp, lineWidth: w } })
                  }
                  className={cn(
                    "h-7 rounded-lg text-[11px] font-mono",
                    params.pp.lineWidth === w ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
                  )}
                >
                  {w}px
                </Button>
              ))}
            </div>
          </div>
        </>
      )}

      {indicatorKey === "ema" && (
        <>
          <div className={cn("rounded-lg overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label={isVi ? "Hiện nhãn giá trên trục Y" : "Show Y-Axis Price Label"}
              checked={params.ema.showPriceLine}
              onCheckedChange={(showPriceLine) =>
                onParamsChange({ ...params, ema: { ...params.ema, showPriceLine } })
              }
            />
          </div>

          <LineStyleSelector
            label={isVi ? "Kiểu nét đường EMA" : "EMA Line Style"}
            value={params.ema.lineStyle}
            isVi={isVi}
            onChange={(lineStyle) =>
              onParamsChange({ ...params, ema: { ...params.ema, lineStyle } })
            }
          />

          <div className={cn("rounded-lg p-2.5 space-y-1.5", FROSTED_PANEL_CARD)}>
            <div className="text-xs font-semibold text-foreground">
              {isVi ? "Độ dày đường" : "Line Width"}
            </div>
            <div className="grid grid-cols-5 gap-1">
              {LINE_WIDTH_OPTIONS.map((w) => (
                <Button
                  key={w}
                  aria-pressed={params.ema.lineWidth === w}
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    onParamsChange({ ...params, ema: { ...params.ema, lineWidth: w } })
                  }
                  className={cn(
                    "h-7 rounded-lg text-[11px] font-mono",
                    params.ema.lineWidth === w ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
                  )}
                >
                  {w === 0 ? "Auto" : `${w}px`}
                </Button>
              ))}
            </div>
          </div>
        </>
      )}

      {indicatorKey === "vwap" && (
        <>
          <div className={cn("rounded-lg overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label={isVi ? "Tô nền mây giữa 2 dải ±σ" : "Fill Background Cloud"}
              checked={params.vwap.showCloud}
              disabled={!params.vwap.showBands}
              onCheckedChange={(showCloud) =>
                onParamsChange({ ...params, vwap: { ...params.vwap, showCloud } })
              }
            />
          </div>

          <div className={cn("rounded-lg p-2.5 space-y-1.5", FROSTED_PANEL_CARD)}>
            <div className="text-xs font-semibold text-foreground">
              {isVi ? "Độ dày đường VWAP" : "VWAP Line Width"}
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {([1, 1.5, 2, 2.5] as const).map((w) => (
                <Button
                  key={w}
                  aria-pressed={params.vwap.lineWidth === w}
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    onParamsChange({ ...params, vwap: { ...params.vwap, lineWidth: w } })
                  }
                  className={cn(
                    "h-7 rounded-lg text-[11px] font-mono",
                    params.vwap.lineWidth === w ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
                  )}
                >
                  {w}px
                </Button>
              ))}
            </div>
          </div>
        </>
      )}

      {indicatorKey === "trend_signals" && (
        <div className={cn("divide-y divide-border/60 rounded-lg overflow-hidden", FROSTED_PANEL_CARD)}>
          <ToggleRow
            label={isVi ? "Hiện bảng Signal Credibility & Win Rate" : "Show Signal Credibility & Win Rate HUD"}
            checked={params.trend_signals.showPerfTable}
            onCheckedChange={(showPerfTable) =>
              onParamsChange({
                ...params,
                trend_signals: { ...params.trend_signals, showPerfTable },
              })
            }
          />
          <ToggleRow
            label={isVi ? "Hiện hộp Kế hoạch Entry / SL / TP1–3" : "Show Active Entry / SL / TP Plan Box"}
            checked={params.trend_signals.showRrBox}
            onCheckedChange={(showRrBox) =>
              onParamsChange({
                ...params,
                trend_signals: { ...params.trend_signals, showRrBox },
              })
            }
          />
          <ToggleRow
            label={isVi ? "Đánh dấu chạm TP1 / TP2 / TP3 / SL / BE" : "Show TP1 / TP2 / TP3 / SL / BE Markers"}
            checked={params.trend_signals.showTpMarkers}
            onCheckedChange={(showTpMarkers) =>
              onParamsChange({
                ...params,
                trend_signals: { ...params.trend_signals, showTpMarkers },
              })
            }
          />
          <ToggleRow
            label={isVi ? "Hiện Dải Trailing Stop trên nến" : "Show Trailing Stop Line"}
            checked={params.trend_signals.showTrailLine}
            onCheckedChange={(showTrailLine) =>
              onParamsChange({
                ...params,
                trend_signals: { ...params.trend_signals, showTrailLine },
              })
            }
          />
        </div>
      )}

      {indicatorKey === "sr" && (
        <div className={cn("rounded-lg overflow-hidden", FROSTED_PANEL_CARD)}>
          <ToggleRow
            label={isVi ? "Hiện nhãn chất lượng trên vùng" : "Show Zone Quality Labels"}
            checked={params.sr.showLabels}
            onCheckedChange={(showLabels) =>
              onParamsChange({ ...params, sr: { ...params.sr, showLabels } })
            }
          />
        </div>
      )}

      {indicatorKey === "kz" && (
        <div className={cn("rounded-lg p-2.5 space-y-1.5", FROSTED_PANEL_CARD)}>
          <div className="text-xs font-semibold text-foreground">
            {isVi ? "Kiểu hiển thị Killzone" : "Killzone style"}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: "box", labelVi: "Khối giá", labelEn: "Price Box" },
                { id: "ribbon", labelVi: "Dải trên", labelEn: "Top Ribbon" },
              ] as const
            ).map((m) => (
              <Button
                key={m.id}
                aria-pressed={params.kz.displayMode === m.id}
                type="button"
                variant="outline"
                size="xs"
                onClick={() =>
                  onParamsChange({ ...params, kz: { ...params.kz, displayMode: m.id } })
                }
                className={cn(
                  "h-7 rounded-lg text-[11px]",
                  params.kz.displayMode === m.id ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
                )}
              >
                {isVi ? m.labelVi : m.labelEn}
              </Button>
            ))}
          </div>
        </div>
      )}

      {indicatorKey === "htf" && (
        <>
          <div className={cn("rounded-lg overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label={isVi ? "Hiện nhãn & giá bên phải" : "Show Labels & Prices"}
              checked={params.htf.showLabels}
              onCheckedChange={(showLabels) =>
                onParamsChange({ ...params, htf: { ...params.htf, showLabels } })
              }
            />
          </div>
          <LineStyleSelector
            label={isVi ? "Kiểu nét HTF" : "HTF Line Style"}
            value={params.htf.lineStyle}
            isVi={isVi}
            onChange={(lineStyle) =>
              onParamsChange({ ...params, htf: { ...params.htf, lineStyle } })
            }
          />
        </>
      )}

      {(indicatorKey === "ema" || indicatorKey === "vwap") && (
        <div className={cn("rounded-lg p-2.5 space-y-2", FROSTED_PANEL_CARD)}>
          <div className="text-[11px] font-semibold text-foreground">
            {isVi ? "Màu đường chỉ báo" : "Line Color"}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {COLOR_SWATCHES.map((hex) => {
              const currentColor =
                indicatorKey === "ema" ? params.ema.color : params.vwap.color;
              const active = currentColor === hex;
              return (
                <button
                  key={hex || "auto"}
                  aria-pressed={active}
                  aria-label={hex || (isVi ? "Tự động" : "Auto")}
                  type="button"
                  onClick={() => {
                    if (indicatorKey === "ema") {
                      onParamsChange({
                        ...params,
                        ema: { ...params.ema, color: hex },
                      });
                    } else {
                      onParamsChange({
                        ...params,
                        vwap: { ...params.vwap, color: hex },
                      });
                    }
                  }}
                  className={cn(
                    "h-6 rounded-md px-2 text-[11px] font-mono border transition-colors cursor-pointer flex items-center gap-1 focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "border-border-strong bg-foreground text-background font-semibold"
                      : "border-border bg-muted/50 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {hex ? (
                    <span
                      className="size-2.5 rounded-full ring-1 ring-black/15"
                      style={{ backgroundColor: hex }}
                    />
                  ) : (
                    <span>Auto</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

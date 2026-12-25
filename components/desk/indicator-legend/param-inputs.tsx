"use client";

import { cn } from "@/lib/utils";
import type { IndicatorKey } from "@/lib/desk/indicator-profiles";
import {
  PIVOT_LEVEL_KEYS,
  type IndicatorParams,
  type PivotLevelKey,
  type SrMethod,
  type VwapAnchor,
} from "@/lib/desk/indicator-params";
import type {
  TrendExecMode,
  TrendSignalEngine,
  TrendSignalSource,
  TrendSlCalcMode,
  TrendSlExitMode,
  TrendSlTrailMode,
  TrendTp3Action,
} from "@/lib/forex/indicators/suite/signals/trend-signals-pro";
import type { PivotMethod } from "@/lib/forex/indicators/pivot-points";
import { Button } from "@/components/panelui/button";
import { Select } from "@/components/panelui/select";
import { Slider } from "@/components/panelui/slider";
import { Switch } from "@/components/panelui/switch";
import {
  EMA_PERIOD_PRESETS,
  EMA_SOURCE_OPTIONS,
  PIVOT_ANCHORS,
  PIVOT_METHODS,
  formatMultiplier,
} from "./constants";
import {
  AutoOrCustomSwingControl,
  CHIP_ACTIVE_NEUTRAL,
  CHIP_IDLE_NEUTRAL,
  ConfigFieldRow,
  ConfigSection,
  FROSTED_PANEL_CARD,
  SegmentedTray,
  ToggleRow,
} from "./primitives";

export interface IndicatorParamInputsProps {
  indicatorKey: IndicatorKey;
  params: IndicatorParams;
  onParamsChange: (next: IndicatorParams) => void;
  isVi: boolean;
  pivotMethodSelectItems: Array<{ value: PivotMethod; label: string }>;
  trendEngineSelectItems: Array<{ value: TrendSignalEngine; label: string }>;
  trendTrailModeSelectItems: Array<{ value: TrendSlTrailMode; label: string }>;
}

export function IndicatorParamInputs({
  indicatorKey,
  params,
  onParamsChange,
  isVi,
  pivotMethodSelectItems,
  trendEngineSelectItems,
  trendTrailModeSelectItems,
}: IndicatorParamInputsProps) {
  switch (indicatorKey) {
    case "pp": {
      const setPivotLevel = (levelKey: PivotLevelKey, val: boolean) => {
        onParamsChange({
          ...params,
          pp: {
            ...params.pp,
            levels: {
              ...params.pp.levels,
              [levelKey]: val,
            },
          },
        });
      };

      const applyLevelPreset = (preset: "all" | "core" | "r1s1") => {
        const nextLevels = { ...params.pp.levels };
        for (const k of PIVOT_LEVEL_KEYS) {
          if (preset === "all") nextLevels[k] = true;
          else if (preset === "core") nextLevels[k] = k === "P" || k === "R1" || k === "S1" || k === "R2" || k === "S2" || k === "R3" || k === "S3";
          else nextLevels[k] = k === "P" || k === "R1" || k === "S1";
        }
        onParamsChange({
          ...params,
          pp: {
            ...params.pp,
            levels: nextLevels,
          },
        });
      };

      const levelColorClass = (k: PivotLevelKey, active: boolean) => {
        if (!active) return CHIP_IDLE_NEUTRAL;
        if (k === "P") return "border-warn/60 bg-warn/18 text-warn font-semibold";
        if (k.startsWith("R")) return "border-info/60 bg-info/18 text-info font-semibold";
        return "border-bear/60 bg-bear/18 text-bear font-semibold";
      };

      return (
        <div className="space-y-2.5">
          {/* Method & Timeframe Anchor */}
          <div className={cn("rounded-lg p-2.5 space-y-2.5", FROSTED_PANEL_CARD)}>
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-foreground">
                {isVi ? "Phương pháp tính Pivot" : "Pivot Type"}
              </div>
              <Select
                items={pivotMethodSelectItems}
                value={params.pp.method}
                onValueChange={(val) => {
                  if (!val) return;
                  onParamsChange({
                    ...params,
                    pp: { ...params.pp, method: val as PivotMethod },
                  });
                }}
              >
                <Select.Trigger size="sm" className="w-full h-auto min-h-8 py-1.5">
                  <Select.Value className="whitespace-normal leading-snug" />
                </Select.Trigger>
                <Select.Content className="z-[120]">
                  {PIVOT_METHODS.map((m) => (
                    <Select.Item key={m.value} value={m.value}>
                      {isVi ? m.labelVi : m.labelEn}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-foreground">
                {isVi ? "Khung thời gian neo" : "Pivots Timeframe"}
              </div>
              <div className="grid grid-cols-4 gap-1">
                {PIVOT_ANCHORS.map((a) => (
                  <Button
                    key={a.value}
                    aria-pressed={params.pp.anchor === a.value}
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() =>
                      onParamsChange({
                        ...params,
                        pp: { ...params.pp, anchor: a.value },
                      })
                    }
                    className={cn(
                      "h-8 px-1 rounded-md text-[11px]",
                      params.pp.anchor === a.value ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
                    )}
                  >
                    {isVi ? a.labelVi : a.labelEn}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          {/* Specific Pivot Lines Show/Hide Controls */}
          <div className={cn("rounded-lg p-2.5 space-y-2", FROSTED_PANEL_CARD)}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-foreground">
                {isVi ? "Các mức Pivot" : "Pivot levels"}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => applyLevelPreset("r1s1")}
                  className="h-8 px-1.5 text-[11px] font-mono text-muted-foreground hover:text-foreground"
                >
                  P·1
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => applyLevelPreset("core")}
                  className="h-8 px-1.5 text-[11px] font-mono text-muted-foreground hover:text-foreground"
                >
                  P·1-3
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => applyLevelPreset("all")}
                  className="h-8 px-1.5 text-[11px] font-mono text-muted-foreground hover:text-foreground"
                >
                  {isVi ? "Tất cả" : "All"}
                </Button>
              </div>
            </div>

            {/* P center line + R1..R5 / S1..S5 pairs */}
            <div className="space-y-1.5">
              <Button
                type="button"
                variant="outline"
                size="xs"
                fullWidth
                aria-pressed={params.pp.levels.P}
                data-testid="pivot-level-toggle-P"
                onClick={() => setPivotLevel("P", !params.pp.levels.P)}
                className={cn(
                  "h-7 rounded-lg text-[11px] font-mono justify-between px-2.5",
                  levelColorClass("P", params.pp.levels.P),
                )}
              >
                <span>{isVi ? "P (Trục Pivot trung tâm)" : "P (Central Pivot)"}</span>
                <span>{params.pp.levels.P ? (isVi ? "Hiện" : "ON") : (isVi ? "Ẩn" : "OFF")}</span>
              </Button>

              <div className="grid grid-cols-5 gap-1">
                {(["R1", "R2", "R3", "R4", "R5"] as const).map((k) => {
                  const active = params.pp.levels[k];
                  return (
                    <Button
                      key={k}
                      type="button"
                      variant="outline"
                      size="xs"
                      aria-pressed={active}
                      data-testid={`pivot-level-toggle-${k}`}
                      onClick={() => setPivotLevel(k, !active)}
                      className={cn(
                        "h-7 rounded-md text-[11px] font-mono justify-center",
                        levelColorClass(k, active),
                      )}
                    >
                      {k}
                    </Button>
                  );
                })}
              </div>

              <div className="grid grid-cols-5 gap-1">
                {(["S1", "S2", "S3", "S4", "S5"] as const).map((k) => {
                  const active = params.pp.levels[k];
                  return (
                    <Button
                      key={k}
                      type="button"
                      variant="outline"
                      size="xs"
                      aria-pressed={active}
                      data-testid={`pivot-level-toggle-${k}`}
                      onClick={() => setPivotLevel(k, !active)}
                      className={cn(
                        "h-7 rounded-md text-[11px] font-mono justify-center",
                        levelColorClass(k, active),
                      )}
                    >
                      {k}
                    </Button>
                  );
                })}
              </div>
            </div>

            <div className="pt-1 border-t border-border/50">
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-muted-foreground">
                  {isVi ? "Chỉ hiện R4–R5/S4–S5 khi giá chạm R3/S3" : "Auto-reveal R4–R5/S4–S5 near R3/S3"}
                </span>
                <Switch
                  checked={params.pp.autoRevealExtended}
                  onCheckedChange={(autoRevealExtended) =>
                    onParamsChange({
                      ...params,
                      pp: { ...params.pp, autoRevealExtended },
                    })
                  }
                  label={isVi ? "Tự động mở rộng R4-R5/S4-S5" : "Auto-reveal R4-R5/S4-S5"}
                />
              </div>
            </div>
          </div>

          {/* History & Period Options */}
          <div className={cn("divide-y divide-border/60 rounded-lg overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label={isVi ? "Hiển thị các phiên quá khứ" : "Show Historical Pivots"}
              description={isVi ? "Tắt để chỉ giữ phiên hiện tại cho gọn biểu đồ" : "Disable to show current period only"}
              checked={params.pp.showHistory}
              onCheckedChange={(showHistory) =>
                onParamsChange({ ...params, pp: { ...params.pp, showHistory } })
              }
            />
            {params.pp.showHistory && (
              <div className="p-2.5">
                <Slider
                  variant="fill"
                  size="sm"
                  color="neutral"
                  label={isVi ? "Số phiên lịch sử" : "Number of Pivots Back"}
                  min={1}
                  max={60}
                  step={1}
                  value={params.pp.maxHistory}
                  onValueChange={(next) =>
                    onParamsChange({
                      ...params,
                      pp: { ...params.pp, maxHistory: Number(next) },
                    })
                  }
                />
              </div>
            )}
            <ToggleRow
              label={isVi ? "Đường phân cách phiên (dọc)" : "Period Vertical Dividers"}
              checked={params.pp.showDividers}
              onCheckedChange={(showDividers) =>
                onParamsChange({ ...params, pp: { ...params.pp, showDividers } })
              }
            />
          </div>
        </div>
      );
    }

    case "sr":
      return (
        <div className="space-y-2.5">
          <div className={cn("rounded-lg p-2.5 space-y-1.5", FROSTED_PANEL_CARD)}>
            <div className="text-xs font-semibold text-foreground">
              {isVi ? "Thuật toán phát hiện vùng" : "Detection Method"}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: "aio_pattern", labelVi: "AIO Pattern + Swing", labelEn: "AIO Pattern" },
                  { id: "swing_cluster", labelVi: "Swing Cluster", labelEn: "Swing Cluster" },
                ] as const satisfies ReadonlyArray<{
                  id: SrMethod;
                  labelVi: string;
                  labelEn: string;
                }>
              ).map((m) => (
                <Button
                  key={m.id}
                  aria-pressed={params.sr.method === m.id}
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    onParamsChange({ ...params, sr: { ...params.sr, method: m.id } })
                  }
                  className={cn(
                    "h-7 px-2 rounded-lg text-[11px] justify-center",
                    params.sr.method === m.id ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
                  )}
                >
                  {isVi ? m.labelVi : m.labelEn}
                </Button>
              ))}
            </div>
          </div>

          <AutoOrCustomSwingControl
            label={isVi ? "Độ dài Swing (Nến)" : "Swing Length (Bars)"}
            value={params.sr.swingLength}
            min={2}
            max={20}
            defaultCustom={5}
            isVi={isVi}
            onChange={(swingLength) =>
              onParamsChange({ ...params, sr: { ...params.sr, swingLength } })
            }
          />

          <div className={cn("rounded-lg p-2.5", FROSTED_PANEL_CARD)}>
            <Slider
              variant="fill"
              size="sm"
              color="neutral"
              label={isVi ? "Số vùng tối đa" : "Max Levels"}
              min={3}
              max={30}
              step={1}
              value={params.sr.maxLevels}
              onValueChange={(next) =>
                onParamsChange({
                  ...params,
                  sr: { ...params.sr, maxLevels: Number(next) },
                })
              }
            />
          </div>

          <div className={cn("divide-y divide-border/60 rounded-lg overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label={isVi ? "Vùng Hỗ Trợ (Support)" : "Show Support Zones"}
              checked={params.sr.showSupport}
              onCheckedChange={(showSupport) =>
                onParamsChange({ ...params, sr: { ...params.sr, showSupport } })
              }
            />
            <ToggleRow
              label={isVi ? "Vùng Kháng Cự (Resistance)" : "Show Resistance Zones"}
              checked={params.sr.showResistance}
              onCheckedChange={(showResistance) =>
                onParamsChange({ ...params, sr: { ...params.sr, showResistance } })
              }
            />
            <ToggleRow
              label={isVi ? "Chỉ giữ vùng phản ứng cao (★)" : "High-Reaction Zones Only (★)"}
              description={isVi ? "Lọc bỏ vùng B-tier yếu để giảm nhiễu" : "Hide weaker B-tier bands"}
              checked={params.sr.highReactionOnly}
              onCheckedChange={(highReactionOnly) =>
                onParamsChange({ ...params, sr: { ...params.sr, highReactionOnly } })
              }
            />
          </div>
        </div>
      );

    case "ema":
      return (
        <div className="space-y-2.5">
          <div className={cn("rounded-lg p-2.5 space-y-2", FROSTED_PANEL_CARD)}>
            <Slider
              variant="fill"
              size="sm"
              color="neutral"
              label={isVi ? "Chu kỳ EMA" : "EMA Length"}
              min={5}
              max={300}
              step={1}
              value={params.ema.period}
              onValueChange={(next) =>
                onParamsChange({
                  ...params,
                  ema: { ...params.ema, period: Number(next) },
                })
              }
            />
            <div className="flex flex-wrap gap-1">
              {EMA_PERIOD_PRESETS.map((p) => (
                <Button
                  key={p}
                  aria-pressed={params.ema.period === p}
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    onParamsChange({ ...params, ema: { ...params.ema, period: p } })
                  }
                  className={cn(
                    "h-6 px-2 rounded-md text-[11px] font-mono",
                    params.ema.period === p ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
                  )}
                >
                  EMA {p}
                </Button>
              ))}
            </div>
          </div>

          <div className={cn("rounded-lg p-2.5 space-y-1.5", FROSTED_PANEL_CARD)}>
            <div className="text-xs font-semibold text-foreground">
              {isVi ? "Nguồn giá tính toán (Source)" : "Price Source"}
            </div>
            <div className="grid grid-cols-4 gap-1">
              {EMA_SOURCE_OPTIONS.map((src) => (
                <Button
                  key={src.value}
                  aria-pressed={params.ema.source === src.value}
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    onParamsChange({
                      ...params,
                      ema: { ...params.ema, source: src.value },
                    })
                  }
                  className={cn(
                    "h-7 rounded-lg text-[11px] font-mono",
                    params.ema.source === src.value ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
                  )}
                >
                  {src.label}
                </Button>
              ))}
            </div>
          </div>
        </div>
      );

    case "vwap":
      return (
        <div className="space-y-2.5">
          <div className={cn("rounded-lg p-2.5 space-y-1.5", FROSTED_PANEL_CARD)}>
            <div className="text-xs font-semibold text-foreground">
              {isVi ? "Chu kỳ neo (Anchor Period)" : "Anchor Period"}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: "Daily", labelVi: "Theo Ngày (Daily)", labelEn: "Daily" },
                  { id: "Weekly", labelVi: "Theo Tuần (Weekly)", labelEn: "Weekly" },
                ] as const satisfies ReadonlyArray<{
                  id: VwapAnchor;
                  labelVi: string;
                  labelEn: string;
                }>
              ).map((a) => (
                <Button
                  key={a.id}
                  aria-pressed={params.vwap.anchor === a.id}
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    onParamsChange({ ...params, vwap: { ...params.vwap, anchor: a.id } })
                  }
                  className={cn(
                    "h-7 rounded-lg text-[11px]",
                    params.vwap.anchor === a.id ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
                  )}
                >
                  {isVi ? a.labelVi : a.labelEn}
                </Button>
              ))}
            </div>
          </div>

          <div className={cn("divide-y divide-border/60 rounded-lg overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label={isVi ? "Đường VWAP trung tâm" : "Center VWAP Line"}
              checked={params.vwap.showVwapLine}
              onCheckedChange={(showVwapLine) =>
                onParamsChange({ ...params, vwap: { ...params.vwap, showVwapLine } })
              }
            />
            <div className="p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">
                  {isVi ? "Dải độ lệch chuẩn #1 (±σ)" : "StdDev Bands #1 (±σ)"}
                </span>
                <Switch
                  checked={params.vwap.showBands}
                  onCheckedChange={(showBands) =>
                    onParamsChange({ ...params, vwap: { ...params.vwap, showBands } })
                  }
                  label={isVi ? "Hiện dải độ lệch ±σ" : "Show ±σ Bands"}
                />
              </div>

              {params.vwap.showBands && (
                <Slider
                  variant="fill"
                  size="sm"
                  color="neutral"
                  label={isVi ? "Hệ số độ lệch #1" : "Multiplier #1"}
                  min={0.5}
                  max={3.0}
                  step={0.25}
                  value={params.vwap.stdevMult}
                  format={(v) => `±${v.toFixed(2)}σ`}
                  onValueChange={(next) =>
                    onParamsChange({
                      ...params,
                      vwap: { ...params.vwap, stdevMult: Number(next) },
                    })
                  }
                />
              )}
            </div>

            {params.vwap.showBands && (
              <div className="p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    {isVi ? "Dải độ lệch chuẩn #2 (Mở rộng)" : "StdDev Bands #2 (Outer)"}
                  </span>
                  <Switch
                    checked={params.vwap.showBand2}
                    onCheckedChange={(showBand2) =>
                      onParamsChange({ ...params, vwap: { ...params.vwap, showBand2 } })
                    }
                    label={isVi ? "Dải độ lệch #2" : "StdDev Bands #2"}
                  />
                </div>

                {params.vwap.showBand2 && (
                  <Slider
                    variant="fill"
                    size="sm"
                    color="neutral"
                    label={isVi ? "Hệ số độ lệch #2" : "Multiplier #2"}
                    min={1.0}
                    max={4.0}
                    step={0.25}
                    value={params.vwap.stdevMult2}
                    format={(v) => `±${v.toFixed(2)}σ`}
                    onValueChange={(next) =>
                      onParamsChange({
                        ...params,
                        vwap: { ...params.vwap, stdevMult2: Number(next) },
                      })
                    }
                  />
                )}
              </div>
            )}
          </div>
        </div>
      );

    case "ob":
      return (
        <div className="space-y-2.5">
          <AutoOrCustomSwingControl
            label={isVi ? "Độ dài Swing SMC" : "SMC Swing Length"}
            value={params.ob.swingLen}
            min={3}
            max={20}
            defaultCustom={5}
            isVi={isVi}
            onChange={(swingLen) =>
              onParamsChange({ ...params, ob: { ...params.ob, swingLen } })
            }
          />
          <div className={cn("rounded-lg p-2.5", FROSTED_PANEL_CARD)}>
            <Slider
              variant="fill"
              size="sm"
              color="neutral"
              label={isVi ? "Số khối OB/BB tối đa" : "Max Order Blocks"}
              min={4}
              max={40}
              step={2}
              value={params.ob.maxCount}
              onValueChange={(next) =>
                onParamsChange({
                  ...params,
                  ob: { ...params.ob, maxCount: Number(next) },
                })
              }
            />
          </div>
          <div className={cn("divide-y divide-border/60 rounded-lg overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label={isVi ? "Order Blocks (+OB / -OB)" : "Order Blocks (+OB / -OB)"}
              checked={params.ob.showOb}
              onCheckedChange={(showOb) =>
                onParamsChange({ ...params, ob: { ...params.ob, showOb } })
              }
            />
            <ToggleRow
              label={isVi ? "Breaker Blocks (+BB / -BB)" : "Breaker Blocks (+BB / -BB)"}
              checked={params.ob.showBreaker}
              onCheckedChange={(showBreaker) =>
                onParamsChange({ ...params, ob: { ...params.ob, showBreaker } })
              }
            />
            <ToggleRow
              label={isVi ? "Fair Value Gaps (+FVG / -FVG)" : "Fair Value Gaps (+FVG / -FVG)"}
              checked={params.ob.showFvg}
              onCheckedChange={(showFvg) =>
                onParamsChange({ ...params, ob: { ...params.ob, showFvg } })
              }
            />
            <ToggleRow
              label={isVi ? "Đường giữa 50% MT / CE" : "50% Mean Threshold / CE Line"}
              checked={params.ob.showMidline}
              onCheckedChange={(showMidline) =>
                onParamsChange({ ...params, ob: { ...params.ob, showMidline } })
              }
            />
          </div>
        </div>
      );

    case "liq":
      return (
        <div className="space-y-2.5">
          <AutoOrCustomSwingControl
            label={isVi ? "Độ dài Swing thanh khoản" : "Liquidity Swing Length"}
            value={params.liq.swingLen}
            min={3}
            max={15}
            defaultCustom={5}
            isVi={isVi}
            onChange={(swingLen) =>
              onParamsChange({ ...params, liq: { ...params.liq, swingLen } })
            }
          />
          <div className={cn("rounded-lg p-2.5 space-y-2", FROSTED_PANEL_CARD)}>
            <Slider
              variant="fill"
              size="sm"
              color="neutral"
              label={isVi ? "Số vùng BSL/SSL mỗi bên" : "Max Pools / Side"}
              min={2}
              max={12}
              step={1}
              value={params.liq.maxPoolsPerSide}
              onValueChange={(next) =>
                onParamsChange({
                  ...params,
                  liq: { ...params.liq, maxPoolsPerSide: Number(next) },
                })
              }
            />
            <Slider
              variant="fill"
              size="sm"
              color="neutral"
              label={isVi ? "Số Sweep lịch sử" : "Max Swept Events"}
              min={1}
              max={12}
              step={1}
              value={params.liq.maxSweptEvents}
              onValueChange={(next) =>
                onParamsChange({
                  ...params,
                  liq: { ...params.liq, maxSweptEvents: Number(next) },
                })
              }
            />
          </div>
          <div className={cn("divide-y divide-border/60 rounded-lg overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label={isVi ? "Buy-Side Liquidity (BSL · Đỉnh)" : "Buy-Side Liquidity (BSL)"}
              checked={params.liq.showBsl}
              onCheckedChange={(showBsl) =>
                onParamsChange({ ...params, liq: { ...params.liq, showBsl } })
              }
            />
            <ToggleRow
              label={isVi ? "Sell-Side Liquidity (SSL · Đáy)" : "Sell-Side Liquidity (SSL)"}
              checked={params.liq.showSsl}
              onCheckedChange={(showSsl) =>
                onParamsChange({ ...params, liq: { ...params.liq, showSsl } })
              }
            />
            <ToggleRow
              label={isVi ? "Cảnh báo đang quét thanh khoản" : "Live Sweeping Alerts"}
              checked={params.liq.showLiveSweeps}
              onCheckedChange={(showLiveSweeps) =>
                onParamsChange({ ...params, liq: { ...params.liq, showLiveSweeps } })
              }
            />
            <ToggleRow
              label={isVi ? "Vệt Sweep đã quét gần đây" : "Historical Swept Trails"}
              checked={params.liq.showSweptTrails}
              onCheckedChange={(showSweptTrails) =>
                onParamsChange({ ...params, liq: { ...params.liq, showSweptTrails } })
              }
            />
          </div>
        </div>
      );

    case "kz":
      return (
        <div className="space-y-2.5">
          <div className={cn("rounded-lg p-2.5", FROSTED_PANEL_CARD)}>
            <Slider
              variant="fill"
              size="sm"
              color="neutral"
              label={isVi ? "Số phiên lịch sử tối đa" : "Max Session Boxes"}
              min={20}
              max={300}
              step={10}
              value={params.kz.maxSessions}
              onValueChange={(next) =>
                onParamsChange({
                  ...params,
                  kz: { ...params.kz, maxSessions: Number(next) },
                })
              }
            />
          </div>
          <div className={cn("divide-y divide-border/60 rounded-lg overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label={isVi ? "Phiên Á (Asia 20:00–00:00 NY)" : "Asia Session"}
              checked={params.kz.showAsia}
              onCheckedChange={(showAsia) =>
                onParamsChange({ ...params, kz: { ...params.kz, showAsia } })
              }
            />
            <ToggleRow
              label={isVi ? "Phiên Âu (London 02:00–05:00 NY)" : "London Session"}
              checked={params.kz.showLondon}
              onCheckedChange={(showLondon) =>
                onParamsChange({ ...params, kz: { ...params.kz, showLondon } })
              }
            />
            <ToggleRow
              label={isVi ? "Phiên Mỹ (NY AM & NY PM)" : "New York (AM & PM)"}
              checked={params.kz.showNy}
              onCheckedChange={(showNy) =>
                onParamsChange({ ...params, kz: { ...params.kz, showNy } })
              }
            />
            <ToggleRow
              label={isVi ? "Đường giữa 50% hộp phiên" : "50% Session Midline"}
              checked={params.kz.showMidline}
              onCheckedChange={(showMidline) =>
                onParamsChange({ ...params, kz: { ...params.kz, showMidline } })
              }
            />
          </div>
        </div>
      );

    case "structure":
      return (
        <div className="space-y-2.5">
          <AutoOrCustomSwingControl
            label={isVi ? "Độ nhạy Swing cấu trúc" : "Structure Swing Length"}
            value={params.structure.swingLen}
            min={3}
            max={20}
            defaultCustom={5}
            isVi={isVi}
            onChange={(swingLen) =>
              onParamsChange({
                ...params,
                structure: { ...params.structure, swingLen },
              })
            }
          />
          <div className={cn("rounded-lg p-2.5", FROSTED_PANEL_CARD)}>
            <Slider
              variant="fill"
              size="sm"
              color="neutral"
              label={isVi ? "Số mốc cấu trúc tối đa" : "Max Structure Events"}
              min={4}
              max={20}
              step={1}
              value={params.structure.maxEvents}
              onValueChange={(next) =>
                onParamsChange({
                  ...params,
                  structure: { ...params.structure, maxEvents: Number(next) },
                })
              }
            />
          </div>
          <div className={cn("divide-y divide-border/60 rounded-lg overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label="BOS (Break of Structure)"
              checked={params.structure.showBos}
              onCheckedChange={(showBos) =>
                onParamsChange({ ...params, structure: { ...params.structure, showBos } })
              }
            />
            <ToggleRow
              label="CHoCH (Change of Character)"
              checked={params.structure.showChoch}
              onCheckedChange={(showChoch) =>
                onParamsChange({ ...params, structure: { ...params.structure, showChoch } })
              }
            />
            <ToggleRow
              label="MSS ⚡ (Market Structure Shift)"
              checked={params.structure.showMss}
              onCheckedChange={(showMss) =>
                onParamsChange({ ...params, structure: { ...params.structure, showMss } })
              }
            />
            <ToggleRow
              label={isVi ? "Đường cân bằng EQ 50%" : "Equilibrium 50% Ray"}
              checked={params.structure.showEq50}
              onCheckedChange={(showEq50) =>
                onParamsChange({ ...params, structure: { ...params.structure, showEq50 } })
              }
            />
          </div>
        </div>
      );

    case "htf":
      return (
        <div className={cn("divide-y divide-border/60 rounded-lg overflow-hidden", FROSTED_PANEL_CARD)}>
          <ToggleRow
            label={isVi ? "Đỉnh/Đáy ngày trước (PDH / PDL)" : "Previous Day (PDH / PDL)"}
            checked={params.htf.showPdhPdl}
            onCheckedChange={(showPdhPdl) =>
              onParamsChange({ ...params, htf: { ...params.htf, showPdhPdl } })
            }
          />
          <ToggleRow
            label={isVi ? "Đỉnh/Đáy 2 ngày (2D High / Low)" : "2-Day High / Low"}
            checked={params.htf.show2d}
            onCheckedChange={(show2d) =>
              onParamsChange({ ...params, htf: { ...params.htf, show2d } })
            }
          />
          <ToggleRow
            label={isVi ? "Đỉnh/Đáy tuần trước (PWH / PWL)" : "Previous Week (PWH / PWL)"}
            checked={params.htf.showPwhPwl}
            onCheckedChange={(showPwhPwl) =>
              onParamsChange({ ...params, htf: { ...params.htf, showPwhPwl } })
            }
          />
        </div>
      );

    case "orb_fvg":
      return (
        <div className={cn("rounded-lg overflow-hidden", FROSTED_PANEL_CARD)}>
          <ToggleRow
            label={isVi ? "Hiện bảng thống kê ORB HUD" : "Show ORB Stats HUD"}
            description={isVi ? "Hiển thị winrate, R:R và trạng thái phiên NY" : "Display live winrate, R:R & NY phase"}
            checked={params.orb_fvg.showStatsHud}
            onCheckedChange={(showStatsHud) =>
              onParamsChange({ ...params, orb_fvg: { showStatsHud } })
            }
          />
        </div>
      );

    case "mtf_dash":
      return (
        <div className={cn("rounded-lg overflow-hidden", FROSTED_PANEL_CARD)}>
          <ToggleRow
            label={isVi ? "Chế độ gọn" : "Compact Mode"}
            description={isVi ? "Thu gọn ma trận đa khung m1–h4" : "Compact multi-timeframe m1–h4 view"}
            checked={params.mtf_dash.compactMode}
            onCheckedChange={(compactMode) =>
              onParamsChange({ ...params, mtf_dash: { compactMode } })
            }
          />
        </div>
      );

    case "breaks":
      return (
        <div className={cn("divide-y divide-border/60 rounded-lg overflow-hidden", FROSTED_PANEL_CARD)}>
          <ToggleRow
            label={isVi ? "Hiển thị nhãn thời gian" : "Show Break Labels"}
            checked={params.breaks.showLabels}
            onCheckedChange={(showLabels) =>
              onParamsChange({ ...params, breaks: { ...params.breaks, showLabels } })
            }
          />
          <ToggleRow
            label={isVi ? "Đường kẻ hết phiên / sang ngày mới" : "Session & Day Break Lines"}
            checked={params.breaks.showSessionBreaks}
            onCheckedChange={(showSessionBreaks) =>
              onParamsChange({ ...params, breaks: { ...params.breaks, showSessionBreaks } })
            }
          />
          <ToggleRow
            label={isVi ? "Vùng nghỉ cuối tuần lịch sử" : "Historical Weekend Gaps"}
            checked={params.breaks.showHistoricalGaps}
            onCheckedChange={(showHistoricalGaps) =>
              onParamsChange({ ...params, breaks: { ...params.breaks, showHistoricalGaps } })
            }
          />
          <ToggleRow
            label={isVi ? "Vùng đóng cửa hiện tại (Live Halt)" : "Live Market Closure Shade"}
            checked={params.breaks.showLiveHalt}
            onCheckedChange={(showLiveHalt) =>
              onParamsChange({ ...params, breaks: { ...params.breaks, showLiveHalt } })
            }
          />
        </div>
      );

    case "trend_signals": {
      const ts = params.trend_signals;
      const updateTs = (patch: Partial<IndicatorParams["trend_signals"]>) => {
        const changed = (
          Object.keys(patch) as Array<keyof IndicatorParams["trend_signals"]>
        ).some((k) => patch[k] !== ts[k]);
        if (!changed) return;
        onParamsChange({ ...params, trend_signals: { ...ts, ...patch } });
      };

      return (
        <div className="space-y-3">
          {/* 1. Signal Engine & Sensitivity */}
          <ConfigSection
            title={isVi ? "Thuật toán và độ nhạy" : "Engine & Sensitivity"}
          >
            <ConfigFieldRow
              label={isVi ? "Thuật toán tín hiệu" : "Signal Engine"}
              stacked
            >
              <Select
                items={trendEngineSelectItems}
                value={ts.engine}
                onValueChange={(val) => {
                  if (val && val !== ts.engine) {
                    updateTs({ engine: val as TrendSignalEngine });
                  }
                }}
              >
                <Select.Trigger size="sm" className="w-full h-auto min-h-8 py-1.5 text-xs">
                  <Select.Value className="whitespace-normal leading-snug" />
                </Select.Trigger>
                <Select.Content className="z-[120]">
                  {trendEngineSelectItems.map((m) => (
                    <Select.Item key={m.value} value={m.value}>
                      {m.label}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </ConfigFieldRow>

            <div className="px-3 py-2.5 space-y-2.5">
              <Slider
                variant="fill"
                size="sm"
                color="neutral"
                label={isVi ? "Hệ số độ nhạy ATR" : "Sensitivity (ATR Mult)"}
                min={0.5}
                max={10.0}
                step={0.1}
                value={ts.sensitivity}
                format={formatMultiplier}
                onValueChange={(next) => updateTs({ sensitivity: Number(next) })}
              />
              <Slider
                variant="fill"
                size="sm"
                color="neutral"
                label={isVi ? "Chu kỳ ATR" : "ATR Lookback"}
                min={1}
                max={50}
                step={1}
                value={ts.atrLen}
                onValueChange={(next) => updateTs({ atrLen: Number(next) })}
              />
            </div>

            <ConfigFieldRow label={isVi ? "Nguồn giá" : "Price Source"}>
              <SegmentedTray<TrendSignalSource>
                value={ts.source}
                cols={3}
                onChange={(source) => updateTs({ source })}
                options={[
                  { id: "close", label: "Close" },
                  { id: "hl2", label: "HL2" },
                  { id: "hlc3", label: "HLC3" },
                ]}
              />
            </ConfigFieldRow>

            <div>
              <ToggleRow
                label={isVi ? "Làm mượt SuperSmoother" : "Ehlers SuperSmoother"}
                checked={ts.smoothFilter}
                onCheckedChange={(smoothFilter) => updateTs({ smoothFilter })}
              />
              {ts.smoothFilter && (
                <div className="px-3 pb-2.5 pt-0.5">
                  <Slider
                    variant="fill"
                    size="sm"
                    color="neutral"
                    label={isVi ? "Chu kỳ làm mượt" : "Smooth Length"}
                    min={1}
                    max={50}
                    step={1}
                    value={ts.smoothLen}
                    onValueChange={(next) => updateTs({ smoothLen: Number(next) })}
                  />
                </div>
              )}
            </div>
          </ConfigSection>

          {/* 2. Anti-Whipsaw & Trend Continuation */}
          <ConfigSection
            title={isVi ? "Chống nhiễu và bồi lệnh" : "Anti-Whipsaw & Continuation"}
          >
            <ConfigFieldRow
              label={isVi ? "Xác nhận đảo chiều" : "Reversal Confirmation"}
              hint={isVi ? "Lọc tín hiệu đảo chiều giả" : "Prevent 1-bar spike flips"}
              stacked
            >
              <SegmentedTray<number>
                value={ts.confirmBars}
                cols={3}
                onChange={(confirmBars) => updateTs({ confirmBars })}
                options={[
                  { id: 1, label: isVi ? "1 nến (Gốc)" : "1 bar (Raw)" },
                  { id: 2, label: isVi ? "2 nến" : "2 bars" },
                  { id: 3, label: isVi ? "3 nến" : "3 bars" },
                ]}
              />
            </ConfigFieldRow>

            <ConfigFieldRow
              label={isVi ? "Bộ lọc xu hướng lớn" : "Macro Trend Filter"}
              hint={isVi ? "Theo xu hướng EMA" : "Filter counter-trend flips"}
              stacked
            >
              <SegmentedTray<number>
                value={ts.trendBiasLen}
                cols={4}
                onChange={(trendBiasLen) => updateTs({ trendBiasLen })}
                options={[
                  { id: 0, label: isVi ? "Tắt" : "Off" },
                  { id: 50, label: "EMA 50" },
                  { id: 89, label: "EMA 89" },
                  { id: 200, label: "EMA 200" },
                ]}
              />
            </ConfigFieldRow>

            <ToggleRow
              label={isVi ? "Bồi lệnh hồi trong Trend (BUY+/SELL+)" : "Trend Pullback Re-Entry (BUY+/SELL+)"}
              description={
                isVi
                  ? "Tạo thêm tín hiệu thuận trend khi giá hồi về EMA21 sau khi đóng lệnh"
                  : "Fire continuation signal on EMA21 pullbacks in active trend"
              }
              checked={ts.reentryPullback}
              onCheckedChange={(reentryPullback) => updateTs({ reentryPullback })}
            />
          </ConfigSection>

          {/* 3. SL, Trailing & Execution Plan */}
          <ConfigSection
            title={isVi ? "Quản lý lệnh và SL/TP" : "SL & Trade Execution"}
          >
            <ConfigFieldRow
              label={isVi ? "Cách tính SL ban đầu" : "Initial SL Basis"}
              stacked
            >
              <SegmentedTray<TrendSlCalcMode>
                value={ts.slCalcMode}
                cols={3}
                onChange={(slCalcMode) => updateTs({ slCalcMode })}
                options={[
                  { id: "trail_atr", label: "Trailing ATR" },
                  { id: "swing", label: isVi ? "Đỉnh/Đáy" : "Swing H/L" },
                  { id: "atr_mult", label: "ATR ×" },
                ]}
              />
              {ts.slCalcMode === "swing" && (
                <div className="pt-1.5">
                  <Slider
                    variant="fill"
                    size="sm"
                    color="neutral"
                    label={isVi ? "Số nến tìm Đỉnh/Đáy" : "Swing Lookback"}
                    min={2}
                    max={20}
                    step={1}
                    value={ts.slLookback}
                    onValueChange={(next) => updateTs({ slLookback: Number(next) })}
                  />
                </div>
              )}
              {ts.slCalcMode === "atr_mult" && (
                <div className="pt-1.5">
                  <Slider
                    variant="fill"
                    size="sm"
                    color="neutral"
                    label={isVi ? "Hệ số SL ATR" : "SL ATR Multiplier"}
                    min={0.5}
                    max={5.0}
                    step={0.1}
                    value={ts.slAtrMult}
                    format={formatMultiplier}
                    onValueChange={(next) => updateTs({ slAtrMult: Number(next) })}
                  />
                </div>
              )}
            </ConfigFieldRow>

            <ConfigFieldRow
              label={isVi ? "Cơ chế dời SL" : "SL Trailing Mode"}
              stacked
            >
              <Select
                items={trendTrailModeSelectItems}
                value={ts.slTrailMode}
                onValueChange={(val) => {
                  if (val && val !== ts.slTrailMode) {
                    updateTs({ slTrailMode: val as TrendSlTrailMode });
                  }
                }}
              >
                <Select.Trigger size="sm" className="w-full h-auto min-h-8 py-1.5 text-xs">
                  <Select.Value className="whitespace-normal leading-snug" />
                </Select.Trigger>
                <Select.Content className="z-[120]">
                  {trendTrailModeSelectItems.map((m) => (
                    <Select.Item key={m.value} value={m.value}>
                      {m.label}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </ConfigFieldRow>

            <ConfigFieldRow
              label={isVi ? "Điều kiện chạm SL" : "SL Trigger"}
            >
              <SegmentedTray<TrendSlExitMode>
                value={ts.slExitMode}
                cols={2}
                onChange={(slExitMode) => updateTs({ slExitMode })}
                options={[
                  { id: "wick", label: isVi ? "Râu (H/L)" : "Wick" },
                  { id: "close", label: isVi ? "Đóng nến" : "Close" },
                ]}
              />
            </ConfigFieldRow>

            <ConfigFieldRow
              label={isVi ? "Luồng vào lệnh" : "Trade Execution"}
            >
              <SegmentedTray<TrendExecMode>
                value={ts.tradeExecMode}
                cols={2}
                onChange={(tradeExecMode) => updateTs({ tradeExecMode })}
                options={[
                  { id: "reverse", label: isVi ? "Đảo chiều" : "Reverse" },
                  { id: "wait_exit", label: isVi ? "Chờ SL/TP" : "Wait Exit" },
                ]}
              />
            </ConfigFieldRow>

            <ConfigFieldRow
              label={isVi ? "Xử lý tại TP3" : "Action at TP3"}
              stacked
            >
              <SegmentedTray<TrendTp3Action>
                value={ts.tp3Action}
                cols={3}
                onChange={(tp3Action) => updateTs({ tp3Action })}
                options={[
                  { id: "exit_full", label: isVi ? "Chốt hết" : "Exit Full" },
                  { id: "trailing_runner", label: isVi ? "Gồng Runner" : "Runner" },
                  { id: "lock_tp1", label: isVi ? "Khóa TP1" : "Lock TP1" },
                ]}
              />
            </ConfigFieldRow>

            <ToggleRow
              label={isVi ? "Dời SL về Hòa Vốn (BE) tại TP1" : "Move SL to Breakeven at TP1"}
              checked={ts.enableBe}
              onCheckedChange={(enableBe) => updateTs({ enableBe })}
            />
            <ToggleRow
              label={isVi ? "Khóa lãi TP1 khi chạm TP2" : "Lock TP1 Profit at TP2"}
              checked={ts.enableTrailTp2}
              onCheckedChange={(enableTrailTp2) => updateTs({ enableTrailTp2 })}
            />
          </ConfigSection>
        </div>
      );
    }
  }
}

"use client";

import { Micro } from "@/components/panelui/micro";
import {
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  TargetIcon,
  ZapIcon,
  TrendingUpIcon,
  ClockIcon,
  InfoIcon,
} from "lucide-react";
import {
  getModelNewsRule,
  getModelHoldingRule,
  getModelResetTime,
  getProductNewsRule,
  getProductWeekendRule,
} from "@/lib/mt5/risk-calc";
import { cn } from "@/lib/utils";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { RangeMeter } from "@/components/panelui/range-meter";
import { Frame } from "@/components/panelui/frame";
import { formatCurrency } from "@/lib/mt5/format";
import type { RiskCardModel } from "./risk-guard-card";
import { riskStatusToMeterColor } from "./risk-meter-color";

export function RiskPlaybook({ model }: { model: RiskCardModel }) {
  const {
    isFullView, risk, isVi, displayFirmShort, drawdownBadgeLabel, localeKey, liveCountdown,
    assetsList, config, handleSelectAssetClass, isDark, theme, effectiveAccentColor,
    displayFirmName,
  } = model;

  return (
    <>
      {/* Band 2: Asymmetric 12-Col Tactical Workspace (Survival & Budget + Unified Rules & Asset Playbook) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch min-w-0">
        {isFullView && (() => {
          const corridorMin = risk.maxDrawdown.breachThresholdLevel;
          const rawTargetCap =
            risk.profitTarget.targetAmount > 0
              ? risk.accountStartingCapital + risk.profitTarget.targetAmount
              : risk.accountStartingCapital * 1.1;
          const corridorMax = Math.max(corridorMin + 1, rawTargetCap, risk.currentEquity);
          const clampedEquity = Math.min(corridorMax, Math.max(corridorMin, risk.currentEquity));
          const dailyFloorMarker =
            risk.daily.breachThresholdLevel > corridorMin &&
            risk.daily.breachThresholdLevel < corridorMax
              ? risk.daily.breachThresholdLevel
              : undefined;
          const oneR = Math.max(1, risk.config.oneRAmount);
          const targetRRemaining =
            risk.profitTarget.targetAmount > 0
              ? risk.profitTarget.remainingAmount / oneR
              : null;
          const runwayRows = [
            {
              id: "daily-runway",
              label: isVi ? "Đệm R trong ngày" : "Daily R Runway",
              valueText: `${risk.daily.remainingInR.toFixed(1)}R`,
              pct: risk.daily.bufferPercent,
              tone: riskStatusToMeterColor(risk.daily.status),
              toneCls:
                risk.daily.status === "safe"
                  ? "text-bull"
                  : risk.daily.status === "warning"
                    ? "text-warn"
                    : "text-bear",
            },
            {
              id: "max-runway",
              label: isVi ? "Đệm R toàn tài khoản" : "Max DD R Runway",
              valueText: `${risk.maxDrawdown.remainingInR.toFixed(1)}R`,
              pct: risk.maxDrawdown.bufferPercent,
              tone: riskStatusToMeterColor(risk.maxDrawdown.status),
              toneCls:
                risk.maxDrawdown.status === "safe"
                  ? "text-bull"
                  : risk.maxDrawdown.status === "warning"
                    ? "text-warn"
                    : "text-bear",
            },
            {
              id: "target-runway",
              label: isVi ? "Tiến độ" : "Target Progress",
              valueText:
                targetRRemaining != null
                  ? risk.profitTarget.isAchieved
                    ? isVi
                      ? "Đạt 100%"
                      : "Achieved"
                    : `${targetRRemaining.toFixed(1)}R ${isVi ? "còn lại" : "to go"}`
                  : isVi
                    ? "Không áp Target"
                    : "Funded",
              pct: risk.profitTarget.progressPercent,
              tone: "info" as const,
              toneCls: risk.profitTarget.isAchieved ? "text-bull" : "text-info",
            },
          ];

          return (
            <Frame
              variant="band"
              data-slot="risk-survival-meters"
              className="lg:col-span-7 flex flex-col min-w-0"
            >
              <Frame.Header className="py-2 px-3">
                <Frame.Title className="text-xs font-semibold">
                  {isVi ? "Hành lang sinh tồn & Ngân sách R" : "Survival Corridor & Risk Budget"}
                </Frame.Title>
                <Frame.Action>
                  <Micro size="compact" className="h-8 font-mono tabular-nums">
                    <Micro.Ring
                      value={risk.safetyScore}
                      tone={riskStatusToMeterColor(risk.overallStatus)}
                      label={isVi ? "Điểm an toàn" : "Safety score"}
                    />
                    <Micro.Text value={`${isVi ? "An toàn" : "Safety"} ${risk.safetyScore}/100`} />
                  </Micro>
                </Frame.Action>
              </Frame.Header>

              <Frame.Panel className="flex-1 flex flex-col justify-between divide-y divide-border/60 p-0">
                {/* Section A: Equity buffer */}
                <div className="p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="size-6 rounded-md bg-bull/15 text-bull ring-1 ring-bull/30 flex items-center justify-center shrink-0">
                        <TrendingUpIcon className="size-3.5" />
                      </div>
                      <h4 className="text-xs font-semibold text-foreground">
                        {isVi ? "Khoảng an toàn của vốn" : "Equity Corridor & Survival Meter"}
                      </h4>
                    </div>
                    <span className="text-micro font-mono tabular-nums text-muted-foreground">
                      Equity: <strong className="text-bull">{formatCurrency(risk.currentEquity)}</strong>
                    </span>
                  </div>

                  <div className="px-0.5">
                    <RangeMeter
                      size="compact"
                      ticks={39}
                      min={corridorMin}
                      max={corridorMax}
                      value={clampedEquity}
                      marker={dailyFloorMarker}
                      color={riskStatusToMeterColor(risk.overallStatus)}
                      label={isVi ? "Vị trí Equity hiện tại trong hành lang rủi ro" : "Current equity position within survival corridor"}
                      formatValue={(v) => formatCurrency(v)}
                    />
                    <RangeMeter.Scale
                      className="mt-1 font-mono text-micro tabular-nums"
                      start={`Hard Stop ${formatCurrency(corridorMin, { roundWhole: true })}`}
                      end={`${
                        risk.profitTarget.targetAmount > 0
                          ? isVi
                            ? "Mục tiêu"
                            : "Target"
                          : isVi
                            ? "Mốc +10%"
                            : "+10% Ref"
                      } ${formatCurrency(corridorMax, { roundWhole: true })}`}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-2 border-t border-border/40 text-micro font-mono tabular-nums text-muted-foreground">
                    <span>
                      {isVi ? "Sàn ngày:" : "Daily floor:"}{" "}
                      <strong className="text-foreground">{formatCurrency(risk.daily.breachThresholdLevel)}</strong>
                    </span>
                    <span>
                      {isVi ? "Vốn gốc:" : "Initial:"}{" "}
                      <strong className="text-foreground">{formatCurrency(risk.accountStartingCapital, { roundWhole: true })}</strong>
                    </span>
                    <span>
                      Equity:{" "}
                      <strong className="text-bull">{formatCurrency(risk.currentEquity)}</strong>
                    </span>
                  </div>
                </div>

                {/* Section B: R-Multiple Runway & Risk Budget */}
                <div className="p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="size-6 rounded-md bg-primary/15 text-primary ring-1 ring-primary/30 flex items-center justify-center shrink-0">
                        <SlidersHorizontalIcon className="size-3.5" />
                      </div>
                      <h4 className="text-xs font-semibold text-foreground">
                        {isVi ? "Độ bền R-Multiple & Ngân sách rủi ro" : "R-Multiple Runway & Risk Budget"}
                      </h4>
                    </div>
                    <span className="font-mono text-micro font-semibold px-2 py-0.5 rounded bg-muted/50 border border-border/50 text-foreground tabular-nums shrink-0">
                      1R = ${oneR}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {runwayRows.map((row) => {
                      const clampedPct = Math.min(100, Math.max(0, row.pct));
                      return (
                        <div key={row.id} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-micro font-mono tabular-nums">
                            <span className="text-muted-foreground truncate">{row.label}</span>
                            <span className={cn("font-bold shrink-0", row.toneCls)}>
                              {row.valueText} ({clampedPct.toFixed(0)}%)
                            </span>
                          </div>
                          <Micro.Progress
                            value={clampedPct}
                            max={100}
                            ticks={20}
                            tone={row.tone}
                            aria-label={row.label}
                            aria-valuetext={`${row.valueText} (${clampedPct.toFixed(0)}%)`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </Frame.Panel>
            </Frame>
          );
        })()}

        {/* Right Rail: Unified Firm Rules & Asset Class Playbook */}
        <Frame
          variant="band"
          className={cn(isFullView ? "lg:col-span-5 flex flex-col min-w-0" : "lg:col-span-12 flex flex-col min-w-0")}
        >
          <Frame.Header className="py-2 px-3">
            <Frame.Title className="text-xs font-semibold">
              {isVi ? `Quy định ${displayFirmShort} & Cỡ lệnh` : `${displayFirmShort} Rules & Asset Sizing`}
            </Frame.Title>
            <Frame.Action>
              <span className="font-mono text-micro text-muted-foreground">
                {drawdownBadgeLabel}
              </span>
            </Frame.Action>
          </Frame.Header>

          <Frame.Panel className="flex-1 flex flex-col divide-y divide-border/60 p-0">
            {/* Firm Rules 2x2 Hairline Matrix */}
            {(risk.selectedModel || risk.config.firm === "propr") && (
              <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:[&>*:nth-child(odd)]:border-r sm:[&>*:nth-child(n+3)]:border-t divide-border/60 text-xs">
                <div className="flex items-start gap-2.5 p-3 min-w-0">
                  <div className="size-6 rounded-md bg-muted/50 text-muted-foreground ring-1 ring-border-subtle flex items-center justify-center shrink-0 mt-0.5">
                    <ShieldCheckIcon className="size-3.5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-muted-foreground block text-micro font-bold">
                      {isVi ? "Cơ chế Drawdown" : "Drawdown Rule"}
                    </span>
                    <div className="text-xs font-semibold text-foreground leading-snug">
                      <span>{drawdownBadgeLabel}</span>
                      <span className="text-muted-foreground font-mono text-micro ml-1">
                        ({risk.config.maxDailyLossPercent}% / {risk.config.maxTotalLossPercent}%)
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3 min-w-0">
                  <div className="size-6 rounded-md bg-muted/50 text-muted-foreground ring-1 ring-border-subtle flex items-center justify-center shrink-0 mt-0.5">
                    <ClockIcon className="size-3.5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-muted-foreground block text-micro font-bold">
                      {isVi ? "Giờ Reset ngày" : "Daily Reset"}
                    </span>
                    <span
                      className="text-foreground font-semibold font-mono text-xs block"
                      title={`${(isVi ? risk.resetInfo?.ruleExplanationVi : risk.resetInfo?.ruleExplanationEn) || ""} (${
                        risk.config.firm === "propr"
                          ? isVi
                            ? "Giờ UTC cố định (Không đổi DST)"
                            : "Fixed UTC (No DST)"
                          : risk.resetInfo?.isDstActive
                            ? isVi
                              ? "Đang áp dụng giờ mùa hè DST"
                              : "Daylight Saving active"
                            : isVi
                              ? "Giờ mùa đông tiêu chuẩn"
                              : "Standard winter time"
                      })`}
                    >
                      {risk.resetInfo?.resetTimeFormatted || getModelResetTime(risk.selectedModel, localeKey)}
                      {liveCountdown ? ` (${isVi ? `Còn ${liveCountdown}` : `${liveCountdown} left`})` : ""}
                    </span>
                    <span className="text-micro text-muted-foreground font-mono block">
                      {risk.config.firm === "propr"
                        ? isVi
                          ? "Giờ UTC cố định (Không đổi DST)"
                          : "Fixed UTC (No DST)"
                        : risk.resetInfo?.isDstActive
                          ? isVi
                            ? "Giờ mùa hè (DST)"
                            : "Daylight Saving (DST)"
                          : isVi
                            ? "Giờ mùa đông tiêu chuẩn"
                            : "Standard winter time"}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3 min-w-0">
                  <div className="size-6 rounded-md bg-muted/50 text-muted-foreground ring-1 ring-border-subtle flex items-center justify-center shrink-0 mt-0.5">
                    <ZapIcon className="size-3.5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-muted-foreground block text-micro font-bold">
                      {isVi ? "Luật Tin tức" : "News Rule"}
                    </span>
                    <span className="text-foreground font-semibold text-xs leading-snug block" title={getModelNewsRule(risk.selectedModel, localeKey)}>
                      {getModelNewsRule(risk.selectedModel, localeKey)}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3 min-w-0">
                  <div className="size-6 rounded-md bg-muted/50 text-muted-foreground ring-1 ring-border-subtle flex items-center justify-center shrink-0 mt-0.5">
                    <InfoIcon className="size-3.5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-muted-foreground block text-micro font-bold">
                      {isVi ? "Quy định giữ lệnh" : "Holding Rule"}
                    </span>
                    <span className="text-foreground font-semibold text-xs leading-snug block" title={getModelHoldingRule(risk.selectedModel, localeKey)}>
                      {getModelHoldingRule(risk.selectedModel, localeKey)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Asset Class Selector + Sizing + Product Rules & Capital Tip */}
            <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                <ButtonGroup
                  aria-label={isVi ? "Nhóm sản phẩm giao dịch" : "Asset class"}
                  className="w-full overflow-x-auto scrollbar-none"
                >
                  {assetsList.map((asset) => {
                    const Icon = asset.icon;
                    const isSelected = (config.activeAssetClass || "forex") === asset.id;
                    return (
                      <Button
                        key={asset.id}
                        variant="ghost"
                        size="xs"
                        aria-pressed={isSelected}
                        onClick={() => handleSelectAssetClass(asset.id)}
                        className="h-9 sm:h-7 flex-1 gap-1.5 px-1 sm:px-2 text-micro sm:text-xs font-medium select-none"
                      >
                        <Icon className={cn("hidden sm:block size-3.5", isSelected ? "text-primary" : "text-current")} />
                        <span>{isVi ? asset.labelVi.split("(")[0].trim() : asset.labelEn}</span>
                      </Button>
                    );
                  })}
                </ButtonGroup>

                {/* Attached Asset Sizing Strip */}
                <div className="grid grid-cols-3 divide-x divide-border/60 rounded-lg border border-border/70 bg-muted/25 text-micro font-mono tabular-nums">
                  <div className="px-2.5 py-1.5 min-w-0">
                    <span className="text-muted-foreground block text-micro uppercase">
                      {isVi ? "Đòn bẩy" : "Leverage"}
                    </span>
                    <strong className="text-foreground font-semibold block">
                      {risk.activeProductRule.maxLeverage}
                    </strong>
                  </div>
                  <div className="px-2.5 py-1.5 min-w-0">
                    <span className="text-muted-foreground block text-micro uppercase">
                      {isVi ? "Max Lot" : "Max Lot"}
                    </span>
                    <strong className="text-foreground font-semibold block">
                      {risk.activeProductRule.maxRecommendedLots} lots
                    </strong>
                  </div>
                  <div className="px-2.5 py-1.5 min-w-0">
                    <span className="text-muted-foreground block text-micro uppercase">
                      {isVi ? "1R đề xuất" : "Rec 1R"}
                    </span>
                    <strong className="text-foreground font-semibold block">
                      {risk.activeProductRule.recommendedRiskPerTrade}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Product News & Weekend + Capital Allocation Tip */}
              <div className="space-y-2.5 pt-2 border-t border-border/40">
                <div className="space-y-1">
                  <div className="font-bold text-foreground flex items-center gap-2 text-xs">
                    <div
                      className="size-5 rounded flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: isDark ? `${theme.accentColor}18` : `${effectiveAccentColor}15`,
                        color: effectiveAccentColor,
                        boxShadow: `inset 0 0 0 1px ${effectiveAccentColor}35`,
                      }}
                    >
                      <ShieldCheckIcon className="size-3" />
                    </div>
                    <span className="whitespace-normal text-left">
                      {isVi ? `Quy định tin tức & cuối tuần (${displayFirmName})` : `News & Weekend Rules (${displayFirmName})`}
                    </span>
                  </div>
                  <div className="space-y-0.5 text-muted-foreground text-micro leading-snug">
                    <div>
                      • <strong className="text-foreground font-semibold">{isVi ? "Tin tức:" : "News:"}</strong>{" "}
                      {getProductNewsRule(risk.activeProductRule, isVi ? "vi" : "en")}
                    </div>
                    <div>
                      • <strong className="text-foreground font-semibold">{isVi ? "Cuối tuần:" : "Weekend:"}</strong>{" "}
                      {getProductWeekendRule(risk.activeProductRule, isVi ? "vi" : "en")}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-border/40 space-y-1">
                  <div className="font-bold text-foreground flex items-center gap-1.5 text-micro">
                    <TargetIcon className="size-3.5 text-muted-foreground shrink-0" />
                    <span className="truncate">
                      {isVi ? "Khuyến nghị quản trị vốn cho sản phẩm" : "Capital Allocation Tip"}
                    </span>
                  </div>
                  <p className="text-muted-foreground text-micro leading-snug">
                    {isVi
                      ? `Với ${risk.activeProductRule.nameVi}, rủi ro tối ưu ${risk.activeProductRule.recommendedRiskPerTrade}. Đệm ngày ${formatCurrency(risk.daily.bufferRemaining)} → tối đa ${Math.max(1, Math.min(3, Math.floor(risk.daily.bufferRemaining / (risk.config.oneRAmount || 500))))} vị thế chuẩn.`
                      : `For ${risk.activeProductRule.name}, risk ${risk.activeProductRule.recommendedRiskPerTrade}. Daily buffer ${formatCurrency(risk.daily.bufferRemaining)} → max ${Math.max(1, Math.min(3, Math.floor(risk.daily.bufferRemaining / (risk.config.oneRAmount || 500))))} standard position(s).`}
                  </p>
                </div>
              </div>
            </div>
          </Frame.Panel>
        </Frame>
      </div>
    </>
  );
}

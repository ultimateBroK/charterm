"use client";

import { useMemo, useState } from "react";
import { Tabs } from "@/components/panelui/tabs";
import type {
  ExnessAccountInfo,
  ExnessHmrPeriod,
  ExnessInstrumentConditions,
  ExnessLimits,
} from "@/lib/exness/types";
import {
  exnessHasEnabledSession,
  exnessTripleSwapDay,
  formatExnessCountdown,
  formatExnessDuration,
  formatExnessHmrWindow,
  getNextExnessOpenMs,
  groupExnessSessionsByDay,
  parseExnessHmrPeriods,
  type ExnessTzMode,
} from "./exness-calc";

export type ContractDetailsTab = "specs" | "hmr" | "sessions";
type HmrFilter = "impacting" | "regular" | "periodic" | "all";

function SpecSection({
  title,
  rows,
}: {
  title: string;
  rows: Array<[string, string]>;
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-muted/20 dark:bg-white/[0.015] overflow-hidden">
      <div className="border-b border-border/45 px-3 py-1.5 text-micro font-semibold text-muted-foreground">
        {title}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2">
        {rows.map(([label, value], idx) => (
          <div
            key={label}
            className={
              "flex items-center justify-between gap-2 px-3 py-1.5 text-micro border-b border-border/40 last:border-b-0 " +
              (idx % 2 === 0 ? "sm:border-r sm:border-border/40" : "") +
              (idx >= rows.length - 2 ? " sm:border-b-0" : "")
            }
          >
            <span className="font-sans text-muted-foreground shrink-0">{label}</span>
            <span className="font-mono font-medium tabular-nums text-foreground text-right truncate">
              {value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ExnessContractDetailsBody({
  cond,
  account,
  hmrPeriods,
  limits,
  leverage,
  isVi,
  defaultTab = "specs",
  serverTimeMs,
}: {
  cond: ExnessInstrumentConditions | null | undefined;
  account?: ExnessAccountInfo;
  hmrPeriods: ExnessHmrPeriod[];
  limits?: ExnessLimits | null;
  leverage: number;
  isVi: boolean;
  defaultTab?: ContractDetailsTab;
  serverTimeMs?: number;
}) {
  const tradeEnabled = cond?.tradeMode === "enabled";
  const nowMs = serverTimeMs && serverTimeMs > 0 ? serverTimeMs : Date.now();
  const parsedHmr = useMemo(
    () => parseExnessHmrPeriods(hmrPeriods, leverage, nowMs, tradeEnabled),
    [hmrPeriods, leverage, nowMs, tradeEnabled],
  );
  const impactingCount = useMemo(
    () => parsedHmr.filter((p) => p.impactsAccount).length,
    [parsedHmr],
  );
  const regularCount = useMemo(
    () => parsedHmr.filter((p) => p.kind === "regular").length,
    [parsedHmr],
  );
  const periodicCount = parsedHmr.length - regularCount;
  const activeHmrCount = useMemo(
    () => parsedHmr.filter((p) => p.isActive && p.impactsAccount).length,
    [parsedHmr],
  );
  const minImpactingLev = useMemo(() => {
    let min = Infinity;
    for (const p of parsedHmr) {
      if (p.impactsAccount && p.leverageNum !== null && p.leverageNum < min) {
        min = p.leverageNum;
      }
    }
    return Number.isFinite(min) ? min : null;
  }, [parsedHmr]);

  const [tab, setTab] = useState<ContractDetailsTab>(defaultTab);
  const [hmrFilter, setHmrFilter] = useState<HmrFilter>(
    impactingCount > 0 ? "impacting" : regularCount > 0 ? "regular" : "all",
  );
  const [tzMode, setTzMode] = useState<ExnessTzMode>("local");

  const filteredHmr = useMemo(() => {
    if (hmrFilter === "impacting") return parsedHmr.filter((p) => p.impactsAccount);
    if (hmrFilter === "regular") return parsedHmr.filter((p) => p.kind === "regular");
    if (hmrFilter === "periodic") return parsedHmr.filter((p) => p.kind === "periodic");
    return parsedHmr;
  }, [parsedHmr, hmrFilter]);

  const groupedSessions = useMemo(
    () => (cond ? groupExnessSessionsByDay(cond.tradeSessions, tzMode, isVi) : []),
    [cond, tzMode, isVi],
  );

  if (!cond) {
    return (
      <p className="text-caption text-muted-foreground">
        {isVi
          ? "Chưa tải được thông số hợp đồng từ Broker API."
          : "Contract conditions have not loaded from Broker API yet."}
      </p>
    );
  }

  const isCloseOnly = cond.tradeMode === "close_only";
  const hasEnabled = exnessHasEnabledSession(cond);
  const nextOpenMs = !tradeEnabled && !isCloseOnly && hasEnabled ? getNextExnessOpenMs(cond, nowMs) : null;
  const reopenCountdown = nextOpenMs ? formatExnessCountdown(nextOpenMs - nowMs, isVi) : null;

  const sessionLabel = tradeEnabled
    ? isVi ? "Đang mở" : "Open"
    : isCloseOnly
      ? isVi ? "Chỉ đóng lệnh" : "Close only"
      : cond.tradeSessions.length > 0 && !hasEnabled
        ? isVi ? "Không khả dụng" : "Unavailable"
        : reopenCountdown
          ? isVi ? `Đóng cửa, mở sau ${reopenCountdown}` : `Closed, opens in ${reopenCountdown}`
          : isVi ? "Đóng cửa" : "Closed";

  const pointSize = (10 ** -Math.max(0, cond.pointDigits)).toFixed(cond.pointDigits);
  const sizingRows: Array<[string, string]> = [
    [isVi ? "Quy mô hợp đồng" : "Contract size", cond.contractSize || "—"],
    ["Tick size", pointSize],
    [isVi ? "Lot tối thiểu / tối đa" : "Minimum / Maximum lot", `${cond.volumeMin} / ${cond.volumeMax}`],
    [isVi ? "Bước khối lượng" : "Volume step", `${cond.volumeStep} lot`],
    [isVi ? "Khớp lệnh" : "Execution", cond.execMode || "—"],
    [isVi ? "Cách tính" : "Calc mode", cond.calcMode || "—"],
  ];

  const marginRows: Array<[string, string]> = [
    [isVi ? "Đòn bẩy tài khoản" : "Account leverage", `1:${leverage}`],
    [isVi ? "Tiền tệ ký quỹ" : "Margin currency", cond.marginCurrency || "—"],
    [isVi ? "Hệ số ký quỹ" : "Margin factor", `${cond.marginPercent || "1"}×`],
    [isVi ? "Swap mua / bán" : "Swap buy / sell", `${cond.swapLong || "0"} / ${cond.swapShort || "0"} ${isVi ? "điểm" : "points"}`],
    ["Swap ×3", exnessTripleSwapDay(cond)],
    [
      "Margin call / Stop-out",
      `${account?.marginCallLevel ?? "—"}% / ${account?.stopoutLevel ?? "—"}%`,
    ],
  ];

  const localTzShort = (() => {
    const offMin = -new Date().getTimezoneOffset();
    const sign = offMin >= 0 ? "+" : "-";
    const h = Math.floor(Math.abs(offMin) / 60);
    return `UTC${sign}${h}`;
  })();

  const tzToggle = (
    <Tabs
      variant="segmented"
      value={tzMode}
      onValueChange={(v) => v && setTzMode(v as ExnessTzMode)}
      className="gap-0 shrink-0"
    >
      <Tabs.List aria-label={isVi ? "Múi giờ" : "Timezone"} className="rounded-lg p-0.5">
        <Tabs.Trigger value="local" className="h-5 rounded-md px-1.5 font-mono text-micro">
          {localTzShort}
        </Tabs.Trigger>
        <Tabs.Trigger value="utc" className="h-5 rounded-md px-1.5 font-mono text-micro">
          UTC
        </Tabs.Trigger>
      </Tabs.List>
    </Tabs>
  );

  return (
    <div className="space-y-3 text-caption">
      {/* Compact Session Summary Card */}
      <div className="rounded-xl border border-border/65 bg-muted/25 dark:bg-white/[0.02] overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-border/45 px-3 py-2">
          <span className="inline-flex min-w-0 items-center gap-1.5 text-micro font-medium text-foreground">
            <span
              aria-hidden="true"
              className={
                "size-1.5 shrink-0 rounded-full " +
                (tradeEnabled
                  ? "bg-bull"
                  : isCloseOnly
                    ? "bg-warn"
                    : "bg-muted-foreground/70")
              }
            />
            <span className="truncate">{sessionLabel}</span>
          </span>
          <span className="font-mono text-micro tabular-nums text-muted-foreground shrink-0">
            1:{leverage}
          </span>
        </div>
        <div className="grid grid-cols-3 divide-x divide-border/45 text-micro">
          <div className="px-3 py-1.5 min-w-0">
            <div className="text-muted-foreground">{isVi ? "Nhóm" : "Category"}</div>
            <div className="font-medium text-foreground truncate">{cond.category || "—"}</div>
          </div>
          <div className="px-3 py-1.5 min-w-0">
            <div className="text-muted-foreground">{isVi ? "Cặp tiền" : "Pair"}</div>
            <div className="font-mono font-medium text-foreground truncate">
              {cond.baseCurrency}/{cond.quoteCurrency}
            </div>
          </div>
          <div className="px-3 py-1.5 min-w-0">
            <div className="text-muted-foreground">{isVi ? "Quy mô" : "Contract"}</div>
            <div className="font-mono font-medium tabular-nums text-foreground truncate">
              {cond.contractSize || "—"}
            </div>
          </div>
        </div>
      </div>

      {/* Primary Section Tabs */}
      <Tabs
        variant="segmented"
        value={tab}
        onValueChange={(v) => v && setTab(v as ContractDetailsTab)}
        className="gap-0"
      >
        <Tabs.List
          aria-label={isVi ? "Mục thông số hợp đồng" : "Contract details sections"}
          className="grid w-full grid-cols-3 rounded-xl"
        >
          <Tabs.Trigger value="specs" className="h-7 rounded-lg text-caption font-medium">
            {isVi ? "Thông số" : "Specs"}
          </Tabs.Trigger>
          <Tabs.Trigger value="hmr" className="h-7 rounded-lg text-caption font-medium">
            HMR
            <span className="ml-1 font-mono text-micro tabular-nums text-muted-foreground">
              {impactingCount > 0 ? impactingCount : parsedHmr.length}
            </span>
          </Tabs.Trigger>
          <Tabs.Trigger value="sessions" className="h-7 rounded-lg text-caption font-medium">
            {isVi ? "Phiên" : "Sessions"}
          </Tabs.Trigger>
        </Tabs.List>
      </Tabs>

      {/* Tab 1: Specs */}
      {tab === "specs" && (
        <div className="space-y-2.5">
          <SpecSection
            title={isVi ? "Khối lượng & khớp lệnh" : "Sizing & execution"}
            rows={sizingRows}
          />
          <SpecSection
            title={isVi ? "Ký quỹ & phí qua đêm" : "Margin & financing"}
            rows={marginRows}
          />
          {limits?.globalAccountRate && (
            <div className="flex items-center justify-between px-1 text-micro text-muted-foreground">
              <span>{isVi ? "Giới hạn API tài khoản" : "Account API rate limit"}</span>
              <span className="font-mono tabular-nums text-foreground/85">
                {limits.globalAccountRate.limit} req / {limits.globalAccountRate.windowSeconds}s
              </span>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: HMR Explorer */}
      {tab === "hmr" && (
        <div className="space-y-2.5">
          {parsedHmr.length === 0 ? (
            <div className="rounded-xl border border-border/60 bg-muted/15 px-3 py-6 text-center text-micro text-muted-foreground">
              {isVi
                ? "Không có giai đoạn nâng ký quỹ (HMR) nào cho mã này."
                : "No high margin requirement periods scheduled for this symbol."}
            </div>
          ) : (
            <>
              {/* 3-cell KPI Summary */}
              <div className="grid grid-cols-3 divide-x divide-border/45 rounded-xl border border-border/60 bg-muted/20 dark:bg-white/[0.015] text-micro">
                <div className="px-3 py-2 min-w-0">
                  <div className="text-muted-foreground truncate">
                    {isVi ? `Ảnh hưởng <1:${leverage}` : `Restricts 1:${leverage}`}
                  </div>
                  <div className="mt-0.5 flex items-baseline gap-1.5 font-mono tabular-nums">
                    <span className={"text-sm font-semibold " + (impactingCount > 0 ? "text-warn" : "text-foreground")}>
                      {impactingCount}
                    </span>
                    {minImpactingLev !== null && (
                      <span className="text-muted-foreground truncate">
                        {isVi ? "thấp nhất" : "lowest"} 1:{minImpactingLev}
                      </span>
                    )}
                  </div>
                </div>
                <div className="px-3 py-2 min-w-0">
                  <div className="text-muted-foreground truncate">{isVi ? "Sự kiện tin" : "Events"}</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-foreground">
                    {regularCount}
                  </div>
                </div>
                <div className="px-3 py-2 min-w-0">
                  <div className="text-muted-foreground truncate">{isVi ? "Định kỳ tuần" : "Weekly"}</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-foreground">
                    {periodicCount}
                  </div>
                </div>
              </div>

              {activeHmrCount > 0 && (
                <div className="flex items-center gap-2 rounded-lg border border-warn/30 bg-warn/8 px-2.5 py-1.5 text-micro text-warn">
                  <span className="size-1.5 shrink-0 rounded-full bg-warn" aria-hidden="true" />
                  <span>
                    {isVi
                      ? `Đang trong ${activeHmrCount} khung HMR hạn chế đòn bẩy.`
                      : `${activeHmrCount} restricting HMR ${activeHmrCount === 1 ? "window" : "windows"} active right now.`}
                  </span>
                </div>
              )}

              {/* Filter + Timezone Bar */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
                  {(
                    [
                      ["impacting", isVi ? "Ảnh hưởng" : "Impacting", impactingCount],
                      ["regular", isVi ? "Sự kiện" : "Events", regularCount],
                      ["periodic", isVi ? "Tuần" : "Weekly", periodicCount],
                      ["all", isVi ? "Tất cả" : "All", parsedHmr.length],
                    ] as const
                  ).map(([key, label, count]) => {
                    const active = hmrFilter === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setHmrFilter(key)}
                        className={
                          "inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md border px-2 text-micro font-medium transition-colors " +
                          (active
                            ? "border-border-strong bg-foreground/[0.08] text-foreground dark:bg-white/[0.1]"
                            : "border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground")
                        }
                      >
                        <span>{label}</span>
                        <span className="font-mono tabular-nums text-muted-foreground">{count}</span>
                      </button>
                    );
                  })}
                </div>
                {tzToggle}
              </div>

              {/* Clean Hairline HMR List */}
              <div className="max-h-60 overflow-y-auto scrollbar-thin rounded-xl border border-border/60 divide-y divide-border/40 text-micro">
                {filteredHmr.length === 0 ? (
                  <div className="px-3 py-5 text-center text-muted-foreground">
                    {isVi ? "Không có mục phù hợp bộ lọc." : "No periods match this filter."}
                  </div>
                ) : (
                  filteredHmr.map((p) => (
                    <div
                      key={`${p.kind}-${p.id}-${p.startRaw}`}
                      className="flex items-center justify-between gap-2 px-3 py-1.5"
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        {p.isActive && (
                          <span className="size-1.5 shrink-0 rounded-full bg-warn" aria-hidden="true" />
                        )}
                        <div className="min-w-0">
                          <div className="font-mono tabular-nums text-foreground/95 truncate">
                            {formatExnessHmrWindow(p, tzMode, isVi)}
                          </div>
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <span>{p.kind === "regular" ? (isVi ? "Sự kiện" : "Event") : (isVi ? "Định kỳ" : "Weekly")}</span>
                            <span className="font-mono tabular-nums">
                              {formatExnessDuration(p.durationMin, isVi)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 text-right font-mono tabular-nums">
                        <div className={p.impactsAccount ? "font-semibold text-warn" : "text-muted-foreground"}>
                          {p.leverageNum ? `1:${p.leverageNum}` : p.marginPercent ? `${p.marginPercent}×` : "HMR"}
                        </div>
                        <div className="text-muted-foreground">
                          {p.impactsAccount && p.marginMultiplier
                            ? `${Number(p.marginMultiplier.toFixed(1))}× ${isVi ? "ký quỹ" : "margin"}`
                            : isVi ? "không giảm" : "no cap"}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Tab 3: Weekly Sessions */}
      {tab === "sessions" && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-micro font-medium text-muted-foreground">
              {isVi ? "Lịch mở phiên hàng tuần" : "Weekly schedule"}
            </span>
            {tzToggle}
          </div>

          {groupedSessions.length === 0 ? (
            <div className="rounded-xl border border-border/60 bg-muted/15 px-3 py-6 text-center text-micro text-muted-foreground">
              {isVi ? "Không có dữ liệu lịch phiên." : "No session schedule available."}
            </div>
          ) : (
            <div className="rounded-xl border border-border/60 divide-y divide-border/40 text-micro overflow-hidden">
              {groupedSessions.map((day) => {
                const openRanges = day.ranges.filter((r) => r.tradeMode === "enabled");
                return (
                  <div
                    key={day.dayIndex}
                    className="grid grid-cols-[2.75rem_1fr] items-center gap-2 px-3 py-2"
                  >
                    <span className="font-mono font-semibold text-foreground/90">
                      {day.dayLabel}
                    </span>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono tabular-nums">
                      {openRanges.length === 0 ? (
                        <span className="text-muted-foreground">
                          {isVi ? "Đóng cả ngày" : "Closed all day"}
                        </span>
                      ) : (
                        openRanges.map((r, i) => (
                          <span key={i} className="text-foreground/90">
                            {r.label}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

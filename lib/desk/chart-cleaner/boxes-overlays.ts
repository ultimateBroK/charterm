import type { BoxOverlay } from "@/lib/charts/types";
import {
  getSymbolMarketBreakBoxes,
  getSymbolMarketStatus,
  getSymbolProfile,
  isPerp247Source,
  isSymbolMarketClosed,
} from "@/lib/forex/market-schedule";
import { toUnixMillis, toUnixSeconds } from "@/lib/forex/candle";
import { TIMEFRAME_SECONDS, getTradFiSessionStartMs, normalizeTimeframe } from "@/lib/forex/candle-aggregator";
import type { BoxBuildContext } from "./types";
import {
  computePriceProximity,
  formatKillzoneRange,
  formatWeekendGap,
  isDailyTimeframe,
  isKillzoneVisibleTimeframe,
  isMacroTimeframe,
} from "./proximity-and-pivots";

export function appendKillzoneBoxes(boxes: BoxOverlay[], ctx: BoxBuildContext): void {
  const {
    options,
    isDark,
    lastCandle,
    barStepSec,
    currentChartTime,
    proxScale,
    corridor,
    isEn,
    confluenceLevels,
    smcConfluenceBands,
  } = ctx;
  const { suite, indicators, candles } = options;
  // 3. ICT Killzones (bounded by highest high / lowest low within each killzone window, max M30; auto-hidden on 24/7 Crypto)
  const kzProfile = options.symbol ? getSymbolProfile(options.symbol, options.dataSource) : null;
  const isCrypto247 = Boolean(
    kzProfile && (kzProfile.assetClass === "crypto" || isPerp247Source(options.dataSource)),
  );
  if (
    indicators.kz &&
    suite?.killzones &&
    isKillzoneVisibleTimeframe(options.timeframe) &&
    !isCrypto247
  ) {
    const kzParam = options.indicatorParams?.kz;
    const allowAsia = kzParam?.showAsia !== false;
    const allowLondon = kzParam?.showLondon !== false;
    const allowNy = kzParam?.showNy !== false;
    const kzMidline = kzParam?.showMidline !== false;
    const kzDisplayMode = kzParam?.displayMode ?? "box";

    for (const kz of suite.killzones) {
      if (kz.name === "Asia" && !allowAsia) continue;
      if (kz.name === "London" && !allowLondon) continue;
      if ((kz.name === "NY AM" || kz.name === "NY PM") && !allowNy) continue;
      let col = isDark ? "rgba(59, 130, 246, 0.035)" : "rgba(59, 130, 246, 0.12)";
      let borderCol = isDark ? "rgba(96, 165, 250, 0.42)" : "rgba(37, 99, 235, 0.55)";
      let txtCol = isDark ? "#93C5FD" : "#1D4ED8";

      if (kz.name === "London") {
        col = isDark ? "rgba(239, 68, 68, 0.035)" : "rgba(239, 68, 68, 0.11)";
        borderCol = isDark ? "rgba(248, 113, 113, 0.42)" : "rgba(220, 38, 38, 0.55)";
        txtCol = isDark ? "#FCA5A5" : "#B91C1C";
      } else if (kz.name === "NY AM") {
        col = isDark ? "rgba(16, 185, 129, 0.035)" : "rgba(16, 185, 129, 0.13)";
        borderCol = isDark ? "rgba(52, 211, 153, 0.42)" : "rgba(5, 150, 105, 0.58)";
        txtCol = isDark ? "#6EE7B7" : "#047857";
      } else if (kz.name === "NY PM") {
        col = isDark ? "rgba(168, 85, 247, 0.04)" : "rgba(147, 51, 234, 0.11)";
        borderCol = isDark ? "rgba(192, 132, 252, 0.44)" : "rgba(126, 34, 206, 0.55)";
        txtCol = isDark ? "#D8B4FE" : "#7E22CE";
      }

      let kzProx: number | undefined;
      if (proxScale) {
        const priceProx = computePriceProximity(kz.low, kz.high, proxScale);
        const isRecent = currentChartTime - kz.endTime <= 86400;
        kzProx = isRecent ? Math.max(0.75, priceProx) : Number((priceProx * 0.45).toFixed(3));
      }

      const kzRangeVal =
        Number.isFinite(kz.high) && Number.isFinite(kz.low)
          ? Math.max(0, kz.high - kz.low)
          : kz.range;
      const formattedRange = formatKillzoneRange(kzRangeVal, options.symbol, options.decimals);
      const asiaQuantileTag =
        kz.name === "Asia" && kz.asiaQuantile === "expanded"
          ? "Q75+"
          : kz.name === "Asia" && kz.asiaQuantile === "compressed"
            ? "Q25-"
            : null;
      const baseLabel = formattedRange ? `${kz.name} · ${formattedRange.full}` : kz.name;
      const fullLabel = asiaQuantileTag ? `${baseLabel} · ${asiaQuantileTag}` : baseLabel;
      const quantileHover =
        asiaQuantileTag === "Q75+"
          ? isEn
            ? `${fullLabel} (Expanded Asia — trend continuation edge)`
            : `${fullLabel} (Á mở rộng — ưu thế tiếp diễn)`
          : asiaQuantileTag === "Q25-"
            ? isEn
              ? `${fullLabel} (Compressed Asia — beware fakeouts)`
              : `${fullLabel} (Á nén — cảnh báo nhiễu breakout)`
            : undefined;

      boxes.push({
        id: `kz-${kz.name}-${kz.startTime}`,
        top: kz.high,
        bottom: kz.low,
        startTime: kz.startTime,
        endTime: kz.endTime,
        color: col,
        borderColor: borderCol,
        borderWidth: 1.25,
        label: fullLabel,
        ...(quantileHover ? { hoverLabel: quantileHover } : {}),
        labelColor: txtCol,
        ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.84)" }),
        labelAlign: "top-center",
        midline: kzMidline,
        midlineLabel: "50%",
        midlineColor: txtCol,
        glassStyle: true,
        displayMode: kzDisplayMode,
        kind: "session",
        subKind: "killzone",
        sessionTag: kz.name,
        ...(formattedRange
          ? { rangeText: formattedRange.full, compactRangeText: formattedRange.compact }
          : {}),
        ...(kzProx !== undefined ? { proximity: kzProx } : {}),
      });
    }
  }
}

const tzDateFmtCache = new Map<string, Intl.DateTimeFormat>();

function getTimezoneDateKey(sec: number, timeZone: string): string {
  let fmt = tzDateFmtCache.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    tzDateFmtCache.set(timeZone, fmt);
  }
  return fmt.format(new Date(sec * 1000));
}

function getTradingSessionKey(
  sec: number,
  timeZone: string,
  isAlwaysOpen: boolean,
): string | number {
  if (isAlwaysOpen) {
    return Math.floor(sec / 86400);
  }
  if (timeZone === "Europe/Berlin" || timeZone === "Europe/London") {
    return getTimezoneDateKey(sec, timeZone);
  }
  return getTradFiSessionStartMs(sec * 1000);
}

export function appendMarketBreakBoxes(boxes: BoxOverlay[], ctx: BoxBuildContext): void {
  const {
    options,
    isDark,
    lastCandle,
    barStepSec,
    currentChartTime,
    proxScale,
    corridor,
    isEn,
    confluenceLevels,
    smcConfluenceBands,
  } = ctx;
  const { suite, indicators, candles } = options;
  // 4. Market Weekend & Holiday Break Overlays (chart display setting, falls back to legacy indicators.breaks)
  const marketBreaksEnabled =
    options.showMarketBreaks !== undefined
      ? options.showMarketBreaks
      : Boolean(indicators.breaks);
  if (marketBreaksEnabled && options.symbol && candles && candles.length > 0) {
    const profile = getSymbolProfile(options.symbol, options.dataSource);
    const isAlwaysOpen =
      Boolean(profile.isContinuous247) ||
      profile.assetClass === "crypto" ||
      isPerp247Source(options.dataSource);
    const isMacro = isMacroTimeframe(options.timeframe);
    const isDaily = isDailyTimeframe(options.timeframe);

    if (!isMacro) {
      const firstCandle = candles[0];
      const lastCandle = candles[candles.length - 1];
      if (firstCandle && lastCandle) {
        let minPrice = Infinity;
        let maxPrice = -Infinity;
        for (const c of candles) {
          if (c.high > maxPrice) maxPrice = c.high;
          if (c.low < minPrice) minPrice = c.low;
        }

        const refNowMs = options.nowMs ?? Date.now();
        const nowSec = Math.floor(refNowMs / 1000);
        const effectiveEndSec = Math.max(lastCandle.time, nowSec);

        const breaksParam = options.indicatorParams?.breaks;
        const breaksShowLabels =
          options.showMarketBreakLabels !== undefined
            ? options.showMarketBreakLabels
            : breaksParam?.showLabels !== false;
        const breaksShowHist = breaksParam?.showHistoricalGaps !== false;
        const breaksShowSessionBreaks = breaksParam?.showSessionBreaks !== false;
        const breaksShowLive = breaksParam?.showLiveHalt !== false;

        const tfStepSec =
          TIMEFRAME_SECONDS[normalizeTimeframe(options.timeframe || "m15")] ??
          (candles.length >= 2
            ? Math.max(60, candles[candles.length - 1]!.time - candles[candles.length - 2]!.time)
            : 900);

        // A. Historical Weekend / Holiday Breaks between adjacent candles (non-24/7)
        if (breaksShowHist && !isAlwaysOpen) {
        for (let i = 0; i < candles.length - 1; i++) {
          const cPrev = candles[i]!;
          const cNext = candles[i + 1]!;
          // Minimum gap of at least 12 hours required across genuine market session breaks
          const deltaSec = cNext.time - cPrev.time;
          if (deltaSec < 12 * 3600) continue;

          // Midpoint sampling between consecutive candles
          const midSec = Math.floor((cPrev.time + cNext.time) / 2);
          const closedStatus = isSymbolMarketClosed(options.symbol, midSec * 1000, options.dataSource);

          if (
            closedStatus.status === "weekend_closed" ||
            closedStatus.status === "holiday_closed"
          ) {
            const isHoliday = closedStatus.status === "holiday_closed";
            const tag = isHoliday ? "Holiday Break" : "Weekend Break";
            const deltaPrice = cNext.open - cPrev.close;
            const gap = formatWeekendGap(deltaPrice, options.symbol, options.locale);

            const label =
              options.locale === "en"
                ? isHoliday
                  ? "Holiday Break"
                  : gap.gapDirection !== "flat" && !isDaily
                    ? `New Week · ${gap.gapText}`
                    : "New Week"
                : isHoliday
                  ? "Nghỉ Lễ Sàn"
                  : gap.gapDirection !== "flat" && !isDaily
                    ? `Tuần Mới · ${gap.gapText}`
                    : "Tuần Mới";

            boxes.push({
              id: `market-break-${options.symbol}-${cPrev.time}`,
              startBarIndex: i,
              endBarIndex: i + 1,
              startTime: cPrev.time,
              endTime: cNext.time,
              top: maxPrice > minPrice ? maxPrice * 1.05 : 1000000,
              bottom: maxPrice > minPrice ? Math.max(0.0001, minPrice * 0.95) : 0.0001,
              color: isHoliday ? "rgba(148, 163, 184, 0.04)" : "rgba(148, 163, 184, 0.03)",
              borderColor: isHoliday ? "rgba(148, 163, 184, 0.35)" : "rgba(148, 163, 184, 0.28)",
              borderWidth: 1,
              dashed: true,
              kind: "session",
              subKind: isHoliday ? "holiday_separator" : "weekend_separator",
              isSeparator: true,
              sessionTag: tag,
              gapPips: gap.gapPips,
              gapDirection: gap.gapDirection,
              gapText: isDaily ? undefined : gap.gapText,
              label: breaksShowLabels ? label : "",
              labelColor: isHoliday
                ? (isDark ? "#CBD5E1" : "#475569")
                : (isDark ? "#94A3B8" : "#475569"),
              ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.88)" }),
              labelAlign: "top-center",
              locale: options.locale ?? "vi",
            });
          }
        }
        }

        // A2. End-of-Session / New-Day Vertical Break Lines (intraday timeframes < D1)
        if (breaksShowSessionBreaks && !isDaily && candles.length >= 2) {
          let prevKey = getTradingSessionKey(candles[0]!.time, profile.timezone, isAlwaysOpen);
          for (let i = 0; i < candles.length - 1; i++) {
            const cPrev = candles[i]!;
            const cNext = candles[i + 1]!;
            const nextKey = getTradingSessionKey(cNext.time, profile.timezone, isAlwaysOpen);
            if (nextKey === prevKey) continue;
            prevKey = nextKey;

            const deltaSec = cNext.time - cPrev.time;
            if (deltaSec >= 12 * 3600) continue;

            // Skip if cNext is a closing print immediately preceding a >= 12h weekend/holiday break
            if (
              !isAlwaysOpen &&
              i + 2 < candles.length &&
              candles[i + 2]!.time - cNext.time >= 12 * 3600 &&
              isSymbolMarketClosed(options.symbol, cNext.time * 1000, options.dataSource).isClosed
            ) {
              continue;
            }

            const midSec = Math.floor((cPrev.time + cNext.time) / 2);
            const isDailyGap =
              !isAlwaysOpen &&
              deltaSec > Math.max(1800, tfStepSec * 1.5) &&
              (isSymbolMarketClosed(options.symbol, midSec * 1000, options.dataSource).status === "daily_break" ||
                profile.assetClass !== "forex");

            const dt = new Date(cNext.time * 1000);
            const dateTag = `${String(dt.getDate()).padStart(2, "0")}/${String(dt.getMonth() + 1).padStart(2, "0")}`;
            const quietBreaks = Boolean(options.calmMode?.quietBreaks);
            const label = quietBreaks
              ? dateTag
              : options.locale === "en"
                ? isDailyGap
                  ? `Session Break · ${dateTag}`
                  : `New Day · ${dateTag}`
                : isDailyGap
                  ? `Hết phiên · ${dateTag}`
                  : `Ngày mới · ${dateTag}`;

            boxes.push({
              id: `market-break-session-${options.symbol}-${cPrev.time}`,
              startBarIndex: i,
              endBarIndex: i + 1,
              startTime: cPrev.time,
              endTime: cNext.time,
              top: maxPrice > minPrice ? maxPrice * 1.05 : 1000000,
              bottom: maxPrice > minPrice ? Math.max(0.0001, minPrice * 0.95) : 0.0001,
              color: quietBreaks
                ? "rgba(148, 163, 184, 0.015)"
                : isDailyGap
                  ? "rgba(245, 158, 11, 0.03)"
                  : "rgba(148, 163, 184, 0.025)",
              borderColor: quietBreaks
                ? (isDark ? "rgba(148, 163, 184, 0.18)" : "rgba(100, 116, 139, 0.22)")
                : isDailyGap
                  ? (isDark ? "rgba(251, 191, 36, 0.32)" : "rgba(180, 83, 9, 0.34)")
                  : (isDark ? "rgba(148, 163, 184, 0.28)" : "rgba(71, 85, 105, 0.32)"),
              borderWidth: 1,
              borderStyle: "dashed",
              dashed: true,
              kind: "session",
              subKind: "daily_break",
              isSeparator: true,
              sessionTag: isDailyGap ? "Daily Break" : "Session Break",
              label: breaksShowLabels ? label : "",
              labelColor: quietBreaks
                ? (isDark ? "#94A3B8" : "#64748B")
                : isDailyGap
                  ? (isDark ? "#FBBF24" : "#B45309")
                  : (isDark ? "#94A3B8" : "#475569"),
              ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.88)" }),
              labelAlign: "top-center",
              locale: options.locale ?? "vi",
            });
          }
        }

        // B. Live Active Market Closure (if closed right now AND feed isn't visibly printing live candles)
        if (!isAlwaysOpen) {
        const marketStatus = getSymbolMarketStatus(
          options.symbol,
          refNowMs,
          options.locale ?? "vi",
          options.dataSource,
        );
        const isHolidayFeedVisiblyLive =
          marketStatus.status === "holiday_closed" &&
          tfStepSec <= 3600 &&
          nowSec - lastCandle.time < Math.max(tfStepSec * 2, 600);
        if (breaksShowLive && marketStatus.isClosed && !isHolidayFeedVisiblyLive) {
          const isHoliday = marketStatus.status === "holiday_closed";
          const isDailyHalt = marketStatus.status === "daily_break";
          const tag = isHoliday ? "Holiday Break" : isDailyHalt ? "Daily Break" : "Weekend Break";
          const label =
            options.locale === "en"
              ? isHoliday
                ? "Market Closed (Holiday Halt)"
                : isDailyHalt
                  ? "Market Closed (Daily Maintenance)"
                  : "Market Closed (Weekend Break)"
              : isHoliday
                ? "Thị Trường Đóng Cửa (Nghỉ Lễ Sàn)"
                : isDailyHalt
                  ? "Thị Trường Đóng Cửa (Bảo Trì Giữa Ngày)"
                  : "Thị Trường Đóng Cửa (Nghỉ Cuối Tuần)";

          const isEn = options.locale === "en";
          const reopenPrefix = isEn ? "Reopens" : "Mở lại";
          const fallbackReopen = isEn ? "05:00 Monday (UTC+7)" : "05:00 Thứ Hai (VN · UTC+7)";
          const timeTarget = marketStatus.countdown?.timeVN ?? fallbackReopen;
          const reopenTimeStr = `${reopenPrefix}: ${timeTarget}`;
          boxes.push({
            id: `market-break-live-${lastCandle.time}`,
            startTime: lastCandle.time,
            endTime: effectiveEndSec + 7200,
            startBarIndex: candles.length - 1,
            extendRight: true,
            isLiveHalt: true,
            top: maxPrice > minPrice ? maxPrice * 1.05 : 1000000,
            bottom: maxPrice > minPrice ? Math.max(0.0001, minPrice * 0.95) : 0.0001,
            color: isHoliday
              ? "rgba(148, 163, 184, 0.06)"
              : isDailyHalt
                ? "rgba(245, 158, 11, 0.06)"
                : "rgba(148, 163, 184, 0.06)",
            borderColor: isHoliday
              ? "rgba(148, 163, 184, 0.4)"
              : isDailyHalt
                ? "rgba(245, 158, 11, 0.45)"
                : "rgba(148, 163, 184, 0.4)",
            borderWidth: 1,
            borderStyle: "dashed",
            dashed: true,
            kind: "session",
            subKind: "live_halt",
            sessionTag: tag,
            ...(breaksShowLabels ? { label, reopenTimeStr } : {}),
            labelColor: isHoliday
              ? (isDark ? "#CBD5E1" : "#475569")
              : isDailyHalt
                ? (isDark ? "#FBBF24" : "#B45309")
                : (isDark ? "#FB7185" : "#BE123C"),
            labelAlign: "top-center",
            reopenTimeStr,
            locale: options.locale ?? "vi",
          });
        }
        }
      }
    }
  }
}

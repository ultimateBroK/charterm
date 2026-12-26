/**
 * Position chart SVG builder — pure, no external deps.
 *
 * Renders a candlestick chart with the trade levels (ENTRY / SL / TP)
 * drawn on it, on a PURE BLACK background ("đen tuyền") with a sharp
 * 1600x900 vector canvas (rasterized at 2x by the renderer).
 *
 * Color semantics (matches the desk's P&L colors):
 *   - up candle   #10b981 (emerald)
 *   - down candle #f43f5e (rose)
 *   - ENTRY line  #60a5fa (blue, dashed)
 *   - TP line     #10b981 (emerald, dashed)
 *   - SL line     #f43f5e (rose, dashed)
 *   - NOW price   #eab308 (amber, solid)
 */
import type { OhlcBar } from "@/lib/forex/analyze";
import { parseTradeDate } from "@/lib/mt5/prop-firm-reset";
export type { OhlcBar };

export const CHART_WIDTH = 1600;
export const CHART_HEIGHT = 900;

export const CHART_COLORS = {
  bg: "#000000",
  grid: "none",
  axisLabel: "#71717a",
  headerMuted: "#9ca3af",
  text: "#ffffff",
  up: "#00c896",
  down: "#f43f5e",
  entry: "#60a5fa",
  tp: "#00c896",
  sl: "#f43f5e",
  now: "#f59e0b",
  badgeBuy: "#00c896",
  badgeSell: "#f43f5e",
} as const;

export const CHART_FONT =
  "'JetBrains Mono', 'JetBrainsMonoNL Nerd Font', 'Barlow', ui-monospace, 'DejaVu Sans Mono', monospace";

export type PositionChartLevels = {
  type: "BUY" | "SELL";
  openPrice: number;
  sl: number;
  tp: number;
  currentPrice?: number;
  volume?: number;
  ticket?: number;
  profit?: number;
  openTime?: string;
  closeTime?: string;
  isClosed?: boolean;
  comment?: string;
  positions?: PositionChartLevels[];
};

export type PositionChartSvgOptions = {
  bars: OhlcBar[];
  symbol: string;
  position: PositionChartLevels;
  language?: "vi" | "en";
  timeframeLabel?: string; // e.g. "M15" — appended to the title
  sourceNote?: string; // e.g. "Gate TradFi" / "MetaTrader MCP" — footer credit
  maxBars?: number; // default 110
};

function esc(s: string | number): string {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Number of decimal places to display, inferred from the open price. */
export function inferPriceDigits(price: number, fallback = 2): number {
  if (!Number.isFinite(price)) return fallback;
  const str = String(price);
  const dot = str.indexOf(".");
  if (dot === -1) return fallback;
  const digits = str.length - dot - 1;
  if (digits <= 0) return fallback;
  return Math.min(digits, 6);
}

function fmtPrice(price: number, digits: number): string {
  return price.toFixed(digits);
}

/** Parse MT5 openTime strings or timestamps into UTC milliseconds. */
export function parseMt5OpenTimeToUtcMs(
  openTime: string,
  bars?: OhlcBar[],
  openPrice?: number
): number | null {
  if (!openTime) return null;
  const trimmed = String(openTime).trim();

  // If numeric epoch seconds or milliseconds
  if (/^\d{10,}$/.test(trimmed)) {
    const num = parseInt(trimmed, 10);
    return num > 1e11 ? num : num * 1000;
  }

  // ISO string with explicit Z or timezone offset (e.g. 2026-08-12T07:40:45.000Z or +07:00)
  if (trimmed.includes("Z") || /[+-]\d{2}:?\d{2}$/.test(trimmed)) {
    const ts = Date.parse(trimmed);
    if (!isNaN(ts)) return ts;
  }

  // String format DD/MM/YYYY HH:mm:ss or DD-MM-YYYY HH:mm:ss (e.g. "20/11/2026 21:40:19 (UTC+7)" or "20/11/2026, 21:40:19")
  const dmyMatch = trimmed.match(
    /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})[\sT,]+(\d{1,2}):(\d{1,2}):(\d{1,2})/
  );
  if (dmyMatch) {
    const [, d, m, y, hh, mm, ss] = dmyMatch.map((v) => parseInt(v, 10));
    // Check if timezone is specified in string, e.g. (UTC+7) or +07:00
    const tzMatch = trimmed.match(/UTC([+-]\d{1,2})(?::(\d{2}))?/i) || trimmed.match(/([+-]\d{2}):?(\d{2})/);
    const offsetHours = tzMatch ? parseInt(tzMatch[1], 10) : 7; // Default to UTC+7 for Vietnam formatted time
    return Date.UTC(y, m - 1, d, hh, mm, ss) - offsetHours * 3600 * 1000;
  }

  // String format YYYY.MM.DD HH:mm:ss or YYYY-MM-DD HH:mm:ss without timezone
  const match = trimmed.match(/^(\d{4})[./-](\d{2})[./-](\d{2})[\sT](\d{2}):(\d{2}):(\d{2})/);
  if (match) {
    const [, y, m, d, hh, mm, ss] = match.map((v) => parseInt(v, 10));
    const naiveUtc = Date.UTC(y, m - 1, d, hh, mm, ss);
    // DST-aware MetaQuotes broker offset (+2 EET in winter, +3 EEST in summer)
    const dstDate = parseTradeDate(trimmed);
    const dstUtc = dstDate ? dstDate.getTime() : naiveUtc - 3 * 3600 * 1000;
    const dstOffH = Math.round((naiveUtc - dstUtc) / 3_600_000);
    const altBrokerOffH = dstOffH === 2 ? 3 : 2;

    if (bars && bars.length > 0) {
      const minBarTs = bars[0]!.timestamp;
      const maxBarTs = bars[bars.length - 1]!.timestamp + 60 * 60 * 1000;
      const nowUtcMs = Date.now();

      // Candidate offsets in hours: prioritize current DST-aware broker offset first
      const candidateOffsets = [dstOffH, altBrokerOffH, 0, 7, 1, -5];
      const barStepMs =
        bars.length > 1 ? Math.max(60_000, bars[1]!.timestamp - bars[0]!.timestamp) : 30 * 60_000;

      // If openPrice is provided, look for the candidate offset whose candle covers openPrice within tolerance
      if (openPrice !== undefined && openPrice > 0) {
        const priceTolerance = Math.max(0.5, openPrice * 0.002);
        for (const offH of candidateOffsets) {
          const candUtc = naiveUtc - offH * 3600 * 1000;
          if (candUtc > nowUtcMs + 60_000) continue; // Never select future timestamp
          if (candUtc >= minBarTs - 30 * 60 * 1000 && candUtc <= maxBarTs) {
            const bar = bars.find(
              (b, idx) =>
                candUtc >= b.timestamp &&
                (idx === bars.length - 1 ? candUtc < b.timestamp + barStepMs : candUtc < bars[idx + 1]!.timestamp)
            );
            if (bar && openPrice >= bar.low - priceTolerance && openPrice <= bar.high + priceTolerance) {
              return candUtc;
            }
          }
        }
      }

      // If no price match within tolerance, trust DST-aware broker offset as long as it isn't in the future
      // or before the chart range (allow candUtc > lastBar so missing forming candles can still be covered).
      if (dstUtc <= nowUtcMs + 60_000 && dstUtc >= minBarTs) {
        return dstUtc;
      }

      for (const offH of [altBrokerOffH, 0, 7]) {
        const candUtc = naiveUtc - offH * 3600 * 1000;
        if (candUtc <= nowUtcMs + 60_000 && candUtc >= minBarTs && candUtc <= maxBarTs) {
          return candUtc;
        }
      }
    }

    return dstUtc;
  }

  const ts = Date.parse(trimmed);
  return isNaN(ts) ? null : ts;
}

/** Find the bar index corresponding to the position open time or open price. */
export function findEntryBarIndex(bars: OhlcBar[], position: PositionChartLevels): number {
  const n = bars.length;
  if (n === 0) return 0;

  // 1. Match by openTime timestamp if provided
  if (position.openTime) {
    const entryTs = parseMt5OpenTimeToUtcMs(position.openTime, bars, position.openPrice);
    if (entryTs !== null && Number.isFinite(entryTs) && entryTs > 0) {
      // If entry time is before first candle or after last candle
      if (entryTs <= bars[0]!.timestamp) return 0;
      if (entryTs >= bars[n - 1]!.timestamp) return n - 1;

      // Find the exact candle interval [bars[i].timestamp, bars[i+1].timestamp)
      for (let i = 0; i < n - 1; i++) {
        if (entryTs >= bars[i]!.timestamp && entryTs < bars[i + 1]!.timestamp) {
          return i;
        }
      }

      // Fallback: closest bar timestamp
      let bestIdx = 0;
      let minDiff = Math.abs(bars[0]!.timestamp - entryTs);
      for (let i = 1; i < n; i++) {
        const diff = Math.abs(bars[i]!.timestamp - entryTs);
        if (diff < minDiff) {
          minDiff = diff;
          bestIdx = i;
        }
      }
      return bestIdx;
    }
  }

  // 2. Fallback: match by openPrice if within candle range (search from newest to oldest)
  if (position.openPrice > 0) {
    for (let i = n - 1; i >= 0; i--) {
      const b = bars[i]!;
      if (position.openPrice >= b.low && position.openPrice <= b.high) {
        return i;
      }
    }
    let minDiff = Infinity;
    let bestIdx = Math.max(0, n - 25);
    for (let i = 0; i < n; i++) {
      const diff = Math.abs(bars[i]!.close - position.openPrice);
      if (diff < minDiff) {
        minDiff = diff;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  return Math.max(0, n - 25);
}

/** Compute the visible y-range including all bars AND all valid trade levels. */
export function computeChartRange(
  bars: OhlcBar[],
  position: PositionChartLevels,
  paddingRatio = 0.04
): { min: number; max: number } {
  let min = Infinity;
  let max = -Infinity;
  for (const b of bars) {
    if (b.low < min) min = b.low;
    if (b.high > max) max = b.high;
  }

  const hasBarData = Number.isFinite(min) && Number.isFinite(max) && min < max;
  const barsMin = min;
  const barsMax = max;

  const rawLevels: number[] = [
    position.openPrice,
    position.sl,
    position.tp,
    position.currentPrice ?? 0,
  ];

  if (position.positions && position.positions.length > 0) {
    for (const p of position.positions) {
      if (p.openPrice) rawLevels.push(p.openPrice);
      if (p.sl) rawLevels.push(p.sl);
      if (p.tp) rawLevels.push(p.tp);
      if (p.currentPrice) rawLevels.push(p.currentPrice);
    }
  }

  const levels = rawLevels.filter((v): v is number => typeof v === "number" && Number.isFinite(v) && v > 0);

  for (const v of levels) {
    // If we have bar data, filter out extreme level outliers (e.g. 0.00 or 4 vs 2600 bars)
    if (hasBarData) {
      if (v < barsMin * 0.2 || v > barsMax * 5.0) {
        continue;
      }
    }
    if (v < min) min = v;
    if (v > max) max = v;
  }

  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return { min: 0, max: 1 };
  }
  if (max - min < 1e-9) {
    const pad = Math.abs(max) * 0.001 || 1;
    min -= pad;
    max += pad;
  }
  const pad = (max - min) * paddingRatio;
  return { min: min - pad, max: max + pad };
}

/**
 * Build the full SVG string for a position chart matching the telegram sample image.
 * Pure function — unit-testable without sharp or network.
 */
export function buildPositionChartSvg(
  opts: PositionChartSvgOptions
): string {
  const {
    bars: allBars,
    symbol,
    position,
    language = "vi",
    timeframeLabel = "",
    sourceNote = "",
    maxBars = 110,
  } = opts;

  const isVi = language === "vi";
  const subPositions = position.positions && position.positions.length > 0 ? position.positions : [position];
  const isMulti = subPositions.length > 1;

  const buyCount = subPositions.filter((p) => p.type === "BUY").length;
  const sellCount = subPositions.filter((p) => p.type === "SELL").length;
  const isHedge = buyCount > 0 && sellCount > 0;
  const isBuy = !isHedge && buyCount > 0;

  // Layout parameters
  const padL = 160;
  const padR = 48;
  const labelZone = 340; // right-side reserved space for TP/NOW/ENTRY/SL lines & labels
  const padTop = 148;
  const padBottom = 64;
  const plotX0 = padL;
  const plotX1 = CHART_WIDTH - padR;
  const candleX1 = plotX1 - labelZone; // candle area right edge
  const plotY0 = padTop;
  const plotY1 = CHART_HEIGHT - padBottom;
  const plotW = candleX1 - plotX0;
  const plotH = plotY1 - plotY0;

  const bars = allBars.length > maxBars ? allBars.slice(-maxBars) : allBars;
  const n = bars.length;
  const range = computeChartRange(bars, position);
  const digits = inferPriceDigits(position.openPrice || (bars.length > 0 ? bars[bars.length - 1]!.close : 2));

  const xAt = (i: number): number =>
    n <= 1 ? plotX0 + plotW / 2 : plotX0 + (i / (n - 1)) * plotW;
  const yAt = (price: number): number => {
    const t = (price - range.min) / (range.max - range.min);
    return plotY1 - t * plotH;
  };

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CHART_WIDTH}" height="${CHART_HEIGHT}" viewBox="0 0 ${CHART_WIDTH} ${CHART_HEIGHT}" style="width: 100%; height: 100%; display: block;" preserveAspectRatio="xMidYMid meet">`
  );
  parts.push(`<rect x="0" y="0" width="${CHART_WIDTH}" height="${CHART_HEIGHT}" fill="${CHART_COLORS.bg}"/>`);

  // ── Header (Matches Sample Exactly: Seamless, Uncluttered, Pure Black) ────
  const badgeColor = isHedge ? "#f59e0b" : isBuy ? CHART_COLORS.badgeBuy : CHART_COLORS.badgeSell;
  const badgeText = isHedge ? "HEDGE" : isBuy ? "LONG" : "SHORT";
  const badgeTextColor = isHedge || isBuy ? "#000000" : "#ffffff";
  const isClosed =
    position.isClosed === true ||
    (sourceNote && (sourceNote.includes("Closed") || sourceNote.includes("chốt")));
  const title = isClosed
    ? isVi
      ? "VỊ THẾ ĐÃ ĐÓNG"
      : "CLOSED POSITION"
    : isVi
    ? "VỊ THẾ MỞ"
    : isMulti
    ? "OPEN POSITIONS"
    : "OPEN POSITION";
  const tf = timeframeLabel ? ` · ${timeframeLabel}` : "";

  // Left Title + Badge
  parts.push(`<text x="${padL}" y="66" font-family="${CHART_FONT}" font-size="44" font-weight="bold" fill="${CHART_COLORS.text}">${esc(symbol)}</text>`);
  const symbolWidthGuess = esc(symbol).length * 26;
  const badgeX = padL + symbolWidthGuess + 20;
  const badgeW = badgeText.length * 13 + 30;
  parts.push(`<rect x="${badgeX}" y="36" width="${badgeW}" height="35" rx="6" fill="${badgeColor}"/>`);
  parts.push(`<text x="${(badgeX + badgeW / 2).toFixed(1)}" y="60" text-anchor="middle" font-family="${CHART_FONT}" font-size="20" font-weight="bold" fill="${badgeTextColor}">${esc(badgeText)}</text>`);

  // Calculate total volume and profit across all sub-positions
  const totalVolume = subPositions.reduce((acc, p) => acc + (p.volume || 0), 0);
  const totalProfit = subPositions.reduce((acc, p) => acc + (p.profit || 0), 0);

  // Left Subheader (Meta & Frame)
  const metaBits: string[] = [];
  if (!isMulti && position.volume !== undefined) {
    metaBits.push(`${esc(position.volume)} LOT`);
  } else if (totalVolume > 0) {
    metaBits.push(`${esc(totalVolume.toFixed(2))} LOT`);
  }
  if (!isMulti && position.ticket) {
    metaBits.push(`#${esc(position.ticket)}`);
  } else if (isMulti) {
    metaBits.push(`${subPositions.length} ${isVi ? "LỆNH" : "ORDERS"}`);
  }
  metaBits.push(title + tf);
  parts.push(`<text x="${padL}" y="106" font-family="${CHART_FONT}" font-size="22" fill="${CHART_COLORS.headerMuted}">${metaBits.join("   ·   ")}</text>`);

  // Right Header: Entry Price Label & Large Price
  const totalVolForAvg = subPositions.reduce((acc, p) => (p.openPrice > 0 ? acc + (p.volume || 0) : acc), 0);
  const displayEntryPrice = totalVolForAvg > 0
    ? subPositions.reduce((acc, p) => (p.openPrice > 0 ? acc + p.openPrice * (p.volume || 0) : acc), 0) / totalVolForAvg
    : position.openPrice;

  const entryLabel = isMulti
    ? (isVi ? "GIÁ VÀO LỆNH TB" : "AVG ENTRY PRICE")
    : (isVi ? "GIÁ VÀO LỆNH" : "ENTRY PRICE");

  parts.push(`<text text-anchor="end" x="${plotX1}" y="56" font-family="${CHART_FONT}" font-size="20" fill="${CHART_COLORS.headerMuted}">${entryLabel}</text>`);
  parts.push(`<text text-anchor="end" x="${plotX1}" y="100" font-family="${CHART_FONT}" font-size="42" font-weight="bold" fill="${CHART_COLORS.text}">${esc(fmtPrice(displayEntryPrice, digits))}</text>`);

  const effectivePnl = Number.isFinite(position.profit) && !isMulti ? position.profit : totalProfit;
  if (effectivePnl !== undefined && Number.isFinite(effectivePnl) && effectivePnl !== 0) {
    const pnlColor = effectivePnl >= 0 ? CHART_COLORS.up : CHART_COLORS.down;
    const pnlText = `${effectivePnl >= 0 ? "+" : ""}${effectivePnl.toFixed(2)}`;
    parts.push(`<text text-anchor="end" x="${plotX1}" y="132" font-family="${CHART_FONT}" font-size="22" font-weight="bold" fill="${pnlColor}">P/L ${esc(pnlText)}</text>`);
  }

  // ── Price Y-Axis (Left Gutter, Clean Dark Canvas, No Distracting Grids) ──
  const gridLines = 8;
  for (let g = 0; g <= gridLines; g++) {
    const t = g / gridLines;
    const y = plotY0 + t * plotH;
    const price = range.max - t * (range.max - range.min);
    parts.push(`<text x="${plotX0 - 24}" y="${(y + 7).toFixed(1)}" text-anchor="end" font-family="${CHART_FONT}" font-size="20" fill="${CHART_COLORS.axisLabel}">${esc(fmtPrice(price, digits))}</text>`);
  }

  // ── Candlesticks ─────────────────────────────────────────────────────────
  const candleSlot = plotW / Math.max(n, 1);
  const bodyW = Math.max(2, Math.min(candleSlot * 0.62, 14));
  for (let i = 0; i < n; i++) {
    const b = bars[i]!;
    const cx = xAt(i);
    const up = b.close >= b.open;
    const color = up ? CHART_COLORS.up : CHART_COLORS.down;
    const yHigh = yAt(b.high);
    const yLow = yAt(b.low);
    const yOpen = yAt(b.open);
    const yClose = yAt(b.close);
    // Wick
    parts.push(`<line x1="${cx.toFixed(1)}" y1="${yHigh.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${yLow.toFixed(1)}" stroke="${color}" stroke-width="2"/>`);
    // Body
    const bodyTop = Math.min(yOpen, yClose);
    const bodyH = Math.max(Math.abs(yClose - yOpen), 1.5);
    parts.push(`<rect x="${(cx - bodyW / 2).toFixed(1)}" y="${bodyTop.toFixed(1)}" width="${bodyW.toFixed(1)}" height="${bodyH.toFixed(1)}" fill="${color}"/>`);
  }

  // ── Entry Candle Markers (Vertical Dotted Line, Dot, Triangle Arrow) ─────
  let earliestEntryX = candleX1;
  const lastBarX = n > 0 ? xAt(n - 1) : candleX1;

  if (n > 0) {
    for (const subPos of subPositions) {
      if (subPos.openPrice > 0 && subPos.openPrice >= range.min && subPos.openPrice <= range.max) {
        const subEntryIdx = findEntryBarIndex(bars, subPos);
        const subEntryX = xAt(subEntryIdx);
        if (subEntryX < earliestEntryX) earliestEntryX = subEntryX;
        const entryBar = bars[subEntryIdx]!;
        const entryY = yAt(subPos.openPrice);
        const barLowY = yAt(entryBar.low);
        const barHighY = yAt(entryBar.high);
        const subIsBuy = subPos.type === "BUY";

        // Vertical dotted guide line starting at TP level down to SL level (matching sample)
        const effTp = subPos.tp > 0 ? subPos.tp : position.tp;
        const effSl = subPos.sl > 0 ? subPos.sl : position.sl;
        const tpY = effTp > 0 ? yAt(effTp) : entryY - 30;
        const slY = effSl > 0 ? yAt(effSl) : entryY + 30;
        const vertLineTop = Math.min(tpY, slY, entryY);
        const vertLineBottom = Math.max(tpY, slY, entryY + 20);

        parts.push(`<line x1="${subEntryX.toFixed(1)}" y1="${vertLineTop.toFixed(1)}" x2="${subEntryX.toFixed(1)}" y2="${vertLineBottom.toFixed(1)}" stroke="${CHART_COLORS.entry}" stroke-width="1.5" stroke-dasharray="3 4" opacity="0.4"/>`);

        // Entry point ring & dot on the candle at openPrice
        parts.push(`<circle cx="${subEntryX.toFixed(1)}" cy="${entryY.toFixed(1)}" r="7" fill="${CHART_COLORS.entry}" opacity="0.25"/>`);
        parts.push(`<circle cx="${subEntryX.toFixed(1)}" cy="${entryY.toFixed(1)}" r="4" fill="${CHART_COLORS.entry}" stroke="#ffffff" stroke-width="1.5"/>`);

        // Arrow marker below candle low (BUY) or above candle high (SELL)
        const arrowSymbol = subIsBuy ? "▲" : "▼";
        const arrowColor = subIsBuy ? CHART_COLORS.up : CHART_COLORS.down;
        const arrowY = subIsBuy
          ? Math.min(plotY1 - 8, barLowY + 24)
          : Math.max(plotY0 + 20, barHighY - 10);

        parts.push(
          `<text x="${subEntryX.toFixed(1)}" y="${arrowY.toFixed(1)}" text-anchor="middle" font-family="${CHART_FONT}" font-size="24" font-weight="bold" fill="${arrowColor}">${arrowSymbol}</text>`
        );

        // If position is closed, draw exit marker & execution trail
        const isPosClosed = subPos.isClosed === true || position.isClosed === true;
        const exitPrice = subPos.currentPrice ?? position.currentPrice;
        if (isPosClosed && exitPrice !== undefined && exitPrice > 0) {
          const exitTime = subPos.closeTime ?? position.closeTime;
          let subExitIdx = n - 1;
          if (exitTime) {
            subExitIdx = findEntryBarIndex(bars, {
              ...subPos,
              openTime: exitTime,
              openPrice: exitPrice,
            });
          }
          const subExitX = xAt(subExitIdx);
          const exitY = yAt(exitPrice);
          const exitBar = bars[subExitIdx] ?? entryBar;
          const exitBarLowY = yAt(exitBar.low);
          const exitBarHighY = yAt(exitBar.high);

          const profit = subPos.profit ?? position.profit ?? 0;
          const isProfit = profit >= 0;
          const trailColor = isProfit ? "#00c896" : "#f43f5e";

          // 1. Execution trail connecting entry to exit
          parts.push(
            `<line x1="${subEntryX.toFixed(1)}" y1="${entryY.toFixed(1)}" x2="${subExitX.toFixed(1)}" y2="${exitY.toFixed(1)}" stroke="${trailColor}" stroke-width="2.5" stroke-dasharray="6 4" opacity="0.85"/>`
          );

          // 2. Exit point ring & dot
          parts.push(`<circle cx="${subExitX.toFixed(1)}" cy="${exitY.toFixed(1)}" r="7" fill="${trailColor}" opacity="0.3"/>`);
          parts.push(`<circle cx="${subExitX.toFixed(1)}" cy="${exitY.toFixed(1)}" r="4" fill="${trailColor}" stroke="#ffffff" stroke-width="1.5"/>`);

          // 3. Exit marker icon anchored cleanly past both the candle wick and exit price dot
          const exitArrowSymbol = "✕";
          const exitLabelY = subIsBuy
            ? Math.max(plotY0 + 20, Math.min(exitBarHighY, exitY) - 10)
            : Math.min(plotY1 - 8, Math.max(exitBarLowY, exitY) + 24);
          parts.push(
            `<text x="${subExitX.toFixed(1)}" y="${exitLabelY.toFixed(1)}" text-anchor="middle" font-family="${CHART_FONT}" font-size="20" font-weight="bold" fill="${trailColor}">${exitArrowSymbol}</text>`
          );
        }
      }
    }
  }
  if (earliestEntryX >= plotX1) earliestEntryX = candleX1 - 50;

  // ── Smart Level Definition (Consolidated & Clean) ────────────────────────
  type LevelDef = {
    key: "ENTRY" | "TP" | "SL" | "NOW" | "CLOSE";
    price: number;
    color: string;
    dash?: string;
    tag?: string;
    startX?: number;
  };

  const levelDefs: LevelDef[] = [];

  // 1. Entry Level (Consolidated AVG for multi-position, or single ENTRY)
  if (isMulti) {
    levelDefs.push({
      key: "ENTRY",
      price: displayEntryPrice,
      color: CHART_COLORS.entry,
      dash: "14 10",
      tag: `AVG (${subPositions.length})`,
      startX: earliestEntryX,
    });
  } else if (position.openPrice > 0 && position.openPrice >= range.min && position.openPrice <= range.max) {
    const subEntryIdx = n > 0 ? findEntryBarIndex(bars, position) : 0;
    const subEntryX = n > 0 ? xAt(subEntryIdx) : earliestEntryX;
    levelDefs.push({
      key: "ENTRY",
      price: position.openPrice,
      color: CHART_COLORS.entry,
      dash: "14 10",
      startX: subEntryX,
    });
  }

  // 2. TP Level (Consolidated primary/avg TP)
  const validTps = subPositions.map((p) => p.tp).filter((tp) => tp > 0 && tp >= range.min && tp <= range.max);
  if (validTps.length > 0) {
    const avgTp = validTps.reduce((a, b) => a + b, 0) / validTps.length;
    levelDefs.push({
      key: "TP",
      price: avgTp,
      color: CHART_COLORS.tp,
      dash: "14 10",
      startX: earliestEntryX,
    });
  }

  // 3. Current / Close Price Level
  const effectiveCurrentPrice =
    position.currentPrice ??
    subPositions.find((p) => p.currentPrice && p.currentPrice > 0)?.currentPrice;

  if (
    effectiveCurrentPrice !== undefined &&
    effectiveCurrentPrice > 0 &&
    effectiveCurrentPrice >= range.min &&
    effectiveCurrentPrice <= range.max
  ) {
    const key: "CLOSE" | "NOW" = isClosed ? "CLOSE" : "NOW";
    let startX = lastBarX;
    if (isClosed && (position.closeTime || subPositions[0]?.closeTime)) {
      const closeBarIdx = findEntryBarIndex(bars, {
        ...position,
        openTime: position.closeTime ?? subPositions[0]?.closeTime,
        openPrice: effectiveCurrentPrice,
      });
      startX = xAt(closeBarIdx);
    }
    levelDefs.push({
      key,
      price: effectiveCurrentPrice,
      color: CHART_COLORS.now,
      startX,
    });
  }

  // 4. SL Level (Consolidated primary/avg SL)
  const validSls = subPositions.map((p) => p.sl).filter((sl) => sl > 0 && sl >= range.min && sl <= range.max);
  if (validSls.length > 0) {
    const avgSl = validSls.reduce((a, b) => a + b, 0) / validSls.length;
    levelDefs.push({
      key: "SL",
      price: avgSl,
      color: CHART_COLORS.sl,
      dash: "14 10",
      startX: earliestEntryX,
    });
  }

  // ── Right Side Level Lines & Left-Aligned Text Labels ─────────────────────
  const minTextGap = 28;

  type FormattedLabel = LevelDef & {
    labelStr: string;
    rawY: number;
    labelY: number;
  };

  const renderedLabels: FormattedLabel[] = levelDefs.map((lvl) => {
    const rawY = yAt(lvl.price);
    const tagStr = lvl.tag ? ` ${lvl.tag}` : "";
    const labelStr = `${lvl.key}${tagStr} ${fmtPrice(lvl.price, digits)}`;
    return {
      ...lvl,
      labelStr,
      rawY,
      labelY: rawY,
    };
  });

  // Sort by Y position and apply anti-collision spacing
  renderedLabels.sort((a, b) => a.rawY - b.rawY);
  for (let i = 1; i < renderedLabels.length; i++) {
    if (renderedLabels[i]!.labelY < renderedLabels[i - 1]!.labelY + minTextGap) {
      renderedLabels[i]!.labelY = renderedLabels[i - 1]!.labelY + minTextGap;
    }
  }

  // Dynamic right-side column alignment so text never gets truncated
  const maxLabelLen = Math.max(...renderedLabels.map((l) => l.labelStr.length), 12);
  const estLabelW = maxLabelLen * 13.5 + 16;
  const labelColX = Math.min(plotX1 - estLabelW, 1370);
  const lineEndX = labelColX - 20;

  // Clamp labels within chart vertical bounds
  for (const lvl of renderedLabels) {
    lvl.labelY = Math.max(plotY0 + 10, Math.min(plotY1 - 10, lvl.labelY));
  }

  // ── Render Level Lines and Clean Text Labels ─────────────────────────────
  for (const lvl of renderedLabels) {
    const dashAttr = lvl.dash ? ` stroke-dasharray="${lvl.dash}"` : "";
    const startLineX = lvl.startX !== undefined ? lvl.startX : earliestEntryX;

    // 1. Straight horizontal level line from startX to right lineEndX
    parts.push(
      `<line x1="${startLineX.toFixed(1)}" y1="${lvl.rawY.toFixed(1)}" x2="${lineEndX.toFixed(1)}" y2="${lvl.rawY.toFixed(1)}" stroke="${lvl.color}" stroke-width="2.5"${dashAttr} opacity="0.95"/>`
    );

    // If label text was shifted vertically by anti-collision, draw a connecting link from lineEndX to text label
    if (Math.abs(lvl.rawY - lvl.labelY) >= 2) {
      parts.push(
        `<line x1="${lineEndX.toFixed(1)}" y1="${lvl.rawY.toFixed(1)}" x2="${(labelColX - 6).toFixed(1)}" y2="${(lvl.labelY + 2).toFixed(1)}" stroke="${lvl.color}" stroke-width="1.5" stroke-dasharray="3 3" opacity="0.6"/>`
      );
    }

    // 2. Crisp, uncluttered text label on pure black background
    parts.push(
      `<text x="${labelColX}" y="${(lvl.labelY + 7).toFixed(1)}" text-anchor="start" font-family="${CHART_FONT}" font-size="22" font-weight="bold" fill="${lvl.color}">${esc(lvl.labelStr)}</text>`
    );
  }

  // ── Time axis + footer ───────────────────────────────────────────────────
  if (n > 1) {
    const tIdx = (t: number) => Math.min(n - 1, Math.round(t * (n - 1)));
    const fmtTime = (ts: number): string => {
      const d = new Date(ts + 7 * 3600 * 1000); // UTC+7 (Asia/Ho_Chi_Minh)
      const hh = String(d.getUTCHours()).padStart(2, "0");
      const mm = String(d.getUTCMinutes()).padStart(2, "0");
      return `${d.getUTCDate()}/${d.getUTCMonth() + 1} ${hh}:${mm}`;
    };
    const ticks = [0, 0.25, 0.5, 0.75, 1];
    for (const t of ticks) {
      const idx = tIdx(t);
      const bar = bars[idx]!;
      const anchor = t === 0 ? "start" : t === 1 ? "end" : "middle";
      const xPos = xAt(idx);
      parts.push(`<text x="${xPos.toFixed(1)}" y="${CHART_HEIGHT - 38}" text-anchor="${anchor}" font-family="${CHART_FONT}" font-size="18" fill="${CHART_COLORS.axisLabel}">${esc(fmtTime(bar.timestamp))}</text>`);
    }
  }

  if (sourceNote) {
    parts.push(`<text x="${padL}" y="${CHART_HEIGHT - 14}" font-family="${CHART_FONT}" font-size="16" fill="#52525b">${esc(sourceNote)}</text>`);
  }
  parts.push(`<text x="${plotX1}" y="${CHART_HEIGHT - 14}" text-anchor="end" font-family="${CHART_FONT}" font-size="16" fill="#52525b">${isVi ? "Giờ Việt Nam (UTC+7)" : "Vietnam time (UTC+7)"}</text>`);

  parts.push("</svg>");
  return parts.join("\n");
}


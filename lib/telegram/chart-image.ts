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

export const CHART_WIDTH = 1600;
export const CHART_HEIGHT = 900;

export const CHART_COLORS = {
  bg: "#000000",
  grid: "#141414",
  axisLabel: "#6b7280",
  headerMuted: "#9ca3af",
  text: "#f3f4f6",
  up: "#10b981",
  down: "#f43f5e",
  entry: "#60a5fa",
  tp: "#10b981",
  sl: "#f43f5e",
  now: "#eab308",
  badgeBuy: "#10b981",
  badgeSell: "#f43f5e",
} as const;

export const CHART_FONT =
  "'JetBrains Mono', 'JetBrainsMonoNL Nerd Font', 'Fantasque Sans Mono', ui-monospace, 'DejaVu Sans Mono', monospace";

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
  isClosed?: boolean;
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
export function parseMt5OpenTimeToUtcMs(openTime: string, bars?: OhlcBar[]): number | null {
  if (!openTime) return null;
  const trimmed = String(openTime).trim();

  // If numeric epoch seconds or milliseconds
  if (/^\d{10,}$/.test(trimmed)) {
    const num = parseInt(trimmed, 10);
    return num > 1e11 ? num : num * 1000;
  }

  // ISO string with explicit Z or timezone offset (e.g. 2026-08-12T07:40:45.000Z)
  if (trimmed.includes("Z") || /[+-]\d{2}:\d{2}$/.test(trimmed)) {
    const ts = Date.parse(trimmed);
    if (!isNaN(ts)) return ts;
  }

  // String format YYYY.MM.DD HH:mm:ss or YYYY-MM-DD HH:mm:ss
  const match = trimmed.match(/^(\d{4})[./-](\d{2})[./-](\d{2})[\sT](\d{2}):(\d{2}):(\d{2})/);
  if (match) {
    const [, y, m, d, hh, mm, ss] = match.map((v) => parseInt(v, 10));
    const naiveUtc = Date.UTC(y, m - 1, d, hh, mm, ss);

    if (bars && bars.length > 0) {
      const minBarTs = bars[0]!.timestamp;
      const maxBarTs = bars[bars.length - 1]!.timestamp + 5 * 60 * 1000;

      // Candidate offsets in hours: +3 (EEST), +2 (EET), +7 (ICT), 0 (UTC)
      const candidateOffsets = [3, 2, 7, 0, 1, -5];
      for (const offH of candidateOffsets) {
        const candUtc = naiveUtc - offH * 3600 * 1000;
        if (candUtc >= minBarTs - 15 * 60 * 1000 && candUtc <= maxBarTs) {
          return candUtc;
        }
      }
    }

    // Default fallback: assume MT5 EEST server time (UTC+3)
    return naiveUtc - 3 * 3600 * 1000;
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
    const entryTs = parseMt5OpenTimeToUtcMs(position.openTime, bars);
    if (entryTs !== null && Number.isFinite(entryTs) && entryTs > 0) {
      let bestIdx = 0;
      let minDiff = Math.abs(bars[0]!.timestamp - entryTs);
      for (let i = 1; i < n; i++) {
        const diff = Math.abs(bars[i]!.timestamp - entryTs);
        if (diff < minDiff) {
          minDiff = diff;
          bestIdx = i;
        }
      }

      // Check adjacent candles (+/- 3) to see if price level touches openPrice
      if (position.openPrice > 0) {
        const start = Math.max(0, bestIdx - 3);
        const end = Math.min(n - 1, bestIdx + 3);
        for (let i = start; i <= end; i++) {
          const b = bars[i]!;
          if (position.openPrice >= b.low && position.openPrice <= b.high) {
            return i;
          }
        }
      }

      return bestIdx;
    }
  }

  // 2. Match by openPrice if within candle range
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

  const levels = [
    position.openPrice,
    position.sl,
    position.tp,
    position.currentPrice,
  ].filter((v): v is number => typeof v === "number" && Number.isFinite(v) && v > 0);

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
 * Build the full SVG string for a position chart.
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
  const isBuy = position.type === "BUY";

  // Layout
  const padL = 160;
  const padR = 64;
  // Right-side shift zone: level labels (TP/SL/ENTRY/NOW plates) live here
  const labelZone = 320;
  const padTop = 148;
  const padBottom = 64;
  const plotX0 = padL;
  const plotX1 = CHART_WIDTH - padR;
  const candleX1 = plotX1 - labelZone; // candle area right edge (chart shift)
  const plotY0 = padTop;
  const plotY1 = CHART_HEIGHT - padBottom;
  const plotW = candleX1 - plotX0; // candles + time axis use the shifted area
  const plotH = plotY1 - plotY0;

  const bars = allBars.length > maxBars ? allBars.slice(-maxBars) : allBars;
  const n = bars.length;
  const range = computeChartRange(bars, position);
  const digits = inferPriceDigits(position.openPrice);

  const xAt = (i: number): number =>
    n <= 1 ? plotX0 + plotW / 2 : plotX0 + (i / (n - 1)) * plotW;
  const yAt = (price: number): number => {
    const t = (price - range.min) / (range.max - range.min);
    return plotY1 - t * plotH;
  };

  // Find the candle index where position was opened
  const entryIndex = findEntryBarIndex(bars, position);
  const entryX = n > 0 ? xAt(entryIndex) : plotX0;

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CHART_WIDTH}" height="${CHART_HEIGHT}" viewBox="0 0 ${CHART_WIDTH} ${CHART_HEIGHT}">`
  );
  parts.push(`<rect x="0" y="0" width="${CHART_WIDTH}" height="${CHART_HEIGHT}" fill="${CHART_COLORS.bg}"/>`);

  // ── Header (Clean & Uncluttered Layout) ──────────────────────────────────
  const badgeColor = isBuy ? CHART_COLORS.badgeBuy : CHART_COLORS.badgeSell;
  const badgeText = isBuy ? "LONG" : "SHORT";
  const isClosed =
    position.isClosed === true ||
    (sourceNote && (sourceNote.includes("Closed") || sourceNote.includes("chốt")));
  const title = isClosed
    ? isVi
      ? "VỊ THẾ ĐÃ ĐÓNG"
      : "CLOSED POSITION"
    : isVi
    ? "VỊ THẾ MỞ"
    : "OPEN POSITION";
  const tf = timeframeLabel ? ` · ${timeframeLabel}` : "";

  // Left Title + Badge
  parts.push(`<text x="${padL}" y="62" font-family="${CHART_FONT}" font-size="42" font-weight="bold" fill="${CHART_COLORS.text}">${esc(symbol)}</text>`);
  const symbolWidthGuess = esc(symbol).length * 25;
  const badgeX = padL + symbolWidthGuess + 24;
  const badgeW = badgeText.length * 12 + 32;
  parts.push(`<rect x="${badgeX}" y="32" width="${badgeW}" height="36" rx="8" fill="${badgeColor}"/>`);
  parts.push(`<text x="${(badgeX + badgeW / 2).toFixed(1)}" y="57" text-anchor="middle" font-family="${CHART_FONT}" font-size="20" font-weight="bold" fill="#000000">${esc(badgeText)}</text>`);

  // Left Subheader (Meta & Frame)
  const metaBits: string[] = [];
  if (position.volume) metaBits.push(`${esc(position.volume)} LOT`);
  if (position.ticket) metaBits.push(`#${esc(position.ticket)}`);
  metaBits.push(title + tf);
  parts.push(`<text x="${padL}" y="104" font-family="${CHART_FONT}" font-size="22" fill="${CHART_COLORS.headerMuted}">${metaBits.join("   ·   ")}</text>`);

  // Right Header: Entry Price & P/L
  parts.push(`<text text-anchor="end" x="${plotX1}" y="56" font-family="${CHART_FONT}" font-size="22" fill="${CHART_COLORS.headerMuted}">${isVi ? "GIÁ VÀO LỆNH" : "ENTRY PRICE"}</text>`);
  parts.push(`<text text-anchor="end" x="${plotX1}" y="96" font-family="${CHART_FONT}" font-size="38" font-weight="bold" fill="${CHART_COLORS.text}">${esc(fmtPrice(position.openPrice, digits))}</text>`);

  if (Number.isFinite(position.profit) && position.profit !== undefined) {
    const pnl = position.profit;
    const pnlColor = pnl >= 0 ? CHART_COLORS.up : CHART_COLORS.down;
    const pnlText = `${pnl >= 0 ? "+" : ""}${pnl.toFixed(2)}`;
    parts.push(`<text text-anchor="end" x="${plotX1}" y="130" font-family="${CHART_FONT}" font-size="24" font-weight="bold" fill="${pnlColor}">P/L ${esc(pnlText)}</text>`);
  }

  // Header Divider Line
  parts.push(`<line x1="${padL}" y1="142" x2="${plotX1}" y2="142" stroke="#1f2937" stroke-width="1.5"/>`);

  // ── Grid + price axis ───────────────────────────────────────────────────
  const gridLines = 8;
  for (let g = 0; g <= gridLines; g++) {
    const t = g / gridLines;
    const y = plotY0 + t * plotH;
    const price = range.max - t * (range.max - range.min);
    parts.push(`<line x1="${plotX0}" y1="${y.toFixed(1)}" x2="${plotX1}" y2="${y.toFixed(1)}" stroke="${CHART_COLORS.grid}" stroke-width="1"/>`);
    parts.push(`<text x="${plotX0 - 16}" y="${(y + 8).toFixed(1)}" text-anchor="end" font-family="${CHART_FONT}" font-size="22" fill="${CHART_COLORS.axisLabel}">${esc(fmtPrice(price, digits))}</text>`);
  }

  // ── Candles ─────────────────────────────────────────────────────────────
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

  // ── Entry Candle Marker (Placed below/above the candle) ─────────────────
  if (n > 0 && position.openPrice > 0 && position.openPrice >= range.min && position.openPrice <= range.max) {
    const entryBar = bars[entryIndex]!;
    const entryY = yAt(position.openPrice);
    const barLowY = yAt(entryBar.low);
    const barHighY = yAt(entryBar.high);

    // Vertical dashed marker line at entry candle
    parts.push(`<line x1="${entryX.toFixed(1)}" y1="${plotY0}" x2="${entryX.toFixed(1)}" y2="${plotY1}" stroke="${CHART_COLORS.entry}" stroke-width="1.5" stroke-dasharray="4 4" opacity="0.35"/>`);

    // Entry point ring & dot on the candle at openPrice
    parts.push(`<circle cx="${entryX.toFixed(1)}" cy="${entryY.toFixed(1)}" r="7" fill="${CHART_COLORS.entry}" opacity="0.25"/>`);
    parts.push(`<circle cx="${entryX.toFixed(1)}" cy="${entryY.toFixed(1)}" r="4" fill="${CHART_COLORS.entry}" stroke="#ffffff" stroke-width="1.5"/>`);

    // Compact arrow marker below candle low (BUY) or above candle high (SELL)
    const arrowSymbol = isBuy ? "▲" : "▼";
    const arrowColor = isBuy ? CHART_COLORS.up : CHART_COLORS.down;
    const arrowY = isBuy
      ? Math.min(plotY1 - 8, barLowY + 24)
      : Math.max(plotY0 + 20, barHighY - 10);

    parts.push(
      `<text x="${entryX.toFixed(1)}" y="${arrowY.toFixed(1)}" text-anchor="middle" font-family="${CHART_FONT}" font-size="24" font-weight="bold" fill="${arrowColor}">${arrowSymbol}</text>`
    );
  }

  // ── Trade level lines (ENTRY / TP / SL / NOW) starting from entry candle ─
  const levelDefs: Array<{
    key: "ENTRY" | "TP" | "SL" | "NOW";
    price: number;
    color: string;
    dash?: string;
  }> = [];

  if (position.openPrice > 0 && position.openPrice >= range.min && position.openPrice <= range.max) {
    levelDefs.push({ key: "ENTRY", price: position.openPrice, color: CHART_COLORS.entry, dash: "14 10" });
  }
  if (position.tp > 0 && position.tp >= range.min && position.tp <= range.max) {
    levelDefs.push({ key: "TP", price: position.tp, color: CHART_COLORS.tp, dash: "14 10" });
  }
  if (position.sl > 0 && position.sl >= range.min && position.sl <= range.max) {
    levelDefs.push({ key: "SL", price: position.sl, color: CHART_COLORS.sl, dash: "14 10" });
  }
  if (
    Number.isFinite(position.currentPrice) &&
    position.currentPrice! > 0 &&
    position.currentPrice! >= range.min &&
    position.currentPrice! <= range.max
  ) {
    const key = isClosed ? "CLOSE" : "NOW";
    levelDefs.push({ key: key as any, price: position.currentPrice!, color: CHART_COLORS.now });
  }

  // Anti-overlap logic for labels
  type FormattedLabel = {
    key: "ENTRY" | "TP" | "SL" | "NOW" | "CLOSE";
    price: number;
    color: string;
    dash?: string;
    labelStr: string;
    labelW: number;
    labelH: number;
    rawY: number;
    labelY: number;
  };

  const labelH = 34;
  const minGap = 36;
  const renderedLabels: FormattedLabel[] = levelDefs.map((lvl) => {
    const rawY = yAt(lvl.price);
    const labelStr = `${lvl.key} ${fmtPrice(lvl.price, digits)}`;
    const labelW = labelStr.length * 15 + 24;
    return {
      ...lvl,
      labelStr,
      labelW,
      labelH,
      rawY,
      labelY: Math.max(plotY0 + 2, Math.min(plotY1 - labelH - 2, rawY - labelH / 2)),
    };
  });

  renderedLabels.sort((a, b) => a.rawY - b.rawY);
  for (let i = 1; i < renderedLabels.length; i++) {
    if (renderedLabels[i]!.labelY < renderedLabels[i - 1]!.labelY + minGap) {
      renderedLabels[i]!.labelY = renderedLabels[i - 1]!.labelY + minGap;
    }
  }

  for (const lvl of renderedLabels) {
    const dashAttr = lvl.dash ? ` stroke-dasharray="${lvl.dash}"` : "";
    parts.push(`<line x1="${entryX.toFixed(1)}" y1="${lvl.rawY.toFixed(1)}" x2="${plotX1}" y2="${lvl.rawY.toFixed(1)}" stroke="${lvl.color}" stroke-width="3"${dashAttr} opacity="0.95"/>`);
    parts.push(`<rect x="${plotX1 - lvl.labelW + 8}" y="${lvl.labelY.toFixed(1)}" width="${lvl.labelW}" height="${lvl.labelH}" rx="7" fill="${CHART_COLORS.bg}"/>`);
    parts.push(`<text x="${plotX1 - 16}" y="${(lvl.labelY + 23).toFixed(1)}" text-anchor="end" font-family="${CHART_FONT}" font-size="22" font-weight="bold" fill="${lvl.color}">${esc(lvl.labelStr)}</text>`);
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
      parts.push(`<text x="${xPos.toFixed(1)}" y="${CHART_HEIGHT - 36}" text-anchor="${anchor}" font-family="${CHART_FONT}" font-size="18" fill="${CHART_COLORS.axisLabel}">${esc(fmtTime(bar.timestamp))}</text>`);
    }
  }

  if (sourceNote) {
    parts.push(`<text x="${padL}" y="${CHART_HEIGHT - 12}" font-family="${CHART_FONT}" font-size="16" fill="#52525b">${esc(sourceNote)}</text>`);
  }
  parts.push(`<text x="${plotX1}" y="${CHART_HEIGHT - 12}" text-anchor="end" font-family="${CHART_FONT}" font-size="16" fill="#52525b">${isVi ? "Giờ Việt Nam (UTC+7)" : "Vietnam time (UTC+7)"}</text>`);

  parts.push("</svg>");
  return parts.join("\n");
}

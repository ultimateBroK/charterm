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

/** Compute the visible y-range including all bars AND all trade levels. */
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
  const levels = [
    position.openPrice,
    position.sl,
    position.tp,
    position.currentPrice,
  ].filter((v): v is number => typeof v === "number" && Number.isFinite(v) && v > 0);
  for (const v of levels) {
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
  const padL = 84;
  const padR = 64;
  // Right-side shift zone: level labels (TP/SL/ENTRY/NOW plates) live here,
  // and the candle area STOPS before it — like MT5's "shift chart to the
  // right", so the real candles near the edge are never covered by the
  // price column.
  const labelZone = 232;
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

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CHART_WIDTH}" height="${CHART_HEIGHT}" viewBox="0 0 ${CHART_WIDTH} ${CHART_HEIGHT}">`
  );
  parts.push(`<rect x="0" y="0" width="${CHART_WIDTH}" height="${CHART_HEIGHT}" fill="${CHART_COLORS.bg}"/>`);

  // ── Header ──────────────────────────────────────────────────────────────
  const badgeColor = isBuy ? CHART_COLORS.badgeBuy : CHART_COLORS.badgeSell;
  const badgeText = isBuy ? "BUY · LONG" : "SELL · SHORT";
  const title = isVi ? "VỊ THẾ MỞ · BIỂU ĐỒ" : "OPEN POSITION · CHART";
  const tf = timeframeLabel ? ` · ${timeframeLabel}` : "";

  parts.push(`<text x="${padL}" y="64" font-family="${CHART_FONT}" font-size="44" font-weight="bold" fill="${CHART_COLORS.text}">${esc(symbol)}</text>`);
  // Type badge
  const badgeW = badgeText.length * 26 + 36;
  parts.push(`<rect x="${padL + 250}" y="38" width="${badgeW}" height="42" rx="10" fill="${badgeColor}"/>`);
  parts.push(`<text x="${padL + 250 + 18}" y="67" font-family="${CHART_FONT}" font-size="24" font-weight="bold" fill="#000000">${esc(badgeText)}</text>`);

  const metaBits: string[] = [];
  if (position.volume) metaBits.push(`${esc(position.volume)} LOT`);
  if (position.ticket) metaBits.push(`#${esc(position.ticket)}`);
  if (metaBits.length > 0) {
    parts.push(`<text x="${padL}" y="112" font-family="${CHART_FONT}" font-size="24" fill="${CHART_COLORS.headerMuted}">${metaBits.join("   ·   ")}</text>`);
  }

  // Right header: prices
  let rightLines = `<text text-anchor="end" x="${plotX1}" y="64" font-family="${CHART_FONT}" font-size="24" fill="${CHART_COLORS.headerMuted}">${isVi ? "GIÁ VÀO LỆNH" : "ENTRY PRICE"}</text>`;
  rightLines += `<text text-anchor="end" x="${plotX1}" y="102" font-family="${CHART_FONT}" font-size="40" font-weight="bold" fill="${CHART_COLORS.text}">${esc(fmtPrice(position.openPrice, digits))}</text>`;
  parts.push(rightLines);

  if (Number.isFinite(position.profit) && position.profit !== undefined) {
    const pnl = position.profit;
    const pnlColor = pnl >= 0 ? CHART_COLORS.up : CHART_COLORS.down;
    const pnlText = `${pnl >= 0 ? "+" : ""}${pnl.toFixed(2)}`;
    parts.push(`<text text-anchor="end" x="${plotX1}" y="138" font-family="${CHART_FONT}" font-size="26" font-weight="bold" fill="${pnlColor}">P/L ${esc(pnlText)}</text>`);
  }

  // Title pill on the header divider line
  parts.push(`<text x="${padL}" y="178" font-family="${CHART_FONT}" font-size="22" fill="${CHART_COLORS.axisLabel}">${esc(title + tf)}</text>`);
  parts.push(`<line x1="${padL}" y1="194" x2="${plotX1}" y2="194" stroke="#101010" stroke-width="2"/>`);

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

  // ── Trade level lines (ENTRY / TP / SL / NOW) ───────────────────────────
  const levelDefs: Array<{
    key: "ENTRY" | "TP" | "SL" | "NOW";
    price: number;
    color: string;
    dash?: string;
  }> = [
    { key: "ENTRY", price: position.openPrice, color: CHART_COLORS.entry, dash: "14 10" },
  ];
  if (position.tp > 0) levelDefs.push({ key: "TP", price: position.tp, color: CHART_COLORS.tp, dash: "14 10" });
  if (position.sl > 0) levelDefs.push({ key: "SL", price: position.sl, color: CHART_COLORS.sl, dash: "14 10" });
  if (Number.isFinite(position.currentPrice) && position.currentPrice! > 0) {
    levelDefs.push({ key: "NOW", price: position.currentPrice!, color: CHART_COLORS.now });
  }

  for (const lvl of levelDefs) {
    const y = yAt(lvl.price);
    const dashAttr = lvl.dash ? ` stroke-dasharray="${lvl.dash}"` : "";
    parts.push(`<line x1="${plotX0}" y1="${y.toFixed(1)}" x2="${plotX1}" y2="${y.toFixed(1)}" stroke="${lvl.color}" stroke-width="3"${dashAttr} opacity="0.95"/>`);
    // Right-side label (black backing plate so grid/lines don't cross text)
    const label = `${lvl.key} ${fmtPrice(lvl.price, digits)}`;
    const labelW = label.length * 15 + 24;
    const labelH = 34;
    const labelY = Math.max(plotY0 + 2, Math.min(plotY1 - labelH - 2, y - labelH / 2));
    parts.push(`<rect x="${plotX1 - labelW + 8}" y="${labelY.toFixed(1)}" width="${labelW}" height="${labelH}" rx="7" fill="${CHART_COLORS.bg}"/>`);
    parts.push(`<text x="${plotX1 - 16}" y="${(labelY + 23).toFixed(1)}" text-anchor="end" font-family="${CHART_FONT}" font-size="22" font-weight="bold" fill="${lvl.color}">${esc(label)}</text>`);
  }

  // ── Time axis + footer ──────────────────────────────────────────────────
  if (n > 1) {
    const tIdx = (t: number) => Math.min(n - 1, Math.round(t * (n - 1)));
    const fmtTime = (ts: number): string => {
      const d = new Date(ts + 7 * 3600 * 1000); // UTC+7 (Asia/Ho_Chi_Minh)
      const hh = String(d.getUTCHours()).padStart(2, "0");
      const mm = String(d.getUTCMinutes()).padStart(2, "0");
      return `${d.getUTCDate()}/${d.getUTCMonth() + 1} ${hh}:${mm}`;
    };
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const bar = bars[tIdx(t)]!;
      parts.push(`<text x="${xAt(tIdx(t)).toFixed(1)}" y="${CHART_HEIGHT - 26}" text-anchor="middle" font-family="${CHART_FONT}" font-size="20" fill="${CHART_COLORS.axisLabel}">${esc(fmtTime(bar.timestamp))}</text>`);
    }
  }
  parts.push(`<text x="${plotX1}" y="${CHART_HEIGHT - 8}" text-anchor="end" font-family="${CHART_FONT}" font-size="20" fill="#3f3f3f">${isVi ? "Giờ Việt Nam (UTC+7)" : "Vietnam time (UTC+7)"}</text>`);

  if (sourceNote) {
    parts.push(`<text x="${padL}" y="${CHART_HEIGHT - 8}" font-family="${CHART_FONT}" font-size="18" fill="#3f3f3f">${esc(sourceNote)}</text>`);
  }

  parts.push("</svg>");
  return parts.join("\n");
}

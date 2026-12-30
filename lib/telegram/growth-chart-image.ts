/**
 * Account Growth & Equity Curve SVG Builder — pure, no external deps.
 *
 * Renders a high-resolution 1600x900 vector canvas on a PURE BLACK background (#000000)
 * synchronized with the Telegram position chart theme and Trade History metrics.
 * Features account metric cards, trade-by-trade equity curve, nice round Y-axis scale (with $0 baseline),
 * peak/trough indicators, and max drawdown.
 */
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import type { TradingOverviewData, CumulativePnlPoint } from "@/lib/mt5/analytics";

export const GROWTH_CHART_WIDTH = 1600;
export const GROWTH_CHART_HEIGHT = 900;

export const GROWTH_CHART_COLORS = {
  bg: "#000000",
  cardBg: "#09090b",
  border: "#1f2937",
  grid: "#141414",
  gridZero: "#4b5563",
  axisLabel: "#6b7280",
  headerMuted: "#9ca3af",
  text: "#f3f4f6",
  up: "#00df81",
  down: "#f43f5e",
  sky: "#38bdf8",
  amber: "#fbbf24",
  footer: "#52525b",
} as const;

export const GROWTH_CHART_FONT =
  "'JetBrains Mono', 'JetBrainsMonoNL Nerd Font', 'Barlow', ui-monospace, 'DejaVu Sans Mono', monospace";

export type GrowthChartOptions = {
  account: Mt5AccountSummary;
  overview: TradingOverviewData;
  language?: "vi" | "en";
};

function esc(s: string | number): string {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtAxisPnl(val: number): string {
  if (Math.abs(val) < 0.01) return "$0";
  const sign = val > 0 ? "+" : "-";
  const abs = Math.abs(val);
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(abs >= 1e10 ? 1 : 2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(abs >= 1e7 ? 1 : 2)}M`;
  if (abs >= 1e4) return `${sign}$${(abs / 1e3).toFixed(abs >= 1e5 ? 0 : 1)}k`;
  return `${sign}$${Math.round(abs).toLocaleString("en-US")}`;
}

function fmtCardUsd(val: number, showSign = false): string {
  const safe = Number.isFinite(val) ? val : 0;
  const abs = Math.abs(safe);
  const formatted = abs.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (safe < -0.005) return `-$${formatted}`;
  if (showSign && safe > 0.005) return `+$${formatted}`;
  return `$${formatted}`;
}

/**
 * Computes clean, human-friendly Y-axis scale with nice round step sizes
 * that ALWAYS includes $0 as an explicit grid line.
 */
export function computeNiceYScale(
  minVal: number,
  maxVal: number,
  targetTicks = 6
): { yMin: number; yMax: number; ticks: number[] } {
  let min = Math.min(0, Number.isFinite(minVal) ? minVal : 0);
  let max = Math.max(0, Number.isFinite(maxVal) ? maxVal : 0);

  if (min === max || !Number.isFinite(min) || !Number.isFinite(max)) {
    min = Math.min(0, Number.isFinite(min) ? min : 0) - 100;
    max = Math.max(0, Number.isFinite(max) ? max : 0) + 100;
  }

  const rawRange = Math.max(1, max - min);
  const pad = rawRange * 0.15;
  const pMin = min - pad;
  const pMax = max + pad;
  const range = Math.max(1, pMax - pMin);

  const rawStep = Math.max(0.01, range / Math.max(1, targetTicks - 1));
  const mag = Math.pow(10, Math.floor(Math.log10(Math.max(0.01, rawStep))));
  const residual = rawStep / (mag || 1);

  let niceStep: number;
  if (residual <= 1.5) niceStep = 1 * mag;
  else if (residual <= 3) niceStep = 2 * mag;
  else if (residual <= 7) niceStep = 5 * mag;
  else niceStep = 10 * mag;

  niceStep = Math.max(1, Math.round(niceStep));

  let tickMin = Math.floor(pMin / niceStep) * niceStep;
  let tickMax = Math.ceil(pMax / niceStep) * niceStep;

  if (min <= 0 && max >= 0) {
    if (tickMin > 0) tickMin = 0;
    if (tickMax < 0) tickMax = 0;
  }

  const ticks: number[] = [];
  for (let val = tickMax; val >= tickMin - 1e-9; val -= niceStep) {
    ticks.push(Math.round(val * 100) / 100);
  }

  if (ticks.length === 0) {
    ticks.push(tickMax, 0, tickMin);
  }

  return {
    yMin: tickMin,
    yMax: tickMax,
    ticks,
  };
}

export function buildGrowthChartSvg(opts: GrowthChartOptions): string {
  const { account, overview, language = "vi" } = opts;
  const isVi = language === "vi";

  const W = GROWTH_CHART_WIDTH;
  const H = GROWTH_CHART_HEIGHT;

  const rawPoints: CumulativePnlPoint[] = overview?.cumulativePnl?.points ?? [];

  // Key Metrics with robust finite number guards
  const netPnL = Number.isFinite(overview?.netPnL) ? overview.netPnL : 0;
  const winRate = Number.isFinite(overview?.winRatePercent) ? overview.winRatePercent : 0;
  const wins = Number.isFinite(overview?.winsCount) ? overview.winsCount : 0;
  const losses = Number.isFinite(overview?.lossesCount) ? overview.lossesCount : 0;
  const be = Number.isFinite(overview?.beCount) ? overview.beCount : 0;
  const currentBalance = Number.isFinite(account?.balance) ? account.balance : 0;
  const currentEquity = Number.isFinite(account?.equity)
    ? account.equity
    : currentBalance > 0
    ? currentBalance
    : 0;

  const rawBaseBalance = account?.initialBalance || (account ? currentBalance - netPnL : 0);
  const baseBalance = Number.isFinite(rawBaseBalance) && rawBaseBalance > 0 ? rawBaseBalance : (currentBalance > 0 ? currentBalance : 10000);
  const netPnLPercent = overview?.netPnLChangePercent !== undefined && Number.isFinite(overview.netPnLChangePercent) && overview.netPnLChangePercent !== 0
    ? overview.netPnLChangePercent
    : (netPnL / baseBalance) * 100;

  const isProfit = netPnL >= 0;
  const themeColor = isProfit ? GROWTH_CHART_COLORS.up : GROWTH_CHART_COLORS.down;

  // Build chart points accurately (trade-by-trade)
  let chartData: { label: string; pnl: number }[] = [];
  if (rawPoints.length > 0) {
    // Prepend initial zero baseline if first trade point is not zero
    if (rawPoints[0].cumulativePnl !== 0) {
      chartData.push({
        label: isVi ? "Bắt đầu" : "Start",
        pnl: 0,
      });
    }
    rawPoints.forEach((p) => {
      let formattedLabel = p.date || "";
      if (/^\d{4}-\d{2}-\d{2}$/.test(p.date)) {
        const [, m, d] = p.date.split("-");
        formattedLabel = `${d}/${m}`;
      }
      const safePnl = Number.isFinite(p.cumulativePnl) ? p.cumulativePnl : 0;
      chartData.push({
        label: formattedLabel || (isVi ? "Lệnh" : "Trade"),
        pnl: safePnl,
      });
    });
  }

  // Ensure at least 2 points exist for continuous area/line rendering
  if (chartData.length === 0) {
    chartData = [
      { label: isVi ? "Bắt đầu" : "Start", pnl: 0 },
      { label: isVi ? "Hiện tại" : "Current", pnl: netPnL },
    ];
  } else if (chartData.length === 1) {
    chartData.unshift({ label: isVi ? "Bắt đầu" : "Start", pnl: 0 });
  }

  // Calculate Max Drawdown from trade points
  let peakSoFar = -Infinity;
  let maxDd = 0;
  chartData.forEach((d) => {
    if (d.pnl > peakSoFar) peakSoFar = d.pnl;
    const dd = peakSoFar - d.pnl;
    if (dd > maxDd) maxDd = dd;
  });
  const maxDrawdown = Number.isFinite(maxDd) ? Math.round(maxDd * 100) / 100 : 0;
  const rawMaxDrawdownPct = (maxDrawdown / baseBalance) * 100;
  const maxDrawdownPct = Number.isFinite(rawMaxDrawdownPct) ? rawMaxDrawdownPct : 0;

  // Compute nice Y-axis scale (with $0 baseline guaranteed)
  const minPnlData = Math.min(...chartData.map((d) => (Number.isFinite(d.pnl) ? d.pnl : 0)));
  const maxPnlData = Math.max(...chartData.map((d) => (Number.isFinite(d.pnl) ? d.pnl : 0)));
  const { yMin, yMax, ticks: yTicks } = computeNiceYScale(minPnlData, maxPnlData, 6);

  // Chart bounds
  const cLeft = 160;
  const cRight = 1520;
  const cTop = 275;
  const cBottom = 780;
  const cW = cRight - cLeft;
  const cH = cBottom - cTop;

  // Mapping helpers with zero-division protection
  const getX = (index: number) => {
    if (chartData.length <= 1) return cLeft + cW / 2;
    return cLeft + (index / (chartData.length - 1)) * cW;
  };

  const getY = (val: number) => {
    const ySpan = yMax - yMin;
    if (ySpan <= 0) return (cBottom + cTop) / 2;
    const ratio = (val - yMin) / ySpan;
    return cBottom - ratio * cH;
  };

  const zeroY = getY(0);

  // SVG Path strings
  const polyPoints = chartData.map((d, i) => `${getX(i).toFixed(1)},${getY(d.pnl).toFixed(1)}`);
  const linePath = `M ${polyPoints.join(" L ")}`;
  // Area path fills down to cBottom safely (no self-intersection or out-of-bounds bleed)
  const areaPath = `M ${polyPoints[0]} L ${polyPoints.join(" L ")} L ${getX(chartData.length - 1).toFixed(1)},${cBottom.toFixed(1)} L ${getX(0).toFixed(1)},${cBottom.toFixed(1)} Z`;

  // Grid X ticks (evenly spaced across chart points, preventing label collision)
  const xTickIndices: number[] = [];
  if (chartData.length <= 1) {
    xTickIndices.push(0);
  } else {
    const targetTicks = Math.min(6, chartData.length);
    const maxIdx = chartData.length - 1;
    const rawIndices: number[] = [];
    for (let k = 0; k < targetTicks; k++) {
      const idx = Math.round((k / (targetTicks - 1)) * maxIdx);
      if (!rawIndices.includes(idx)) {
        rawIndices.push(idx);
      }
    }

    if (rawIndices[rawIndices.length - 1] !== maxIdx) {
      rawIndices.push(maxIdx);
    }

    // Filter out any ticks that are too close in pixel space (min 140px gap)
    // Always prioritize keeping index 0 (Start) and maxIdx (Latest trade)
    const minPixelGap = 140;
    const filtered: number[] = [];
    for (let i = 0; i < rawIndices.length; i++) {
      const idx = rawIndices[i];
      if (i === 0) {
        filtered.push(idx);
        continue;
      }
      if (idx === maxIdx) {
        while (
          filtered.length > 1 &&
          getX(maxIdx) - getX(filtered[filtered.length - 1]) < minPixelGap
        ) {
          filtered.pop();
        }
        filtered.push(maxIdx);
        continue;
      }
      const prevIdx = filtered[filtered.length - 1];
      if (getX(idx) - getX(prevIdx) >= minPixelGap) {
        filtered.push(idx);
      }
    }
    xTickIndices.push(...filtered);
  }

  // Find Peak and Trough points
  let peakIdx = 0;
  let troughIdx = 0;
  chartData.forEach((d, i) => {
    if (d.pnl > chartData[peakIdx].pnl) peakIdx = i;
    if (d.pnl < chartData[troughIdx].pnl) troughIdx = i;
  });

  const lastIdx = chartData.length - 1;

  const parts: string[] = [];
  parts.push(`<?xml version="1.0" encoding="UTF-8"?>`);
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`);
  parts.push(`  <defs>`);
  parts.push(`    <linearGradient id="areaGrad" x1="0%" y1="0%" x2="0%" y2="100%">`);
  parts.push(`      <stop offset="0%" stop-color="${themeColor}" stop-opacity="0.32"/>`);
  parts.push(`      <stop offset="60%" stop-color="${themeColor}" stop-opacity="0.08"/>`);
  parts.push(`      <stop offset="100%" stop-color="${themeColor}" stop-opacity="0.0"/>`);
  parts.push(`    </linearGradient>`);
  parts.push(`    <filter id="lineGlow" x="-20%" y="-20%" width="140%" height="140%">`);
  parts.push(`      <feGaussianBlur stdDeviation="5" result="blur"/>`);
  parts.push(`      <feComposite in="SourceGraphic" in2="blur" operator="over"/>`);
  parts.push(`    </filter>`);
  parts.push(`  </defs>`);

  // PURE BLACK BACKGROUND
  parts.push(`  <rect width="${W}" height="${H}" fill="${GROWTH_CHART_COLORS.bg}"/>`);

  // HEADER PANEL CONTAINER
  parts.push(`  <rect x="50" y="32" width="1500" height="195" rx="16" fill="${GROWTH_CHART_COLORS.cardBg}" stroke="${GROWTH_CHART_COLORS.border}" stroke-width="1.5"/>`);

  // Left Title + Badge
  const titleText = isVi ? "BÁO CÁO TĂNG TRƯỜNG TÀI KHOẢN" : "ACCOUNT GROWTH REPORT";
  parts.push(`  <text x="80" y="76" font-family="${GROWTH_CHART_FONT}" font-size="28" font-weight="bold" fill="${GROWTH_CHART_COLORS.text}">${esc(titleText)}</text>`);

  const badgeText = isProfit ? (isVi ? "THẮNG" : "PROFIT") : (isVi ? "THUA" : "LOSS");
  const badgeColor = themeColor;
  const badgeW = badgeText.length * 11 + 32;
  const badgeX = 80 + titleText.length * 17 + 20;
  parts.push(`  <rect x="${badgeX}" y="50" width="${badgeW}" height="34" rx="8" fill="${badgeColor}"/>`);
  parts.push(`  <text x="${(badgeX + badgeW / 2).toFixed(1)}" y="73" text-anchor="middle" font-family="${GROWTH_CHART_FONT}" font-size="18" font-weight="bold" fill="#000000">${esc(badgeText)}</text>`);

  // Subheader
  const subText = `Login #${account.login || "N/A"}   ·   ${account.server || "MT5 Terminal"}`;
  parts.push(`  <text x="80" y="106" font-family="${GROWTH_CHART_FONT}" font-size="18" fill="${GROWTH_CHART_COLORS.headerMuted}">${esc(subText)}</text>`);

  // Right Header: Net PnL & %
  const netPnlFormatted = Math.abs(netPnL).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const pnlStr = `${netPnL >= 0 ? "+" : "-"}${netPnlFormatted} USD`;
  const pctStr = `(${netPnLPercent >= 0 ? "+" : ""}${netPnLPercent.toFixed(2)}%)`;
  parts.push(`  <text text-anchor="end" x="1520" y="74" font-family="${GROWTH_CHART_FONT}" font-size="32" font-weight="bold" fill="${themeColor}">${esc(pnlStr)}</text>`);
  parts.push(`  <text text-anchor="end" x="1520" y="106" font-family="${GROWTH_CHART_FONT}" font-size="20" font-weight="semibold" fill="${themeColor}">${esc(pctStr)}</text>`);

  // 4 STATS CARDS GRID INSIDE HEADER
  // Card 1: Balance
  parts.push(`  <g transform="translate(80, 126)">`);
  parts.push(`    <rect width="330" height="82" rx="10" fill="${GROWTH_CHART_COLORS.bg}" stroke="${GROWTH_CHART_COLORS.border}" stroke-width="1"/>`);
  parts.push(`    <text x="18" y="30" font-family="${GROWTH_CHART_FONT}" font-size="13" font-weight="bold" fill="${GROWTH_CHART_COLORS.headerMuted}">${esc(isVi ? "SỐ DƯ (BALANCE)" : "BALANCE")}</text>`);
  parts.push(`    <text x="18" y="62" font-family="${GROWTH_CHART_FONT}" font-size="22" font-weight="bold" fill="${GROWTH_CHART_COLORS.text}">$${currentBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</text>`);
  parts.push(`  </g>`);

  // Card 2: Equity
  parts.push(`  <g transform="translate(430, 126)">`);
  parts.push(`    <rect width="330" height="82" rx="10" fill="${GROWTH_CHART_COLORS.bg}" stroke="${GROWTH_CHART_COLORS.border}" stroke-width="1"/>`);
  parts.push(`    <text x="18" y="30" font-family="${GROWTH_CHART_FONT}" font-size="13" font-weight="bold" fill="${GROWTH_CHART_COLORS.headerMuted}">${esc(isVi ? "TÀI SẢN (EQUITY)" : "EQUITY")}</text>`);
  parts.push(`    <text x="18" y="62" font-family="${GROWTH_CHART_FONT}" font-size="22" font-weight="bold" fill="${GROWTH_CHART_COLORS.sky}">$${currentEquity.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</text>`);
  parts.push(`  </g>`);

  // Card 3: Win Rate
  parts.push(`  <g transform="translate(780, 126)">`);
  parts.push(`    <rect width="340" height="82" rx="10" fill="${GROWTH_CHART_COLORS.bg}" stroke="${GROWTH_CHART_COLORS.border}" stroke-width="1"/>`);
  parts.push(`    <text x="18" y="30" font-family="${GROWTH_CHART_FONT}" font-size="13" font-weight="bold" fill="${GROWTH_CHART_COLORS.headerMuted}">${esc(isVi ? "TỶ LỆ THẮNG (WIN RATE)" : "WIN RATE")}</text>`);
  parts.push(`    <text x="18" y="62" font-family="${GROWTH_CHART_FONT}" font-size="22" font-weight="bold" fill="${GROWTH_CHART_COLORS.amber}">${winRate.toFixed(1)}% <tspan font-size="14" font-weight="normal" fill="${GROWTH_CHART_COLORS.headerMuted}">(${wins}W / ${losses}L / ${be}BE)</tspan></text>`);
  parts.push(`  </g>`);

  // Card 4: Max Drawdown
  parts.push(`  <g transform="translate(1140, 126)">`);
  parts.push(`    <rect width="380" height="82" rx="10" fill="${GROWTH_CHART_COLORS.bg}" stroke="${GROWTH_CHART_COLORS.border}" stroke-width="1"/>`);
  parts.push(`    <text x="18" y="30" font-family="${GROWTH_CHART_FONT}" font-size="13" font-weight="bold" fill="${GROWTH_CHART_COLORS.headerMuted}">${esc(isVi ? "SỤT GIẢM TỐI ĐA (MAX DD)" : "MAX DRAWDOWN")}</text>`);
  parts.push(`    <text x="18" y="62" font-family="${GROWTH_CHART_FONT}" font-size="22" font-weight="bold" fill="${GROWTH_CHART_COLORS.down}">${esc(maxDrawdown > 0 ? fmtCardUsd(-maxDrawdown) : "$0.00")} <tspan font-size="14" font-weight="normal" fill="${GROWTH_CHART_COLORS.headerMuted}">(-${maxDrawdownPct.toFixed(2)}%)</tspan></text>`);
  parts.push(`  </g>`);

  // MAIN CHART CONTAINER (Height 615, y=245..860)
  parts.push(`  <rect x="50" y="245" width="1500" height="615" rx="16" fill="${GROWTH_CHART_COLORS.bg}" stroke="${GROWTH_CHART_COLORS.border}" stroke-width="1.5"/>`);

  // Y-AXIS GRID LINES & LABELS (Clean, round scale ticks)
  yTicks.forEach((val) => {
    const y = getY(val);
    if (y < cTop - 5 || y > cBottom + 5) return;
    const isZero = Math.abs(val) < 0.01;
    const valText = fmtAxisPnl(val);
    parts.push(`  <line x1="${cLeft}" y1="${y.toFixed(1)}" x2="${cRight}" y2="${y.toFixed(1)}" stroke="${isZero ? GROWTH_CHART_COLORS.gridZero : GROWTH_CHART_COLORS.grid}" stroke-width="${isZero ? "1.5" : "1"}" ${isZero ? 'stroke-dasharray="6 4"' : ""}/>`);
    parts.push(`  <text x="${cLeft - 16}" y="${(y + 6).toFixed(1)}" text-anchor="end" font-family="${GROWTH_CHART_FONT}" font-size="20" fill="${isZero ? "#e5e7eb" : GROWTH_CHART_COLORS.axisLabel}" font-weight="${isZero ? "bold" : "normal"}">${esc(valText)}</text>`);
  });

  // ZERO BASELINE LABEL HIGHLIGHT
  if (zeroY >= cTop && zeroY <= cBottom) {
    const zeroLabel = isVi ? "Đường hòa vốn ($0)" : "Break-even Line ($0)";
    const zeroLabelY = zeroY < cTop + 30 ? zeroY + 18 : zeroY - 8;
    parts.push(`  <text x="${cRight - 12}" y="${zeroLabelY.toFixed(1)}" text-anchor="end" font-family="${GROWTH_CHART_FONT}" font-size="14" font-weight="bold" fill="${GROWTH_CHART_COLORS.headerMuted}">${esc(zeroLabel)}</text>`);
  }

  // X-AXIS GRID LINES & LABELS
  xTickIndices.forEach((idx) => {
    const x = getX(idx);
    const label = chartData[idx]?.label || "";
    const anchor = idx === 0 ? "start" : idx === chartData.length - 1 ? "end" : "middle";
    parts.push(`  <line x1="${x.toFixed(1)}" y1="${cTop}" x2="${x.toFixed(1)}" y2="${cBottom}" stroke="${GROWTH_CHART_COLORS.grid}" stroke-width="1"/>`);
    parts.push(`  <text x="${x.toFixed(1)}" y="${cBottom + 36}" text-anchor="${anchor}" font-family="${GROWTH_CHART_FONT}" font-size="18" fill="${GROWTH_CHART_COLORS.axisLabel}">${esc(label)}</text>`);
  });

  // FILLED AREA UNDER CURVE
  parts.push(`  <path d="${areaPath}" fill="url(#areaGrad)"/>`);

  // SMOOTH GLOWING CURVE LINE
  parts.push(`  <path d="${linePath}" fill="none" stroke="${themeColor}" stroke-width="4" filter="url(#lineGlow)" stroke-linecap="round" stroke-linejoin="round"/>`);

  // PEAK POINT MARKER
  if (chartData.length >= 2 && chartData[peakIdx].pnl > 0) {
    const px = getX(peakIdx);
    const py = getY(chartData[peakIdx].pnl);
    const labelY = Math.max(cTop + 24, py - 20);
    const peakText = `PEAK ${fmtAxisPnl(chartData[peakIdx].pnl)}`;
    const badgeW = peakText.length * 11 + 24;

    const badgeOffsetX = px > cRight - 100 ? -badgeW / 2 - 20 : px < cLeft + 100 ? badgeW / 2 + 20 : 0;

    parts.push(`  <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="7" fill="${GROWTH_CHART_COLORS.up}" stroke="#ffffff" stroke-width="2"/>`);
    parts.push(`  <g transform="translate(${(px + badgeOffsetX).toFixed(1)}, ${labelY.toFixed(1)})">`);
    parts.push(`    <rect x="${(-badgeW / 2).toFixed(1)}" y="-22" width="${badgeW}" height="24" rx="6" fill="${GROWTH_CHART_COLORS.up}"/>`);
    parts.push(`    <text x="0" y="-5" text-anchor="middle" font-family="${GROWTH_CHART_FONT}" font-size="14" font-weight="bold" fill="#ffffff">${esc(peakText)}</text>`);
    parts.push(`  </g>`);
  }

  // TROUGH POINT MARKER
  if (chartData.length >= 2 && troughIdx !== peakIdx && chartData[troughIdx].pnl < 0) {
    const tx = getX(troughIdx);
    const ty = getY(chartData[troughIdx].pnl);
    const troughText = `LOW ${fmtAxisPnl(chartData[troughIdx].pnl)}`;
    const badgeW = troughText.length * 11 + 24;

    const labelY = troughIdx === lastIdx ? Math.max(cTop + 24, ty - 28) : Math.min(cBottom - 10, ty + 24);
    const badgeOffsetX = tx > cRight - 100 ? -badgeW / 2 - 20 : tx < cLeft + 100 ? badgeW / 2 + 20 : 0;

    parts.push(`  <circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="7" fill="${GROWTH_CHART_COLORS.down}" stroke="#ffffff" stroke-width="2"/>`);
    parts.push(`  <g transform="translate(${(tx + badgeOffsetX).toFixed(1)}, ${labelY.toFixed(1)})">`);
    parts.push(`    <rect x="${(-badgeW / 2).toFixed(1)}" y="-4" width="${badgeW}" height="24" rx="6" fill="${GROWTH_CHART_COLORS.down}"/>`);
    parts.push(`    <text x="0" y="13" text-anchor="middle" font-family="${GROWTH_CHART_FONT}" font-size="14" font-weight="bold" fill="#ffffff">${esc(troughText)}</text>`);
    parts.push(`  </g>`);
  }

  // CURRENT FINAL POINT MARKER
  const lx = getX(lastIdx);
  const ly = getY(chartData[lastIdx].pnl);
  parts.push(`  <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="8" fill="${themeColor}" stroke="#ffffff" stroke-width="2.5"/>`);
  parts.push(`  <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="14" fill="none" stroke="${themeColor}" stroke-width="1.5" stroke-dasharray="3 3"/>`);

  // (Bottom corner watermark texts removed per user request)

  parts.push(`</svg>`);
  return parts.join("\n");
}

/**
 * Account Growth & Equity Curve SVG Builder — pure, no external deps.
 *
 * Renders a high-resolution 1600x900 vector canvas with a pure black background (#000000),
 * account metric badges, dynamic glow gradients, equity curve line, peak/trough markers,
 * zero baseline, and grid axes.
 */
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import type { TradingOverviewData, CumulativePnlPoint } from "@/lib/mt5/analytics";

export const GROWTH_CHART_WIDTH = 1600;
export const GROWTH_CHART_HEIGHT = 900;

export const GROWTH_CHART_FONT =
  "'JetBrains Mono', 'JetBrainsMonoNL Nerd Font', 'Fantasque Sans Mono', ui-monospace, 'DejaVu Sans Mono', monospace";

export type GrowthChartOptions = {
  account: Mt5AccountSummary;
  overview: TradingOverviewData;
  language?: "vi" | "en";
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function buildGrowthChartSvg(opts: GrowthChartOptions): string {
  const { account, overview, language = "vi" } = opts;
  const isVi = language === "vi";

  const W = GROWTH_CHART_WIDTH;
  const H = GROWTH_CHART_HEIGHT;

  const points: CumulativePnlPoint[] = overview.cumulativePnl?.points ?? [];

  // Metrics
  const netPnL = overview.netPnL ?? 0;
  const netPnLPercent = overview.netPnLChangePercent ?? 0;
  const winRate = overview.winRatePercent ?? 0;
  const wins = overview.winsCount ?? 0;
  const losses = overview.lossesCount ?? 0;
  const be = overview.beCount ?? 0;
  const profitFactor = overview.profitFactor ?? 1.0;
  const totalTrades = overview.tradingActivity?.totalTrades ?? (wins + losses + be);
  const initialBal = account.initialBalance || (account.balance - netPnL);
  const currentEquity = account.equity || account.balance || 0;
  const currentBalance = account.balance || 0;

  const isProfit = netPnL >= 0;
  const themeColor = isProfit ? "#10b981" : "#f43f5e";
  const themeGlow = isProfit ? "rgba(16, 185, 129, 0.25)" : "rgba(244, 63, 94, 0.25)";
  const themeGradientId = isProfit ? "profitGradient" : "lossGradient";

  // Build chart points
  let chartData: { label: string; pnl: number }[] = [];
  if (points.length >= 2) {
    chartData = points.map((p) => ({ label: p.date, pnl: p.cumulativePnl }));
  } else if (points.length === 1) {
    chartData = [
      { label: "Start", pnl: 0 },
      { label: points[0].date, pnl: points[0].cumulativePnl },
    ];
  } else {
    // Fallback if no history points exist yet
    chartData = [
      { label: "Start", pnl: 0 },
      { label: "Current", pnl: netPnL },
    ];
  }

  // Calculate min & max PnL for scaling
  let minPnl = Math.min(0, ...chartData.map((d) => d.pnl));
  let maxPnl = Math.max(0, ...chartData.map((d) => d.pnl));

  if (minPnl === maxPnl) {
    minPnl -= 100;
    maxPnl += 100;
  }

  // Padding margin
  const range = maxPnl - minPnl;
  const marginPnl = range * 0.15;
  const yMin = minPnl - marginPnl;
  const yMax = maxPnl + marginPnl;

  // Chart bounds
  const cLeft = 140;
  const cRight = 1520;
  const cTop = 270;
  const cBottom = 800;
  const cW = cRight - cLeft;
  const cH = cBottom - cTop;

  // Mapping helpers
  const getX = (index: number) => {
    if (chartData.length <= 1) return cLeft + cW / 2;
    return cLeft + (index / (chartData.length - 1)) * cW;
  };

  const getY = (val: number) => {
    const ratio = (val - yMin) / (yMax - yMin);
    return cBottom - ratio * cH;
  };

  const zeroY = getY(0);

  // SVG Path strings
  const polyPoints = chartData.map((d, i) => `${getX(i).toFixed(1)},${getY(d.pnl).toFixed(1)}`);
  const linePath = `M ${polyPoints.join(" L ")}`;
  const areaPath = `M ${polyPoints[0]} L ${polyPoints.join(" L ")} L ${getX(chartData.length - 1).toFixed(1)},${zeroY.toFixed(1)} L ${getX(0).toFixed(1)},${zeroY.toFixed(1)} Z`;

  // Grid Y ticks (5 ticks)
  const yTicks: number[] = [];
  const tickCount = 5;
  for (let i = 0; i < tickCount; i++) {
    const val = yMin + (i / (tickCount - 1)) * (yMax - yMin);
    yTicks.push(val);
  }

  // Grid X ticks (max 6)
  const xTickIndices: number[] = [];
  const xStep = Math.max(1, Math.floor((chartData.length - 1) / 5));
  for (let i = 0; i < chartData.length; i += xStep) {
    xTickIndices.push(i);
  }
  if (xTickIndices[xTickIndices.length - 1] !== chartData.length - 1) {
    xTickIndices.push(chartData.length - 1);
  }

  // Find Peak and Trough points
  let peakIdx = 0;
  let troughIdx = 0;
  chartData.forEach((d, i) => {
    if (d.pnl > chartData[peakIdx].pnl) peakIdx = i;
    if (d.pnl < chartData[troughIdx].pnl) troughIdx = i;
  });

  const lastIdx = chartData.length - 1;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <style>
      .txt-font { font-family: ${GROWTH_CHART_FONT}; }
    </style>

    <!-- Background Linear & Radial Gradients -->
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#030712"/>
      <stop offset="50%" stop-color="#000000"/>
      <stop offset="100%" stop-color="#090d16"/>
    </linearGradient>

    <!-- Dynamic Translucent Area Gradient -->
    <linearGradient id="${themeGradientId}" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${themeColor}" stop-opacity="0.35"/>
      <stop offset="50%" stop-color="${themeColor}" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="${themeColor}" stop-opacity="0.0"/>
    </linearGradient>

    <!-- Header Card Gradient -->
    <linearGradient id="cardGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#111827" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="#1f2937" stop-opacity="0.6"/>
    </linearGradient>

    <!-- Line Glow Filter -->
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="6" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>
  </defs>

  <!-- PURE BLACK BACKGROUND WITH GRADIENT SHADE -->
  <rect width="${W}" height="${H}" fill="url(#bgGrad)" />

  <!-- DECORATIVE TOP HEADER BAR -->
  <rect x="0" y="0" width="${W}" height="6" fill="${themeColor}" />

  <!-- HEADER PANEL CONTAINER -->
  <rect x="40" y="30" width="1520" height="200" rx="20" fill="url(#cardGrad)" stroke="#374151" stroke-width="1.5"/>

  <!-- TITLE & SUBTITLE -->
  <text x="70" y="75" fill="#ffffff" class="txt-font" font-size="24" font-weight="800" letter-spacing="0.5">
    ${escapeXml(isVi ? "📈 BÁO CÁO ĐƯỜNG TĂNG TRƯỞNG TÀI KHOẢN" : "📈 ACCOUNT EQUITY & GROWTH REPORT")}
  </text>
  <text x="70" y="105" fill="#9ca3af" class="txt-font" font-size="14" font-weight="500">
    MT5 MCP Real Data • Login #${account.login || "N/A"} (${escapeXml(account.server || "MT5 Terminal")})
  </text>

  <!-- TOP RIGHT ACCOUNT BADGE -->
  <g transform="translate(1280, 55)">
    <rect width="250" height="40" rx="10" fill="${isProfit ? "rgba(16,185,129,0.15)" : "rgba(244,63,94,0.15)"}" stroke="${themeColor}" stroke-width="1"/>
    <text x="125" y="25" fill="${themeColor}" class="txt-font" font-size="15" font-weight="700" text-anchor="middle">
      ${isProfit ? "+" : ""}${netPnL.toFixed(2)} USD (${netPnLPercent >= 0 ? "+" : ""}${netPnLPercent.toFixed(2)}%)
    </text>
  </g>

  <!-- 4 STATS CARDS GRID INSIDE HEADER -->
  <!-- Card 1: Balance -->
  <g transform="translate(70, 130)">
    <rect width="340" height="80" rx="12" fill="#030712" stroke="#1f2937" stroke-width="1"/>
    <text x="20" y="30" fill="#9ca3af" class="txt-font" font-size="13" font-weight="600">${escapeXml(isVi ? "SỐ DƯ (BALANCE)" : "BALANCE")}</text>
    <text x="20" y="62" fill="#f3f4f6" class="txt-font" font-size="22" font-weight="800">$${currentBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</text>
  </g>

  <!-- Card 2: Equity -->
  <g transform="translate(430, 130)">
    <rect width="340" height="80" rx="12" fill="#030712" stroke="#1f2937" stroke-width="1"/>
    <text x="20" y="30" fill="#9ca3af" class="txt-font" font-size="13" font-weight="600">${escapeXml(isVi ? "TÀI SẢN (EQUITY)" : "EQUITY")}</text>
    <text x="20" y="62" fill="#38bdf8" class="txt-font" font-size="22" font-weight="800">$${currentEquity.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</text>
  </g>

  <!-- Card 3: Win Rate -->
  <g transform="translate(790, 130)">
    <rect width="340" height="80" rx="12" fill="#030712" stroke="#1f2937" stroke-width="1"/>
    <text x="20" y="30" fill="#9ca3af" class="txt-font" font-size="13" font-weight="600">${escapeXml(isVi ? "TỶ LỆ THẮNG (WIN RATE)" : "WIN RATE")}</text>
    <text x="20" y="62" fill="#fbbf24" class="txt-font" font-size="22" font-weight="800">${winRate.toFixed(1)}% <tspan font-size="13" font-weight="500" fill="#9ca3af">(${wins}W / ${losses}L / ${be}BE)</tspan></text>
  </g>

  <!-- Card 4: Profit Factor & Trades -->
  <g transform="translate(1150, 130)">
    <rect width="370" height="80" rx="12" fill="#030712" stroke="#1f2937" stroke-width="1"/>
    <text x="20" y="30" fill="#9ca3af" class="txt-font" font-size="13" font-weight="600">PROFIT FACTOR &amp; TRADES</text>
    <text x="20" y="62" fill="#a7f3d0" class="txt-font" font-size="22" font-weight="800">${profitFactor.toFixed(2)} <tspan font-size="13" font-weight="500" fill="#9ca3af">(${totalTrades} ${escapeXml(isVi ? "lệnh" : "trades")})</tspan></text>
  </g>

  <!-- MAIN CHART BACKGROUND CONTAINER -->
  <rect x="40" y="250" width="1520" height="580" rx="20" fill="#030712" stroke="#1f2937" stroke-width="1.5"/>

  <!-- Y-AXIS GRID LINES & LABELS -->
  ${yTicks
    .map((val) => {
      const y = getY(val);
      if (y < cTop || y > cBottom) return "";
      const isZeroLine = Math.abs(val) < 0.01;
      return `
    <line x1="${cLeft}" y1="${y.toFixed(1)}" x2="${cRight}" y2="${y.toFixed(1)}" stroke="${isZeroLine ? "#4b5563" : "#111827"}" stroke-width="${isZeroLine ? "1.5" : "1"}" ${isZeroLine ? 'stroke-dasharray="6,4"' : ""} />
    <text x="${cLeft - 15}" y="${(y + 4).toFixed(1)}" fill="${isZeroLine ? "#e5e7eb" : "#6b7280"}" class="txt-font" font-size="12" font-weight="${isZeroLine ? "700" : "500"}" text-anchor="end">
      ${val >= 0 ? "+" : ""}$${val.toFixed(0)}
    </text>`;
    })
    .join("")}

  <!-- X-AXIS GRID LINES & LABELS -->
  ${xTickIndices
    .map((idx) => {
      const x = getX(idx);
      const label = chartData[idx]?.label || "";
      return `
    <line x1="${x.toFixed(1)}" y1="${cTop}" x2="${x.toFixed(1)}" y2="${cBottom}" stroke="#111827" stroke-width="1" />
    <text x="${x.toFixed(1)}" y="${cBottom + 25}" fill="#6b7280" class="txt-font" font-size="12" font-weight="500" text-anchor="middle">
      ${escapeXml(label)}
    </text>`;
    })
    .join("")}

  <!-- ZERO PnL BASELINE HIGHLIGHT LABEL -->
  ${
    zeroY >= cTop && zeroY <= cBottom
      ? `<text x="${cRight - 10}" y="${(zeroY - 8).toFixed(1)}" fill="#9ca3af" class="txt-font" font-size="11" font-weight="600" text-anchor="end">${escapeXml(isVi ? "Đường hòa vốn ($0)" : "Break-even Line ($0)")}</text>`
      : ""
  }

  <!-- FILLED AREA UNDER CURVE -->
  <path d="${areaPath}" fill="url(#${themeGradientId})" />

  <!-- SMOOTH GLOWING CURVE LINE -->
  <path d="${linePath}" fill="none" stroke="${themeColor}" stroke-width="3.5" filter="url(#glow)" stroke-linecap="round" stroke-linejoin="round" />

  <!-- PEAK POINT MARKER (🚀) -->
  ${(() => {
    if (chartData.length < 2) return "";
    const px = getX(peakIdx);
    const py = getY(chartData[peakIdx].pnl);
    return `
    <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="7" fill="#10b981" stroke="#ffffff" stroke-width="2" />
    <g transform="translate(${px.toFixed(1)}, ${(py - 16).toFixed(1)})">
      <rect x="-45" y="-22" width="90" height="20" rx="6" fill="#10b981" />
      <text x="0" y="-8" fill="#ffffff" class="txt-font" font-size="11" font-weight="800" text-anchor="middle">
        PEAK +$${chartData[peakIdx].pnl.toFixed(0)}
      </text>
    </g>`;
  })()}

  <!-- TROUGH POINT MARKER (📉) -->
  ${(() => {
    if (chartData.length < 2 || troughIdx === peakIdx) return "";
    const tx = getX(troughIdx);
    const ty = getY(chartData[troughIdx].pnl);
    return `
    <circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="7" fill="#f43f5e" stroke="#ffffff" stroke-width="2" />
    <g transform="translate(${tx.toFixed(1)}, ${(ty + 22).toFixed(1)})">
      <rect x="-45" y="-4" width="90" height="20" rx="6" fill="#f43f5e" />
      <text x="0" y="10" fill="#ffffff" class="txt-font" font-size="11" font-weight="800" text-anchor="middle">
        LOW $${chartData[troughIdx].pnl.toFixed(0)}
      </text>
    </g>`;
  })()}

  <!-- CURRENT FINAL POINT MARKER (🎯) -->
  ${(() => {
    const lx = getX(lastIdx);
    const ly = getY(chartData[lastIdx].pnl);
    return `
    <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="8" fill="${themeColor}" stroke="#ffffff" stroke-width="2.5" />
    <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="14" fill="none" stroke="${themeColor}" stroke-width="1.5" stroke-dasharray="3,3" />`;
  })()}

  <!-- BOTTOM FOOTER WATERMARK -->
  <text x="${W / 2}" y="875" fill="#4b5563" class="txt-font" font-size="13" font-weight="500" text-anchor="middle">
    ${escapeXml(isVi ? "MT5 MCP Automatic Dispatcher • Antigravity Trading System" : "MT5 MCP Automatic Dispatcher • Antigravity Trading System")}
  </text>
</svg>`;
}

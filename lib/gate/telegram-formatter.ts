import type { GateAccountSnapshot, GateFxRates } from "./types";

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function fmtUsd(v: number): string {
  const sign = v < 0 ? "-" : "";
  return `${sign}$${Math.abs(v).toFixed(2)}`;
}

function fmtSignedUsd(v: number): string {
  const sign = v > 0 ? "+" : v < 0 ? "-" : "";
  return `${sign}$${Math.abs(v).toFixed(2)}`;
}

export function formatGateAccountTelegramMessage(
  snapshot: GateAccountSnapshot,
  fx: GateFxRates,
  language: "vi" | "en" = "vi",
): string {
  const isVi = language === "vi";
  const m = snapshot.metrics;
  const vndVal = Math.round(m.totalNavUsdt * fx.usdVnd).toLocaleString("en-US");
  const header = isVi
    ? `<b>📊 Báo Cáo Tài Chính Gate.io</b> (UID: <code>${snapshot.accountUid || "—"}</code>)`
    : `<b>📊 Gate.io Financial Snapshot</b> (UID: <code>${snapshot.accountUid || "—"}</code>)`;

  const lines: string[] = [
    header,
    "",
    `<b>${isVi ? "Tổng NAV" : "Total NAV"}:</b> <code>${fmtUsd(m.totalNavUsdt)} USDT</code> (${m.totalNavBtc.toFixed(6)} BTC · ~${vndVal} ₫)`,
    `<b>${isVi ? "PnL Chưa Chốt" : "Unrealized PnL"}:</b> <code>${fmtSignedUsd(m.unrealizedPnlUsdt)}</code> | <b>${isVi ? "Hôm Nay" : "Today"}:</b> <code>${fmtSignedUsd(m.todayPnlUsdt)}</code>`,
    `<b>Stocks/ETF:</b> <code>${fmtUsd(m.stocksEquityUsdt)}</code> (${isVi ? "Tiền mặt" : "Cash"}: ${fmtUsd(m.stocksCashUsdt)})`,
    `<b>Simple Earn:</b> <code>${fmtUsd(m.earnTotalUsdt)}</code> | <b>Spot:</b> <code>${fmtUsd(m.spotTotalUsdt)}</code>`,
    `<b>${isVi ? "Cổ Tức Đã Nhận" : "Dividends Received"}:</b> <code>$${m.totalDividendsUsdt.toFixed(4)}</code>`,
  ];

  if (snapshot.stockPositions.length > 0) {
    lines.push("");
    lines.push(`<b>${isVi ? "Vị Thế Stocks / ETF" : "Stocks / ETF Positions"}:</b>`);
    for (const pos of snapshot.stockPositions.slice(0, 8)) {
      const symbol = escapeHtml(pos.symbol);
      const desc = escapeHtml(pos.symbolDesc);
      lines.push(
        `• <b>${symbol}</b> (${desc}): ${pos.volume} @ $${pos.lastPrice.toFixed(2)} → <code>${fmtSignedUsd(pos.positionPnl)}</code> (${pos.pnlRatePct >= 0 ? "+" : ""}${pos.pnlRatePct.toFixed(2)}%)`,
      );
    }
  }

  if (snapshot.earnLends.length > 0) {
    lines.push("");
    lines.push(`<b>Simple Earn:</b>`);
    for (const lend of snapshot.earnLends.slice(0, 5)) {
      lines.push(
        `• <b>${escapeHtml(lend.currency)}</b>: ${lend.amount.toFixed(6)} (~${fmtUsd(lend.valueUsdt)})`,
      );
    }
  }

  const isoUtc = new Date(snapshot.fetchedAt).toISOString().replace("T", " ").slice(0, 19);
  lines.push("");
  lines.push(
    `<i>${isVi ? "Cập nhật" : "Updated"}: ${isoUtc} UTC</i>`,
  );

  return lines.join("\n");
}

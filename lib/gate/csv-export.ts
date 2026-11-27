import type { GateAccountSnapshot } from "./types";

const FORMULA_TRIGGER = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "";
  }
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }

  let str = String(value);
  if (FORMULA_TRIGGER.test(str)) {
    str = `'${str}`;
  }

  if (/[",\n\r']/.test(str) || str.startsWith("'")) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>): string {
  const lines = [
    headers.map((h) => sanitizeCsvCell(h)).join(","),
    ...rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(",")),
  ];
  return `\uFEFF${lines.join("\r\n")}`;
}

function isoTime(ts: number): string {
  if (!Number.isFinite(ts) || ts <= 0) return "";
  const ms = ts > 1e12 ? ts : ts * 1000;
  return new Date(ms).toISOString();
}

export function buildGatePositionsCsv(snapshot: GateAccountSnapshot): string {
  return toCsv(
    [
      "Symbol",
      "Description",
      "Exchange",
      "MarketStatus",
      "Quantity",
      "AvgCostPrice",
      "LastPrice",
      "MarketValueUSD",
      "CostBasisUSD",
      "UnrealizedPnL",
      "TodayPnL",
      "PnLRatePct",
      "WeightPct",
    ],
    snapshot.stockPositions.map((p) => [
      p.symbol,
      p.symbolDesc,
      p.exchange.toUpperCase(),
      p.tradeStatus,
      p.volume,
      p.avgCostPrice,
      p.lastPrice,
      p.marketValue.toFixed(4),
      p.costBasis.toFixed(4),
      p.positionPnl,
      p.todayPnl,
      p.pnlRatePct,
      p.weightPct.toFixed(2),
    ]),
  );
}

export function buildGateOrdersCsv(snapshot: GateAccountSnapshot): string {
  const all = [...snapshot.stockOpenOrders, ...snapshot.stockOrderHistory];
  return toCsv(
    [
      "OrderID",
      "Symbol",
      "Side",
      "Type",
      "Status",
      "Volume",
      "FilledVolume",
      "OrderPrice",
      "AvgFillPrice",
      "Commission",
      "CreatedAt",
      "CompletedAt",
    ],
    all.map((o) => [
      o.orderId,
      o.symbol,
      o.side.toUpperCase(),
      o.priceType,
      o.statusDesc,
      o.volume,
      o.fillVolume,
      o.price,
      o.avgFillPrice,
      o.commission,
      isoTime(o.timeSetup),
      isoTime(o.timeDone),
    ]),
  );
}

export function buildGateTransactionsCsv(snapshot: GateAccountSnapshot): string {
  return toCsv(
    [
      "TimeISO",
      "Type",
      "TypeDesc",
      "Symbol",
      "Asset",
      "Change",
      "BalanceAfter",
      "Fee",
      "TaxRate",
      "RefID",
    ],
    snapshot.stockTransactions.map((tx) => [
      isoTime(tx.time),
      tx.type,
      tx.typeDesc,
      tx.symbolDisplay || tx.symbol,
      tx.asset,
      tx.change,
      tx.balance,
      tx.fee ?? "",
      tx.taxRate ?? "",
      tx.refId,
    ]),
  );
}

export function buildGateEarnInterestCsv(snapshot: GateAccountSnapshot): string {
  return toCsv(
    ["TimeISO", "Currency", "InterestAmount", "ValueUSDT", "ActualRate", "Status"],
    snapshot.earnInterestRecords.map((r) => [
      isoTime(r.createTime),
      r.currency,
      r.interest,
      r.valueUsdt.toFixed(8),
      r.actualRate,
      r.status,
    ]),
  );
}

export function downloadCsv(filename: string, csvContent: string): void {
  if (typeof window === "undefined") return;
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

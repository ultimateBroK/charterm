import type { DisplayCurrency, GateFxRates } from "./types";

const DEFAULT_BTC_USDT = 60000;
const DEFAULT_USD_VND = 25500;

export function convertUsdtToCurrency(
  amountUsdt: number,
  currency: DisplayCurrency,
  fx: Pick<GateFxRates, "btcUsdt" | "usdVnd"> | null | undefined,
): number {
  const safe = Number.isFinite(amountUsdt) ? amountUsdt : 0;
  if (currency === "BTC") {
    const btc = fx && fx.btcUsdt > 0 ? fx.btcUsdt : DEFAULT_BTC_USDT;
    return safe / btc;
  }
  if (currency === "VND") {
    const vnd = fx && fx.usdVnd > 0 ? fx.usdVnd : DEFAULT_USD_VND;
    return safe * vnd;
  }
  return safe;
}

export function formatMoney(
  amountUsdt: number,
  currency: DisplayCurrency,
  fx: Pick<GateFxRates, "btcUsdt" | "usdVnd"> | null | undefined,
  opts?: { signed?: boolean; decimals?: number },
): string {
  const converted = convertUsdtToCurrency(amountUsdt, currency, fx);
  const abs = Math.abs(converted);
  const sign = opts?.signed
    ? converted > 0
      ? "+"
      : converted < 0
        ? "-"
        : ""
    : converted < 0
      ? "-"
      : "";

  if (currency === "BTC") {
    const dec = opts?.decimals ?? (abs < 0.001 && abs > 0 ? 8 : 6);
    return `${sign}${abs.toFixed(dec)} BTC`;
  }
  if (currency === "VND") {
    return `${sign}${Math.round(abs).toLocaleString("en-US")} ₫`;
  }
  const dec = opts?.decimals ?? (abs > 0 && abs < 0.01 ? 4 : 2);
  return `${sign}$${abs.toLocaleString("en-US", {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  })}`;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toValidDate(ts: number): Date | null {
  if (!Number.isFinite(ts) || ts <= 0) return null;
  const ms = ts > 1e12 ? ts : ts * 1000;
  const d = new Date(ms);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** International ISO-8601 date: YYYY-MM-DD */
export function formatDate(ts: number): string {
  const d = toValidDate(ts);
  if (!d) return "—";
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** International ISO-8601 date-time: YYYY-MM-DD HH:mm */
export function formatDateTime(ts: number, _locale?: "vi" | "en"): string {
  const d = toValidDate(ts);
  if (!d) return "—";
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** International ISO-8601 date-time with seconds: YYYY-MM-DD HH:mm:ss */
export function formatDateTimeSeconds(ts: number): string {
  const d = toValidDate(ts);
  if (!d) return "—";
  return `${formatDateTime(ts)}:${pad2(d.getSeconds())}`;
}

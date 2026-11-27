import { gatePublicGet } from "./client";
import type { DisplayCurrency, GateFxRates } from "./types";

const FX_TTL_MS = 5 * 60 * 1000;
const DEFAULT_BTC_USDT = 60000;
const DEFAULT_USD_VND = 25500;
const STABLECOINS = new Set(["USDT", "USDC", "USD", "FDUSD", "DAI", "TUSD", "USDE"]);

let cachedFx: GateFxRates | null = null;

export function clearGateFxCache(): void {
  cachedFx = null;
}

function toNum(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

async function fetchSpotLastPriceUsdt(currency: string): Promise<number | null> {
  const sym = currency.trim().toUpperCase();
  if (!sym) return null;
  if (STABLECOINS.has(sym)) return 1;
  try {
    const rows = await gatePublicGet<Array<{ last?: string }>>(
      "/spot/tickers",
      `currency_pair=${encodeURIComponent(`${sym}_USDT`)}`,
      { timeoutMs: 4000 },
    );
    const price = Array.isArray(rows) ? toNum(rows[0]?.last, 0) : 0;
    return price > 0 ? price : null;
  } catch {
    return null;
  }
}

async function fetchUsdVndRate(): Promise<{ rate: number; fallback: boolean }> {
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", {
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return { rate: DEFAULT_USD_VND, fallback: true };
    const json = (await res.json()) as { rates?: Record<string, number> };
    const vnd = toNum(json?.rates?.VND, 0);
    if (vnd > 1000) return { rate: vnd, fallback: false };
    return { rate: DEFAULT_USD_VND, fallback: true };
  } catch {
    return { rate: DEFAULT_USD_VND, fallback: true };
  }
}

export async function getGateFxRates(
  spotCurrencies: string[] = [],
  opts?: { forceRefresh?: boolean },
): Promise<GateFxRates> {
  const now = Date.now();
  const normalized = Array.from(
    new Set(
      spotCurrencies
        .map((c) => c.trim().toUpperCase())
        .filter((c) => c.length > 0 && c !== "BTC"),
    ),
  ).slice(0, 12);

  if (
    !opts?.forceRefresh &&
    cachedFx &&
    now - cachedFx.updatedAt < FX_TTL_MS &&
    normalized.every((c) => STABLECOINS.has(c) || c in cachedFx!.spotPricesUsdt)
  ) {
    return cachedFx;
  }

  const [btcPriceRes, usdVndRes, ...extraRes] = await Promise.allSettled([
    fetchSpotLastPriceUsdt("BTC"),
    fetchUsdVndRate(),
    ...normalized.map(async (c) => ({ c, p: await fetchSpotLastPriceUsdt(c) })),
  ]);

  const btcUsdt =
    btcPriceRes.status === "fulfilled" && btcPriceRes.value && btcPriceRes.value > 0
      ? btcPriceRes.value
      : cachedFx?.btcUsdt || DEFAULT_BTC_USDT;

  const usdVnd =
    usdVndRes.status === "fulfilled"
      ? usdVndRes.value.rate
      : cachedFx?.usdVnd || DEFAULT_USD_VND;

  const fxFallback =
    (usdVndRes.status === "fulfilled" ? usdVndRes.value.fallback : true) ||
    !(btcPriceRes.status === "fulfilled" && btcPriceRes.value && btcPriceRes.value > 0);

  const spotPricesUsdt: Record<string, number> = {
    ...(cachedFx?.spotPricesUsdt ?? {}),
    BTC: btcUsdt,
    USDT: 1,
    USDC: 1,
    USD: 1,
  };

  for (const item of extraRes) {
    if (item.status === "fulfilled" && item.value.p !== null) {
      spotPricesUsdt[item.value.c] = item.value.p;
    }
  }

  cachedFx = {
    btcUsdt,
    usdVnd,
    spotPricesUsdt,
    updatedAt: now,
    fxFallback,
  };
  return cachedFx;
}

export function convertFromUsdt(
  amountUsdt: number,
  currency: DisplayCurrency,
  rates: Pick<GateFxRates, "btcUsdt" | "usdVnd">,
): number {
  const safe = Number.isFinite(amountUsdt) ? amountUsdt : 0;
  if (currency === "BTC") {
    const btc = rates.btcUsdt > 0 ? rates.btcUsdt : DEFAULT_BTC_USDT;
    return safe / btc;
  }
  if (currency === "VND") {
    const vnd = rates.usdVnd > 0 ? rates.usdVnd : DEFAULT_USD_VND;
    return safe * vnd;
  }
  return safe;
}

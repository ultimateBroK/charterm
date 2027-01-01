import { expect, test } from "bun:test";
import { normalizeGateDemoCatalogResponse } from "./use-source-symbols";
import type { SourceCatalogResponse } from "@/lib/forex/source-catalog-types";

const cfdPayload = {
  source: "gate",
  total: 2,
  countsByClass: { metal: 1, forex: 1, index: 0, commodity: 0, equity: 0, crypto: 0 },
  scannedAt: "2027-01-01T00:00:00Z",
  cached: false,
  symbols: [
    {
      symbol: "XAUUSD",
      providerSymbol: "XAUUSD",
      label: "Gold / USD",
      assetClass: "metal",
      decimals: 2,
      source: "gate",
      marketType: "tradfi",
    },
    {
      symbol: "EURUSD",
      providerSymbol: "EURUSD",
      label: "EUR / USD",
      assetClass: "forex",
      decimals: 5,
      source: "gate",
      marketType: "tradfi",
    },
  ],
} satisfies SourceCatalogResponse;

const perpPayload = {
  market: "futures",
  source: "gate",
  total: 2,
  countsByClass: { metal: 1, forex: 0, index: 0, commodity: 0, equity: 0, crypto: 1 },
  scannedAt: "2027-01-01T00:00:00Z",
  cached: false,
  symbols: [
    {
      symbol: "XAU_USDT",
      providerSymbol: "XAU_USDT",
      label: "Gold Perp",
      assetClass: "metal",
      decimals: 2,
      source: "gate",
      marketType: "perp",
    },
    {
      symbol: "BTC_USDT",
      providerSymbol: "BTC_USDT",
      label: "Bitcoin Perp",
      assetClass: "crypto",
      decimals: 1,
      source: "gate",
      marketType: "perp",
    },
  ],
} satisfies SourceCatalogResponse & { market: string };

test("rejects stale CFD payload when requesting Gate Futures catalog", () => {
  expect(() => normalizeGateDemoCatalogResponse("gate-futures", cfdPayload)).toThrow(
    /Gate Futures catalog unavailable/i,
  );
  expect(() =>
    normalizeGateDemoCatalogResponse("gate-futures", { ...cfdPayload, market: "cfd" }),
  ).toThrow(/Expected Gate futures catalog/i);
});

test("accepts valid Futures perp catalog and strips non-perp items", () => {
  const res = normalizeGateDemoCatalogResponse("gate-futures", {
    ...perpPayload,
    symbols: [...perpPayload.symbols, cfdPayload.symbols[0]],
  });
  expect(res.total).toBe(2);
  expect(res.symbols.every((s) => s.marketType === "perp")).toBe(true);
  expect(res.countsByClass.metal).toBe(1);
  expect(res.countsByClass.crypto).toBe(1);
});

test("accepts valid CFD catalog and rejects futures payload", () => {
  const res = normalizeGateDemoCatalogResponse("gate-tradfi", cfdPayload);
  expect(res.total).toBe(2);
  expect(res.symbols.every((s) => s.marketType === "tradfi")).toBe(true);
  expect(() => normalizeGateDemoCatalogResponse("gate-tradfi", perpPayload)).toThrow(
    /Expected Gate cfd catalog/i,
  );
});

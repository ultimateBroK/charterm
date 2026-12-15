import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import {
  clearSourceCatalogCache,
  parseGateSpotTickersPayload,
  parseGateTradFiSymbolsPayload,
  parseProprHyperliquidCatalog,
  parseProprUniverseConfigPayload,
  scanGateSymbols,
  scanProprSymbols,
} from "./source-catalog";
import {
  canonicalizeGateSymbol,
  classifySymbol,
  getInstrumentMeta,
} from "./instruments";
import {
  clearDynamicProprCoins,
  resolveHyperliquidCoinForChartermSymbol,
} from "@/lib/propr/symbol-map";
import { DeskSymbolPicker, DeskSymbolPickerPanel } from "@/components/desk/desk-symbol-picker";
import {
  getSourceAssetDisplayName,
  resolveDisplaySymbolForSource,
} from "./source-catalog-types";

describe("Source Symbol Catalog (Gate & Propr)", () => {
  it("parses Gate TradFi base instruments and filters leverage duplicates", () => {
    const items = parseGateTradFiSymbolsPayload([
      { symbol: "XAUUSD", symbol_desc: "Gold", category_id: 1, price_precision: 2, is_base: true },
      { symbol: "XAUUSD1000", symbol_desc: "Gold 1000x", category_id: 1, price_precision: 2, is_base: false },
      { symbol: "NVDA", symbol_desc: "NVIDIA Corp", category_id: 2, price_precision: 2, is_base: true },
      { symbol: "HK50", symbol_desc: "Hang Seng 50", category_id: 3, price_precision: 2, is_base: true },
      { symbol: "EURNZD", symbol_desc: "EUR/NZD", category_id: 4, price_precision: 5, is_base: true },
      { symbol: "NG", symbol_desc: "Natural Gas", category_id: 5, price_precision: 3, is_base: true },
    ]);

    expect(items.map((i) => i.symbol)).toEqual(["XAUUSD", "NVDA", "HK50", "EURNZD", "NG"]);
    expect(items.find((i) => i.symbol === "NVDA")?.assetClass).toBe("equity");
    expect(items.find((i) => i.symbol === "HK50")?.assetClass).toBe("index");
    expect(items.find((i) => i.symbol === "EURNZD")?.decimals).toBe(5);
    expect(items.find((i) => i.symbol === "NG")?.assetClass).toBe("commodity");
  });

  it("parses Gate Spot tickers, excludes stablecoins & ETF tokens, and sorts by volume", () => {
    const items = parseGateSpotTickersPayload(
      [
        { currency_pair: "USDC_USDT", last: "1.0", quote_volume: "90000000" },
        { currency_pair: "BTC3L_USDT", last: "12.5", quote_volume: "50000000" },
        { currency_pair: "HYPE_USDT", last: "32.5", quote_volume: "40000000" },
        { currency_pair: "BTC_USDT", last: "95000", quote_volume: "2000000000" },
        { currency_pair: "ETH_BTC", last: "0.035", quote_volume: "10000000" },
      ],
      10,
    );

    expect(items.map((i) => i.symbol)).toEqual(["BTCUSD", "HYPEUSD"]);
    expect(items[1]).toMatchObject({
      symbol: "HYPEUSD",
      providerSymbol: "HYPE_USDT",
      assetClass: "crypto",
      marketType: "spot",
    });
  });

  it("parses Propr Hyperliquid xyz + main perps + live WS marks and skips delisted", () => {
    const items = parseProprHyperliquidCatalog({
      xyzUniverse: [
        { name: "xyz:GOLD", szDecimals: 3 },
        { name: "xyz:SP500", szDecimals: 2 },
        { name: "xyz:NVDA", szDecimals: 2 },
        { name: "xyz:EUR", szDecimals: 1 },
        { name: "xyz:DELISTED", isDelisted: true },
      ],
      mainUniverse: [
        { name: "BTC", szDecimals: 5 },
        { name: "HYPE", szDecimals: 2 },
        { name: "OLDCOIN", isDelisted: true },
      ],
      liveWsMarks: {
        "xyz:GOLD": 4800.5,
        HYPE: 34.2,
        "para:DRV": 0.145,
      },
    });

    const bySymbol = new Map(items.map((i) => [i.symbol, i]));
    expect(bySymbol.get("XAUUSD")).toMatchObject({
      providerSymbol: "xyz:GOLD",
      assetClass: "metal",
      hasLiveWs: true,
    });
    expect(bySymbol.get("US500")).toMatchObject({
      providerSymbol: "xyz:SP500",
      assetClass: "index",
    });
    expect(bySymbol.get("NVDA")).toMatchObject({
      providerSymbol: "xyz:NVDA",
      assetClass: "equity",
    });
    expect(bySymbol.get("EURUSD")).toMatchObject({
      providerSymbol: "xyz:EUR",
      assetClass: "forex",
    });
    expect(bySymbol.get("HYPEUSD")).toMatchObject({
      providerSymbol: "HYPE",
      assetClass: "crypto",
      hasLiveWs: true,
    });
    expect(bySymbol.get("PARA:DRV")).toMatchObject({
      providerSymbol: "para:DRV",
      hasLiveWs: true,
    });
    expect(bySymbol.has("DELISTED")).toBe(false);
    expect(bySymbol.has("OLDCOINUSD")).toBe(false);
  });

  it("registers scanned Gate and Propr symbols into runtime resolvers", async () => {
    clearSourceCatalogCache();
    clearDynamicProprCoins();

    const mockGateFetch: typeof fetch = (async (input) => {
      const url = String(input);
      if (url.includes("/tradfi/symbols")) {
        return new Response(
          JSON.stringify({
            data: {
              list: [
                { symbol: "COST", symbol_desc: "Costco Wholesale", category_id: 2, price_precision: 2, is_base: true },
                { symbol: "XPTUSD", symbol_desc: "Platinum", category_id: 1, price_precision: 2, is_base: true },
              ],
            },
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify([{ currency_pair: "SUI_USDT", last: "3.42", quote_volume: "50000000" }]),
        { status: 200 },
      );
    }) as typeof fetch;

    const gateCatalog = await scanGateSymbols({ fetchImpl: mockGateFetch });
    expect(gateCatalog.total).toBe(3);
    expect(gateCatalog.countsByClass.equity).toBe(1);
    expect(gateCatalog.countsByClass.metal).toBe(1);
    expect(gateCatalog.countsByClass.crypto).toBe(1);
    expect(canonicalizeGateSymbol("COST")).toEqual({ type: "tradfi", gateSymbol: "COST" });
    expect(canonicalizeGateSymbol("SUIUSD")).toEqual({ type: "spot", gateSymbol: "SUI_USDT" });
    expect(classifySymbol("COST").assetClass).toBe("equity");
    expect(classifySymbol("SUIUSD").isCrypto).toBe(true);
    expect(getInstrumentMeta("COST").label).toBe("Costco Wholesale");

    const mockProprFetch: typeof fetch = (async (_input, init) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as { dex?: string };
      if (body.dex === "xyz") {
        return new Response(
          JSON.stringify({ universe: [{ name: "xyz:PLTR" }, { name: "xyz:GOLD" }] }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({ universe: [{ name: "HYPE" }, { name: "BTC" }] }),
        { status: 200 },
      );
    }) as typeof fetch;

    const proprCatalog = await scanProprSymbols({
      fetchImpl: mockProprFetch,
      liveWsMarks: { "xyz:PLTR": 112.4, HYPE: 34.1 },
    });
    expect(proprCatalog.total).toBe(4);
    expect(resolveHyperliquidCoinForChartermSymbol("PLTR")).toBe("xyz:PLTR");
    expect(resolveHyperliquidCoinForChartermSymbol("HYPEUSD")).toBe("HYPE");
    expect(resolveHyperliquidCoinForChartermSymbol("EURCHF")).toBeNull();
  });

  it("renders DeskSymbolPickerPanel scoped to selected dataSource (Propr vs Gate)", () => {
    const proprHtml = renderToString(
      React.createElement(DeskSymbolPickerPanel, {
        symbol: "XAUUSD",
        dataSource: "propr",
        isVi: true,
        onChoose: () => {},
      }),
    );
    expect(proprHtml).toContain("Propr (Hyperliquid)");
    expect(proprHtml).toContain(">GOLD<");
    expect(proprHtml).toContain("xyz:GOLD");
    expect(proprHtml).toContain("Cổ phiếu");
    expect(proprHtml).toContain("NVDA");
    // EURCHF is NOT on Propr
    expect(proprHtml).not.toContain("EURCHF");

    const proprTriggerHtml = renderToString(
      React.createElement(DeskSymbolPicker, {
        symbol: "XAUUSD",
        dataSource: "propr",
        isVi: true,
        onSelect: () => {},
      }),
    );
    expect(proprTriggerHtml).toContain(">GOLD<");
    expect(getSourceAssetDisplayName({ symbol: "XAUUSD", providerSymbol: "xyz:GOLD", source: "propr" })).toBe("GOLD");
    expect(getSourceAssetDisplayName({ symbol: "XAUUSD", providerSymbol: "XAUUSD", source: "gate" })).toBe("XAUUSD");
    expect(resolveDisplaySymbolForSource("XAUUSD", "propr")).toBe("GOLD");
    expect(resolveDisplaySymbolForSource("XAUUSD", "gate")).toBe("XAUUSD");

    const gateHtml = renderToString(
      React.createElement(DeskSymbolPickerPanel, {
        symbol: "XAUUSD",
        dataSource: "gate",
        isVi: false,
        onChoose: () => {},
      }),
    );
    expect(gateHtml).toContain("Gate");
    expect(gateHtml).toContain(">XAUUSD<");
    expect(gateHtml).toContain("EURCHF");
  });

  it("filters Propr catalog strictly to whitelisted assets from propr.xyz/api/universe/config", async () => {
    clearSourceCatalogCache();

    const parsedWl = parseProprUniverseConfigPayload([
      { asset: "xyz:GOLD", status: "whitelisted" },
      { asset: "xyz:EUR", status: "blacklisted" },
      { asset: "xyz:PLATINUM", status: "blacklisted" },
      { asset: "BTC", status: "whitelisted" },
      { asset: "para:DRV", status: "whitelisted" },
    ]);
    expect(parsedWl.has("XYZ:GOLD")).toBe(true);
    expect(parsedWl.has("XYZ:EUR")).toBe(false);
    expect(parsedWl.has("XYZ:PLATINUM")).toBe(false);

    const mockFetch: typeof fetch = (async (input, init) => {
      const url = String(input);
      if (url.includes("/api/universe/config")) {
        return new Response(
          JSON.stringify({
            data: [
              { asset: "xyz:GOLD", status: "whitelisted" },
              { asset: "xyz:EUR", status: "blacklisted" },
              { asset: "xyz:PLATINUM", status: "blacklisted" },
              { asset: "BTC", status: "whitelisted" },
              { asset: "IOTA", status: "blacklisted" },
              { asset: "para:DRV", status: "whitelisted" },
            ],
          }),
          { status: 200 },
        );
      }
      const body = JSON.parse(String(init?.body ?? "{}")) as { dex?: string };
      if (body.dex === "xyz") {
        return new Response(
          JSON.stringify({
            universe: [
              { name: "xyz:GOLD" },
              { name: "xyz:EUR" },
              { name: "xyz:PLATINUM" },
              { name: "xyz:WULF" },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          universe: [{ name: "BTC" }, { name: "IOTA" }],
        }),
        { status: 200 },
      );
    }) as typeof fetch;

    const proprCatalog = await scanProprSymbols({
      fetchImpl: mockFetch,
      liveWsMarks: { "xyz:GOLD": 3787.45, BTC: 95000 },
    });

    const providerSyms = proprCatalog.symbols.map((s) => s.providerSymbol);
    expect(providerSyms).toContain("xyz:GOLD");
    expect(providerSyms).toContain("BTC");
    expect(providerSyms).toContain("para:DRV");
    expect(providerSyms).not.toContain("xyz:EUR");
    expect(providerSyms).not.toContain("xyz:PLATINUM");
    expect(providerSyms).not.toContain("xyz:WULF");
    expect(providerSyms).not.toContain("IOTA");
  });

  it("classifies Gate TradFi crypto pairs into crypto (not forex) and formats spot display names continuously", () => {
    const tradfi = parseGateTradFiSymbolsPayload([
      { symbol: "BTCUSD", symbol_desc: "Bitcoin / USD", category_id: 4, price_precision: 2, is_base: true },
      { symbol: "ETHUSD", symbol_desc: "Ethereum / USD", category_id: 4, price_precision: 2, is_base: true },
      { symbol: "EURUSD", symbol_desc: "EUR / USD", category_id: 4, price_precision: 5, is_base: true },
    ]);

    expect(tradfi.find((i) => i.symbol === "BTCUSD")?.assetClass).toBe("crypto");
    expect(tradfi.find((i) => i.symbol === "ETHUSD")?.assetClass).toBe("crypto");
    expect(tradfi.find((i) => i.symbol === "EURUSD")?.assetClass).toBe("forex");

    expect(
      getSourceAssetDisplayName({ symbol: "SOLUSD", providerSymbol: "SOL_USDT", source: "gate" }),
    ).toBe("SOLUSDT");
    expect(
      getSourceAssetDisplayName({ symbol: "HYPEUSD", providerSymbol: "HYPE_USDT", source: "gate" }),
    ).toBe("HYPEUSDT");

    const pickerHtml = renderToString(
      React.createElement(DeskSymbolPickerPanel, {
        symbol: "XAUUSD",
        dataSource: "gate",
        isVi: false,
        symbolsOverride: [
          { symbol: "BTCUSD", providerSymbol: "BTCUSD", label: "Bitcoin / USD", assetClass: "forex", decimals: 2, source: "gate", marketType: "tradfi" },
          { symbol: "SOLUSD", providerSymbol: "SOL_USDT", label: "Solana / USD", assetClass: "crypto", decimals: 2, source: "gate", marketType: "spot" },
          { symbol: "EURUSD", providerSymbol: "EURUSD", label: "EUR / USD", assetClass: "forex", decimals: 5, source: "gate", marketType: "tradfi" },
        ],
        onChoose: () => {},
      }),
    );
    expect(pickerHtml).toContain("SOLUSDT");
    expect(pickerHtml).not.toContain("SOL_USDT");
  });

  it("keeps USDCHF, USDCAD, USDCNH, USDTWD, and USDTRY in Forex (never crypto from USDC/USDT substring)", () => {
    for (const fx of ["USDCHF", "USDCAD", "USDCNH", "USDCNY", "USDTWD", "USDTRY", "USDTHB"]) {
      const cls = classifySymbol(fx);
      expect(cls).toEqual({ assetClass: "forex", isCrypto: false, isTradFi: true });
    }

    const tradfi = parseGateTradFiSymbolsPayload([
      { symbol: "USDCHF", symbol_desc: "USD / CHF", category_id: 4, price_precision: 5, is_base: true },
      { symbol: "USDCAD", symbol_desc: "USD / CAD", category_id: 4, price_precision: 5, is_base: true },
      { symbol: "USDCNH", symbol_desc: "USD / CNH", category_id: 4, price_precision: 5, is_base: true },
      { symbol: "USDTWD", symbol_desc: "USD / TWD", category_id: 4, price_precision: 3, is_base: true },
      { symbol: "USDTRY", symbol_desc: "USD / TRY", category_id: 4, price_precision: 4, is_base: true },
    ]);
    for (const item of tradfi) {
      expect(item.assetClass).toBe("forex");
    }

    const pickerHtml = renderToString(
      React.createElement(DeskSymbolPickerPanel, {
        symbol: "XAUUSD",
        dataSource: "gate",
        isVi: false,
        symbolsOverride: [
          { symbol: "USDCHF", providerSymbol: "USDCHF", label: "USD / CHF", assetClass: "crypto", decimals: 5, source: "gate", marketType: "tradfi" },
          { symbol: "USDCAD", providerSymbol: "USDCAD", label: "USD / CAD", assetClass: "crypto", decimals: 5, source: "gate", marketType: "tradfi" },
          { symbol: "BTCUSD", providerSymbol: "BTCUSD", label: "Bitcoin / USD", assetClass: "crypto", decimals: 2, source: "gate", marketType: "tradfi" },
        ],
        onChoose: () => {},
      }),
    );
    const forexSectionIdx = pickerHtml.indexOf('aria-label="Forex"');
    const cryptoSectionIdx = pickerHtml.indexOf('aria-label="Crypto"');
    expect(forexSectionIdx).toBeGreaterThan(-1);
    expect(cryptoSectionIdx).toBeGreaterThan(-1);
    const usdchfIdx = pickerHtml.indexOf("USDCHF");
    const usdcadIdx = pickerHtml.indexOf("USDCAD");
    expect(usdchfIdx).toBeGreaterThan(forexSectionIdx);
    expect(usdchfIdx).toBeLessThan(cryptoSectionIdx);
    expect(usdcadIdx).toBeGreaterThan(forexSectionIdx);
    expect(usdcadIdx).toBeLessThan(cryptoSectionIdx);
  });

  it("keeps CHCUSD, HSCHKD, SGCSGD in Indices and maps Gate category_id=13 to crypto", () => {
    for (const idxSym of ["CHCUSD", "HSCHKD", "SGCSGD"]) {
      expect(classifySymbol(idxSym)).toEqual({
        assetClass: "index",
        isCrypto: false,
        isTradFi: true,
      });
    }

    const tradfi = parseGateTradFiSymbolsPayload([
      { symbol: "BTCUSD", symbol_desc: "Bitcoin", category_id: 13, price_precision: 2, is_base: true },
      { symbol: "ETHUSD", symbol_desc: "Ethereum", category_id: 13, price_precision: 2, is_base: true },
      { symbol: "CHCUSD", symbol_desc: "China A50", category_id: 3, price_precision: 2, is_base: true },
      { symbol: "HSCHKD", symbol_desc: "China H-Shares", category_id: 3, price_precision: 2, is_base: true },
      { symbol: "SGCSGD", symbol_desc: "STI 30", category_id: 3, price_precision: 2, is_base: true },
      { symbol: "SOLV", symbol_desc: "Solventum Corp", category_id: 2, price_precision: 2, is_base: true },
    ]);

    expect(tradfi.find((i) => i.symbol === "BTCUSD")?.assetClass).toBe("crypto");
    expect(tradfi.find((i) => i.symbol === "ETHUSD")?.assetClass).toBe("crypto");
    expect(tradfi.find((i) => i.symbol === "CHCUSD")?.assetClass).toBe("index");
    expect(tradfi.find((i) => i.symbol === "HSCHKD")?.assetClass).toBe("index");
    expect(tradfi.find((i) => i.symbol === "SGCSGD")?.assetClass).toBe("index");
    expect(tradfi.find((i) => i.symbol === "SOLV")?.assetClass).toBe("equity");

    const pickerHtml = renderToString(
      React.createElement(DeskSymbolPickerPanel, {
        symbol: "XAUUSD",
        dataSource: "gate",
        isVi: false,
        symbolsOverride: [
          { symbol: "CHCUSD", providerSymbol: "CHCUSD", label: "China A50", assetClass: "crypto", decimals: 2, source: "gate", marketType: "tradfi" },
          { symbol: "BTCUSD", providerSymbol: "BTCUSD", label: "Bitcoin", assetClass: "crypto", decimals: 2, source: "gate", marketType: "tradfi" },
        ],
        onChoose: () => {},
      }),
    );
    const indicesIdx = pickerHtml.indexOf('aria-label="Indices"');
    const cryptoIdx = pickerHtml.indexOf('aria-label="Crypto"');
    const chcusdIdx = pickerHtml.indexOf("CHCUSD");
    expect(indicesIdx).toBeGreaterThan(-1);
    expect(cryptoIdx).toBeGreaterThan(indicesIdx);
    expect(chcusdIdx).toBeGreaterThan(indicesIdx);
    expect(chcusdIdx).toBeLessThan(cryptoIdx);
  });
});

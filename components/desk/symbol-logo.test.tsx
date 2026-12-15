import React from "react";
import { describe, expect, it } from "bun:test";
import { renderToString } from "react-dom/server";
import { FOREX_PAIRS } from "@/lib/forex/instruments";
import { SymbolLogo, resolveSymbolLogoSpec } from "@/components/desk/symbol-logo";
import { DeskSymbolPicker, DeskSymbolPickerPanel } from "@/components/desk/desk-symbol-picker";

describe("SymbolLogo", () => {
  const allSymbols = Object.keys(FOREX_PAIRS);

  it("covers every instrument in FOREX_PAIRS with a non-fallback vector spec and zero SVG ID collisions", () => {
    expect(allSymbols.length).toBeGreaterThanOrEqual(30);

    for (const sym of allSymbols) {
      const spec = resolveSymbolLogoSpec(sym);
      expect(spec.kind, `Expected non-fallback logo spec for ${sym}`).not.toBe("fallback");

      const html = renderToString(<SymbolLogo symbol={sym} size="md" />);
      expect(html).toContain(`data-symbol="${sym}"`);
      expect(html).toContain("<svg");
      expect(html).not.toContain("<clipPath");
      expect(html).not.toContain(" id=");
    }
  });

  it("renders a clean monogram fallback for unknown symbols and supports all sizes", () => {
    const fallbackSpec = resolveSymbolLogoSpec("XYZ999");
    expect(fallbackSpec).toEqual({ kind: "fallback", monogram: "XYZ" });

    const fallbackHtml = renderToString(<SymbolLogo symbol="XYZ999" size="md" />);
    expect(fallbackHtml).toContain("XYZ");

    for (const size of ["xs", "sm", "md", "lg"] as const) {
      const html = renderToString(<SymbolLogo symbol="XAUUSD" size={size} ringClassName="ring-card" />);
      expect(html).toContain('data-slot="symbol-logo"');
      expect(html).toContain("<svg");
    }
  });

  it("covers metals, commodities, indices, equities, and top crypto with bespoke non-fallback SVG specs", () => {
    const expandedSymbols = [
      "XPTUSD",
      "XPDUSD",
      "XCU",
      "XAL",
      "NG",
      "WHEAT",
      "KR200",
      "HK50",
      "VIX",
      "NVDA",
      "TSLA",
      "AAPL",
      "MSFT",
      "META",
      "GOOGL",
      "HYPEUSD",
      "XRPUSD",
      "DOGEUSD",
      "BNBUSD",
      "SUIUSD",
      "ADAUSD",
      "AVAXUSD",
      "LINKUSD",
      "xyz:GOLD",
      "xyz:COPPER",
    ];
    for (const sym of expandedSymbols) {
      const spec = resolveSymbolLogoSpec(sym);
      expect(spec.kind, `Expected curated logo spec for ${sym}`).not.toBe("fallback");
      const html = renderToString(<SymbolLogo symbol={sym} size="md" />);
      expect(html).toContain("<svg");
      expect(html).not.toContain("<clipPath");
      expect(html).not.toContain(" id=");
    }
  });
});

describe("DeskSymbolPickerPanel & redesigned DeskSymbolPicker", () => {
  it("renders spotlight search, category tabs, single-column list with pair logos, initial active highlight, and no footer bar", () => {
    const html = renderToString(
      <DeskSymbolPickerPanel
        symbol="EURUSD"
        isVi={false}
        onChoose={() => {}}
      />,
    );

    expect(html).toContain("Search symbol (XAUUSD, EURUSD, BTC...)");
    expect(html).toContain("All");
    expect(html).toContain("Metals");
    expect(html).toContain("Forex");
    expect(html).toContain("Indices");
    expect(html).toContain("Commodities");
    expect(html).toContain("Crypto");
    expect(html).toContain('role="listbox"');
    expect(html).toContain('role="option"');
    expect(html).not.toContain("grid-cols-2");
    expect(html).toContain('data-highlighted="true"');
    expect(html).toContain('data-slot="symbol-logo"');
    expect(html).toContain("XAUUSD");
    expect(html).toContain("NAS100");
    // Footer bar removed
    expect(html).not.toContain("Command Palette");
    expect(html).not.toContain("⌘K");
    expect(html).not.toContain("Navigate");
  });

  it("renders SymbolLogo inside DeskSymbolPicker trigger", () => {
    const terminalHtml = renderToString(
      <DeskSymbolPicker
        symbol="XAUUSD"
        isVi={false}
        livePrice={2654.35}
        decimals={2}
        onSelect={() => {}}
      />,
    );
    expect(terminalHtml).toContain('data-slot="symbol-logo"');
    expect(terminalHtml).toContain('data-symbol="XAUUSD"');
  });
});

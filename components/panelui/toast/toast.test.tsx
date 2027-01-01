import React from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "bun:test";
import { renderToString } from "react-dom/server";
import { Toast } from "./index";
import {
  buildTradeToastSpec,
  resolveTradeToastAccent,
  resolveTradeToastMotion,
  TradeToastDescription,
  TradeToastGlyph,
  TradeToastHeader,
} from "@/components/mt5/trading-sound-monitor";
import type { Mt5TradeEvent } from "@/lib/mt5/trade-events";

function makeEvent(overrides: Partial<Mt5TradeEvent>): Mt5TradeEvent {
  return {
    seq: 1,
    kind: "order_open",
    ticket: 1001,
    symbol: "XAUUSD",
    direction: "BUY",
    volume: 5,
    price: 3517.9,
    venue: "demo",
    orderType: "market",
    orderStatus: "filled",
    timestamp: 1_700_000_000_000,
    ...overrides,
  };
}

describe("Toast machined ticket & system variants", () => {
  it("avoids left colored accent stripes while keeping geometric glyphs, ticket layout, flush timer, and top offset", () => {
    const src = readFileSync(join(process.cwd(), "components/panelui/toast/index.tsx"), "utf8");
    expect(src).not.toContain('data-slot="toast-accent-bar"');
    expect(src).not.toContain('data-slot="toast-rail"');
    expect(src).toContain("data-ending-style:z-[calc(110-var(--toast-index))]");
    expect(src).toContain("data-ending-style:pointer-events-none");
    expect(src).toContain("data-ending-style:not-data-swipe-direction:[transition-delay:0s,0s]");
    expect(src).toContain("group-data-ending-style/toast:[animation-play-state:paused]");
    expect(src).toContain("not-group-data-expanded/toast:group-data-behind/toast:opacity-0");
    expect(src).toContain("animationPlayState: leaving ? 'paused' : undefined");
    expect(src).toContain('data-layout={layout}');
    expect(src).toContain("data-[layout=ticket]:");
    expect(src).toContain("inset-x-0 bottom-0 h-[2px]");
    expect(src).toContain("panelui-toast-sweep");
    expect(src).toContain("[overflow-wrap:anywhere]");
    expect(src).toContain("var(--toast-top-offset");
    expect(src).toContain("inlineAction = hasAction && !hasDescription");
    for (const type of ["default", "success", "info", "warning", "destructive", "loading"]) {
      expect(src).toContain(`${type}:`);
    }
    // Replaced legacy 2x2 Bayer grid app-icon
    expect(src).not.toContain("BAYER_2");
  });

  it("uses one unified edge entry and exit animation across open and close trade toasts", () => {
    const css = readFileSync(join(process.cwd(), "src/globals.css"), "utf8");
    expect(css).toContain("@keyframes charterm-toast-exit-edge");
    expect(css).not.toContain("@keyframes charterm-toast-exit-profit");
    expect(css).not.toContain("@keyframes charterm-toast-exit-loss");
    expect(css).not.toContain("@keyframes charterm-toast-exit-cancel");
    expect(css).not.toContain("@keyframes charterm-toast-content-profit");
    expect(css).not.toContain("@keyframes charterm-toast-content-loss");
    expect(css).not.toContain('[data-toast-motion="close-profit"]');
    expect(css).not.toContain('[data-toast-motion="close-loss"]');
    expect(css).not.toContain('[data-toast-motion="close-cancel"]');
  });

  it("wires CommandBar top offset in both root and desk toast providers", () => {
    const rootSrc = readFileSync(join(process.cwd(), "src/routes/__root.tsx"), "utf8");
    const deskSrc = readFileSync(join(process.cwd(), "components/layout/desk-providers.tsx"), "utf8");
    expect(rootSrc).toContain("topOffsetClassName");
    expect(deskSrc).toContain("topOffsetClassName");
    const ssrHtml = renderToString(
      <Toast.Provider inline position="top-right" effect="timer" timeout={4500} />,
    );
    expect(ssrHtml).toContain('data-slot="toast-viewport"');
    expect(ssrHtml).toContain('data-inline=""');
  });

  it("maps every trade execution variant to the right accent, motion, glyph, and 2-tier layout", () => {
    const buyEvt = makeEvent({});
    const buySpec = buildTradeToastSpec(buyEvt, false);
    expect(resolveTradeToastAccent(buyEvt, buySpec)).toBe("var(--bull)");
    expect(resolveTradeToastMotion(buyEvt, buySpec)).toBe("open-long");
    const buyHtml = renderToString(
      <div>
        <TradeToastGlyph event={buyEvt} spec={buySpec} />
        <TradeToastHeader spec={buySpec} />
        <TradeToastDescription spec={buySpec} />
      </div>,
    );
    expect(buyHtml).toContain("XAUUSD");
    expect(buyHtml).toContain("BUY");
    expect(buyHtml).toContain("MARKET");
    expect(buyHtml).toContain("3,517.90");
    expect(buyHtml).toContain("5.00");
    expect(buyHtml).toContain("DEMO");

    const sellEvt = makeEvent({ direction: "SELL" });
    const sellSpec = buildTradeToastSpec(sellEvt, false);
    expect(resolveTradeToastAccent(sellEvt, sellSpec)).toBe("var(--bear)");
    expect(resolveTradeToastMotion(sellEvt, sellSpec)).toBe("open-short");

    const pendingEvt = makeEvent({ orderStatus: "open", orderType: "limit" });
    const pendingSpec = buildTradeToastSpec(pendingEvt, false);
    expect(pendingSpec.type).toBe("default");
    expect(resolveTradeToastAccent(pendingEvt, pendingSpec)).toBe("var(--warning)");
    expect(resolveTradeToastMotion(pendingEvt, pendingSpec)).toBe("pending");

    const cancelEvt = makeEvent({ orderStatus: "cancelled", orderType: "limit" });
    const cancelSpec = buildTradeToastSpec(cancelEvt, false);
    expect(cancelSpec.type).toBe("default");
    expect(resolveTradeToastAccent(cancelEvt, cancelSpec)).toBe("var(--muted-foreground)");
    const cancelHeader = renderToString(<TradeToastHeader spec={cancelSpec} />);
    expect(cancelHeader).toContain("bg-muted/80 text-muted-foreground");

    const partialWin = buildTradeToastSpec(makeEvent({ kind: "partial_close", profit: 42 }), false);
    const partialLoss = buildTradeToastSpec(makeEvent({ kind: "partial_close", profit: -18 }), false);
    const partialBe = buildTradeToastSpec(makeEvent({ kind: "partial_close", profit: 0 }), false);
    expect(partialWin.type).toBe("success");
    expect(partialLoss.type).toBe("destructive");
    expect(partialBe.type).toBe("default");

    const modEvt = makeEvent({ kind: "sl_tp_modify", sl: 3490, tp: 3560 });
    const modSpec = buildTradeToastSpec(modEvt, false);
    expect(modSpec.type).toBe("info");
    expect(resolveTradeToastAccent(modEvt, modSpec)).toBe("var(--info)");

    const tpEvt = makeEvent({ kind: "tp_hit", profit: 245.5 });
    const tpSpec = buildTradeToastSpec(tpEvt, false);
    expect(tpSpec.type).toBe("success");
    expect(resolveTradeToastAccent(tpEvt, tpSpec)).toBe("var(--bull)");

    const slEvt = makeEvent({ kind: "sl_hit", profit: -120.25 });
    const slSpec = buildTradeToastSpec(slEvt, false);
    expect(slSpec.type).toBe("destructive");
    expect(resolveTradeToastAccent(slEvt, slSpec)).toBe("var(--bear)");

    const beEvt = makeEvent({ kind: "manual_close_be", profit: -0.001 });
    const beSpec = buildTradeToastSpec(beEvt, false);
    expect(beSpec.type).toBe("default");
    expect(beSpec.profitText).toBe("$0.00");
    expect(resolveTradeToastAccent(beEvt, beSpec)).toBe("var(--muted-foreground)");
  });

  it("handles missing volume/price cleanly without orphan punctuation", () => {
    const emptyEvt = makeEvent({
      kind: "manual_close_be",
      volume: 0,
      volumeLabel: "0 lot",
      price: 0,
      profit: undefined,
    });
    const emptySpec = buildTradeToastSpec(emptyEvt, false);
    expect(emptySpec.sizeText).toBe("");
    expect(emptySpec.priceValueText).toBeNull();
    const html = renderToString(
      <div>
        <TradeToastHeader spec={emptySpec} />
        <TradeToastDescription spec={emptySpec} />
      </div>,
    );
    expect(html).not.toContain("0 lot");
    expect(html).not.toContain("Exit");
    expect(html).not.toContain("@");
  });
});

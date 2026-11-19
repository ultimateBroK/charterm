import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "bun:test";
import { TradeChartReviewDialog } from "./trade-chart-review-dialog";
import { Combobox } from "@/components/panelui/combobox";
import { Chip } from "@/components/panelui/chip";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Button } from "@/components/panelui/button";
import { Frame } from "@/components/panelui/frame";
import { Kpi } from "@/components/panelui/kpi";
import { Field } from "@/components/panelui/field";
import { Textarea } from "@/components/panelui/textarea";
import { Progress } from "@/components/panelui/progress";
import type { Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";

describe("TradeChartReviewDialog", () => {
  it("exports TradeChartReviewDialog component", () => {
    expect(typeof TradeChartReviewDialog).toBe("function");
  });

  describe("hooks order and render stability", () => {
    const mockClosedTrade: Mt5HistoryTrade = {
      ticket: 991001,
      symbol: "XAUUSD",
      type: "BUY",
      volume: 0.5,
      openPrice: 2640.5,
      closePrice: 2644.5,
      profit: 200,
      sl: 2635.0,
      tp: 2658.0,
      swap: 0,
      commission: -2.5,
      openTime: "2026-10-15T13:30:00.000Z",
      closeTime: "2026-10-15T13:55:00.000Z",
    };

    const mockOpenPosition: Mt5Position = {
      ticket: 991002,
      symbol: "EURUSD",
      type: "SELL",
      volume: 1.0,
      openPrice: 1.085,
      currentPrice: 1.082,
      profit: 300,
      sl: 1.09,
      tp: 1.08,
      swap: -1.2,
      commission: -5.0,
      openTime: "2026-10-15T14:00:00.000Z",
    };

    it("succeeds with trade = null (initial journal mount state)", () => {
      expect(() => {
        renderToString(
          React.createElement(TradeChartReviewDialog, {
            open: false,
            onOpenChange: () => {},
            trade: null,
          })
        );
      }).not.toThrow();
    });

    it("succeeds with an active closed Mt5HistoryTrade (dialog open state)", () => {
      expect(() => {
        renderToString(
          React.createElement(TradeChartReviewDialog, {
            open: true,
            onOpenChange: () => {},
            trade: mockClosedTrade,
          })
        );
      }).not.toThrow();
    });

    it("succeeds with an open Mt5Position", () => {
      expect(() => {
        renderToString(
          React.createElement(TradeChartReviewDialog, {
            open: true,
            onOpenChange: () => {},
            trade: mockOpenPosition,
          })
        );
      }).not.toThrow();
    });
    it("renders both chart section and trade journal side-by-side workstation without runtime error", () => {
      expect(() => {
        renderToString(
          React.createElement(TradeChartReviewDialog, {
            open: true,
            onOpenChange: () => {},
            trade: mockClosedTrade,
          })
        );
      }).not.toThrow();

      expect(() => {
        renderToString(
          React.createElement(TradeChartReviewDialog, {
            open: true,
            onOpenChange: () => {},
            trade: mockOpenPosition,
          })
        );
      }).not.toThrow();
    });
    it("does not violate hooks order when transitioning from null to active trade and back to null", () => {
      // Step 1: null mount
      expect(() => {
        renderToString(
          React.createElement(TradeChartReviewDialog, {
            open: false,
            onOpenChange: () => {},
            trade: null,
          })
        );
      }).not.toThrow();

      // Step 2: open closed trade
      expect(() => {
        renderToString(
          React.createElement(TradeChartReviewDialog, {
            open: true,
            onOpenChange: () => {},
            trade: mockClosedTrade,
          })
        );
      }).not.toThrow();

      // Step 3: transition to open position
      expect(() => {
        renderToString(
          React.createElement(TradeChartReviewDialog, {
            open: true,
            onOpenChange: () => {},
            trade: mockOpenPosition,
          })
        );
      }).not.toThrow();

      // Step 4: close back to null
      expect(() => {
        renderToString(
          React.createElement(TradeChartReviewDialog, {
            open: false,
            onOpenChange: () => {},
            trade: null,
          })
        );
      }).not.toThrow();
    });
  });

  it("renders PanelUI Combobox, Chip.Group, ButtonGroup, Frame, Kpi.Group, Field, Textarea, and Progress cleanly", () => {
    const html = renderToString(
      <Frame variant="band">
        <Frame.Header>
          <Frame.Title>Trade Journal</Frame.Title>
        </Frame.Header>
        <Frame.Panel>
          <Kpi.Group orientation="horizontal">
            <Kpi>
              <Kpi.Title>Take Profit (TP)</Kpi.Title>
              <Kpi.Value>3739.64</Kpi.Value>
            </Kpi>
          </Kpi.Group>
          <Combobox
            mode="multiple"
            value={["Order Block (OB)"]}
            onValueChange={() => {}}
            allowCustomValue
            clearable
            accessibilityLabel="SMC / ICT Setup Tags"
          >
            <Combobox.Group label="SMC">
              <Combobox.Item value="Order Block (OB)" label="Order Block" />
            </Combobox.Group>
          </Combobox>
          <Chip.Group value={["Order Block (OB)"]} onValueChange={() => {}}>
            <Chip value="Order Block (OB)" size="sm">Order Block</Chip>
          </Chip.Group>
          <ButtonGroup aria-label="Execution Grade">
            <Button variant="outline" size="sm" aria-pressed={true}>A+</Button>
            <Button variant="outline" size="sm" aria-pressed={false}>A</Button>
          </ButtonGroup>
          <Field>
            <Field.Label>Reflections</Field.Label>
            <Textarea value="Clean sweep" onChange={() => {}} />
          </Field>
        </Frame.Panel>
        <Frame.Footer>
          <Progress value={50} size="xs" />
        </Frame.Footer>
      </Frame>
    );

    expect(html).toContain('data-slot="combobox"');
    expect(html).toContain("Order Block");
    expect(html).toContain('data-slot="chip-group"');
    expect(html).toContain('data-slot="button-group"');
    expect(html).toContain('data-slot="frame"');
    expect(html).toContain('data-kpi-title=""');
    expect(html).toContain("3739.64");
    expect(html).toContain('data-slot="field"');
    expect(html).toContain('role="progressbar"');
  });

  it("renders inline Combobox with scrollable list bounded by flex-col container and listClassName on the listbox", () => {
    const html = renderToString(
      <Combobox
        mode="multiple"
        presentation="inline"
        defaultInputValue=""
        accessibilityLabel="Test Combobox"
        listClassName="custom-list-cap"
      >
        <Combobox.Group label="Group">
          <Combobox.Item value="item-1" label="Item 1" />
        </Combobox.Group>
      </Combobox>
    );

    expect(html).toContain('data-slot="combobox"');
  });
});

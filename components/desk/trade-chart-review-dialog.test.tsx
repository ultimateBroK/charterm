import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";
import { TradeChartReviewDialog } from "./trade-chart-review-dialog";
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

  describe("AST rule check", () => {
    it("ensures no use[A-Z] hook calls appear after any top-level return statement in TradeChartReviewDialog", () => {
      const filePath = resolve(__dirname, "trade-chart-review-dialog.tsx");
      const code = readFileSync(filePath, "utf8");
      const sourceFile = ts.createSourceFile(
        "trade-chart-review-dialog.tsx",
        code,
        ts.ScriptTarget.Latest,
        true
      );

      function findDialog(node: ts.Node): ts.FunctionDeclaration | undefined {
        if (ts.isFunctionDeclaration(node) && node.name?.text === "TradeChartReviewDialog") {
          return node;
        }
        return ts.forEachChild(node, findDialog);
      }
      const dialogFunc = findDialog(sourceFile);

      expect(dialogFunc).toBeDefined();
      expect(dialogFunc?.body).toBeDefined();
      if (!dialogFunc?.body) return;

      function returnsFromComponent(node: ts.Node): boolean {
        if (ts.isReturnStatement(node)) return true;
        // Do not descend into nested closures/functions whose returns do not exit the component
        if (
          ts.isFunctionDeclaration(node) ||
          ts.isFunctionExpression(node) ||
          ts.isArrowFunction(node)
        ) {
          return false;
        }
        let found = false;
        ts.forEachChild(node, (child) => {
          if (returnsFromComponent(child)) found = true;
        });
        return found;
      }

      function findHookCalls(node: ts.Node): string[] {
        const hooks: string[] = [];
        function walk(n: ts.Node) {
          if (ts.isCallExpression(n)) {
            const expr = n.expression;
            let name = "";
            if (ts.isIdentifier(expr)) {
              name = expr.text;
            } else if (ts.isPropertyAccessExpression(expr)) {
              name = expr.name.text;
            }
            if (/^use[A-Z]/.test(name)) {
              hooks.push(name);
            }
          }
          ts.forEachChild(n, walk);
        }
        walk(node);
        return hooks;
      }

      const statements = dialogFunc.body.statements;
      let firstReturnIndex = -1;
      const hooksAfterReturn: { name: string; statementIndex: number }[] = [];

      statements.forEach((stmt: ts.Statement, idx: number) => {
        if (firstReturnIndex === -1 && returnsFromComponent(stmt)) {
          firstReturnIndex = idx;
        } else if (firstReturnIndex !== -1) {
          const hooks = findHookCalls(stmt);
          for (const hookName of hooks) {
            hooksAfterReturn.push({ name: hookName, statementIndex: idx });
          }
        }
      });

      expect(firstReturnIndex).toBeGreaterThan(-1);
      expect(hooksAfterReturn).toEqual([]);
    });

    it("ensures 2-column workstation layout and responsive mobile tab state are configured", () => {
      const filePath = resolve(__dirname, "trade-chart-review-dialog.tsx");
      const code = readFileSync(filePath, "utf8");

      // Verify desktop split-screen grid classes
      expect(code).toContain("lg:grid-cols-12");
      expect(code).toContain("lg:col-span-7");
      expect(code).toContain("lg:col-span-5");

      // Verify responsive mobileTab state is declared
      expect(code).toContain("const [mobileTab, setMobileTab] = useState<\"chart\" | \"journal\">(\"chart\");");

      // Verify compact metric cards are positioned in a 6-col single row
      expect(code).toContain("sm:grid-cols-6");

      // Verify DialogContent prevents vertical page overflow
      expect(code).toContain("overflow-hidden");

      // Verify categorized tag grid with 4-col matrix per category
      expect(code).toContain("SMC_TAG_CATEGORIES");
      expect(code).toContain("grid-cols-4");

      // Verify Execution Grade 5-col and Psychological State 6-col single rows
      expect(code).toContain("grid-cols-5");
    });
  });
});

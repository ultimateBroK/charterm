import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { MarkdownEmbeddedBlock } from "./markdown-embedded-block";
import {
  escapeCurrencyDollars,
  extractAlert,
  ALERT_CONFIG,
  SmartBlockquote,
  defaultComponents,
  type AlertType,
} from "./markdown-text";

describe("markdown-text: escapeCurrencyDollars", () => {
  it("escapes isolated currency dollar amounts typical in Forex and Gold trading", () => {
    const input = "Gold price dropped from $2650.50 to $2642.00, profit is $125.75";
    const result = escapeCurrencyDollars(input);
    assert.ok(result.includes(String.raw`\$2650.50`));
    assert.ok(result.includes(String.raw`\$2642.00`));
    assert.ok(result.includes(String.raw`\$125.75`));
  });

  it("handles multiple currency values with various numeric formats", () => {
    const input = "EURUSD pip value is $10.00 while balance is $100000";
    const result = escapeCurrencyDollars(input);
    assert.ok(result.includes(String.raw`\$10.00`));
    assert.ok(result.includes(String.raw`\$100000`));
  });
});

describe("markdown-text: extractAlert & ALERT_CONFIG", () => {
  it("has configuration for all 5 GitHub alert types", () => {
    const types: AlertType[] = ["note", "tip", "important", "warning", "caution"];
    for (const t of types) {
      assert.ok(ALERT_CONFIG[t], `Missing config for ${t}`);
      assert.ok(ALERT_CONFIG[t].title);
      assert.ok(ALERT_CONFIG[t].icon);
      assert.ok(ALERT_CONFIG[t].borderCls);
      assert.ok(ALERT_CONFIG[t].bgCls);
    }
  });

  it("extracts [!NOTE] alert and cleans the remaining text", () => {
    const mockP = React.createElement("p", {}, "[!NOTE] Đây là ghi chú quan trọng");
    const { type, content } = extractAlert(mockP);
    assert.equal(type, "note");
    assert.ok(Array.isArray(content));
    const firstP = content[0] as React.ReactElement<{ children: string[] | string }>;
    const text = Array.isArray(firstP.props.children)
      ? firstP.props.children[0]
      : firstP.props.children;
    assert.equal(text, "Đây là ghi chú quan trọng");
  });

  it("extracts [!WARNING] case-insensitively", () => {
    const mockP = React.createElement("p", {}, "[!warning] Cảnh báo rủi ro biến động giá");
    const { type, content } = extractAlert(mockP);
    assert.equal(type, "warning");
    assert.ok(Array.isArray(content));
  });

  it("extracts [!TIP], [!IMPORTANT], and [!CAUTION]", () => {
    for (const tag of ["TIP", "IMPORTANT", "CAUTION"] as const) {
      const mockP = React.createElement("p", {}, `[!${tag}] Nội dung mẫu`);
      const { type } = extractAlert(mockP);
      assert.equal(type, tag.toLowerCase());
    }
  });

  it("returns null type for regular quotes without alert tag", () => {
    const mockP = React.createElement("p", {}, "Đây là một câu trích dẫn thông thường.");
    const { type, content } = extractAlert(mockP);
    assert.equal(type, null);
    assert.equal(content, mockP);
  });
});

describe("markdown-text: defaultComponents styling & attributes", () => {
  it("renders h3 without flex or inline gap breaks", () => {
    const H3 = defaultComponents.h3 as React.FC<{ className?: string; children?: React.ReactNode }>;
    assert.ok(H3, "h3 component should exist");
    const element = H3({ children: "Phân Tích Cấu Trúc H4" }) as React.ReactElement<{ className: string }>;
    assert.ok(element.props.className.includes("aui-md-h3"));
    assert.ok(element.props.className.includes("text-base font-semibold"));
    // Ensure flex and gap-1.5 are completely removed
    assert.ok(!element.props.className.includes("flex items-center gap-1.5"));
  });

  it("sizes h1 by the chat pane width and keeps its divider", () => {
    const H1 = defaultComponents.h1 as React.FC<{ className?: string; children?: React.ReactNode }>;
    const element = H1({ children: "Chiến Lược Giao Dịch" }) as React.ReactElement<{ className: string }>;
    assert.ok(element.props.className.includes("aui-md-h1"));
    assert.ok(element.props.className.includes("text-xl @[560px]/chat:text-2xl font-semibold"));
    assert.ok(element.props.className.includes("border-b"));
  });

  it("handles table th alignment props correctly", () => {
    const Th = defaultComponents.th as React.FC<{ align?: string; children?: React.ReactNode }>;
    
    const centerEl = Th({ align: "center", children: "R:R" }) as React.ReactElement<{ className: string }>;
    assert.ok(centerEl.props.className.includes("text-center"));

    const rightEl = Th({ align: "right", children: "Pips" }) as React.ReactElement<{ className: string }>;
    assert.ok(rightEl.props.className.includes("text-right"));

    const leftEl = Th({ align: "left", children: "Cặp Tiền" }) as React.ReactElement<{ className: string }>;
    assert.ok(leftEl.props.className.includes("text-left"));

    const defaultEl = Th({ children: "Cặp Tiền" }) as React.ReactElement<{ className: string }>;
    assert.ok(defaultEl.props.className.includes("text-start"));
  });

  it("handles table td alignment and eliminates last:border-b-0", () => {
    const Td = defaultComponents.td as React.FC<{ align?: string; children?: React.ReactNode }>;

    const centerEl = Td({ align: "center", children: "3.2:1" }) as React.ReactElement<{ className: string }>;
    assert.ok(centerEl.props.className.includes("text-center"));
    // Verify last:border-b-0 is not present
    assert.ok(!centerEl.props.className.includes("last:border-b-0"));

    const rightEl = Td({ align: "right", children: "+45.2" }) as React.ReactElement<{ className: string }>;
    assert.ok(rightEl.props.className.includes("text-right"));
    assert.ok(!rightEl.props.className.includes("last:border-b-0"));
  });

  it("adds target='_blank' and rel='noopener noreferrer' to external links only", () => {
    const A = defaultComponents.a as React.FC<{ href?: string; children?: React.ReactNode }>;

    const external = A({ href: "https://forexfactory.com", children: "ForexFactory" }) as React.ReactElement<{
      href: string;
      target?: string;
      rel?: string;
    }>;
    assert.equal(external.props.target, "_blank");
    assert.equal(external.props.rel, "noopener noreferrer");

    const internal = A({ href: "/portfolio", children: "Portfolio" }) as React.ReactElement<{
      href: string;
      target?: string;
      rel?: string;
    }>;
    assert.equal(internal.props.target, undefined);
    assert.equal(internal.props.rel, undefined);

    const hashLink = A({ href: "#section-entry", children: "Entry" }) as React.ReactElement<{
      href: string;
      target?: string;
      rel?: string;
    }>;
    assert.equal(hashLink.props.target, undefined);
    assert.equal(hashLink.props.rel, undefined);
  });

  it("styles GFM checkbox inputs with cursor and disabled state", () => {
    const Input = defaultComponents.input as React.FC<{ type?: string; checked?: boolean }>;
    assert.ok(Input, "input component should exist");

    const checkbox = Input({ type: "checkbox", checked: true }) as React.ReactElement<{
      type: string;
      disabled?: boolean;
      className: string;
    }>;
    assert.equal(checkbox.props.type, "checkbox");
    assert.equal(checkbox.props.disabled, true);
    assert.ok(checkbox.props.className.includes("accent-primary"));
    assert.ok(checkbox.props.className.includes("size-3.5"));

    const textInput = Input({ type: "text" }) as React.ReactElement<{ type: string }>;
    assert.equal(textInput.props.type, "text");
  });

  it("styles pre blocks with rounded corners and mono font", () => {
    const Pre = defaultComponents.pre as React.FC<{ children?: React.ReactNode }>;
    const element = Pre({ children: "const x = 1;" }) as React.ReactElement<{ className: string }>;
    assert.ok(element.props.className.includes("aui-md-pre"));
    assert.ok(element.props.className.includes("rounded-xl"));
    assert.ok(element.props.className.includes("font-mono"));
    assert.ok(!element.props.className.includes("rounded-t-none"));
  });

  it("renders SmartBlockquote alerts and quotes with flat hairline styling and readable body ink", () => {
    const alertHtml = renderToString(
      React.createElement(
        SmartBlockquote,
        {},
        React.createElement("p", {}, "[!WARNING] Rủi ro thanh khoản phiên Á."),
      ),
    );
    assert.ok(alertHtml.includes("aui-md-alert"));
    assert.ok(alertHtml.includes("border-warn/25"));
    assert.ok(!alertHtml.includes("border-s-2"));
    assert.ok(alertHtml.includes("text-[var(--md-ink,var(--foreground))]"));
    assert.ok(alertHtml.includes("Rủi ro thanh khoản phiên Á."));

    const quoteHtml = renderToString(
      React.createElement(
        SmartBlockquote,
        {},
        React.createElement("p", {}, "Kỷ luật vị thế quyết định đường cong vốn."),
      ),
    );
    assert.ok(quoteHtml.includes("aui-md-blockquote"));
    assert.ok(quoteHtml.includes("border-border-subtle"));
    assert.ok(!quoteHtml.includes("border-s-2"));
    assert.ok(quoteHtml.includes("Kỷ luật vị thế quyết định đường cong vốn."));
  });
});

describe("markdown-embedded-block: Streamdown consolidation", () => {
  it("renders GFM tables and inline formatting synchronously via Streamdown static mode", () => {
    const sample = [
      "### Kế hoạch lệnh",
      "",
      "| Cặp | R:R | Mục tiêu |",
      "| --- | :---: | ---: |",
      "| **XAUUSD** | 3.2:1 | $2685.50 |",
    ].join("\n");

    const html = renderToString(
      React.createElement(MarkdownEmbeddedBlock, {
        code: sample,
        components: defaultComponents,
      }),
    );

    assert.ok(html.includes("aui-md-embedded-block"));
    assert.ok(html.includes("Kế hoạch lệnh"));
    assert.ok(html.includes("<table"));
    assert.ok(html.includes("XAUUSD"));
    assert.ok(html.includes("3.2:1"));
  });

  it("drops react-markdown, remark-gfm, and rehype-raw from package.json", () => {
    const pkg = JSON.parse(
      readFileSync(resolve(process.cwd(), "package.json"), "utf8"),
    ) as { dependencies?: Record<string, string> };
    assert.equal(pkg.dependencies?.["react-markdown"], undefined);
    assert.equal(pkg.dependencies?.["remark-gfm"], undefined);
    assert.equal(pkg.dependencies?.["rehype-raw"], undefined);
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { AnalysisWidgetsEnabled } from "./analysis-widget";
import { MarkdownEmbeddedBlock } from "./markdown-embedded-block";
import { defaultComponents } from "./markdown-text";

function render(code: string, enabled = true) {
  return renderToStaticMarkup(
    <AnalysisWidgetsEnabled.Provider value={enabled}>
      <MarkdownEmbeddedBlock code={code} components={defaultComponents} />
    </AnalysisWidgetsEnabled.Provider>,
  );
}

const plan = [
  "| Kèo | Entry → SL | Take Profit (R:R) | Lot (1% Risk) | Hủy Kèo |",
  "|---|---|---|---|---|",
  "| 🔴 **SELL** | 23.00 → 24.00 | 21.00 · 20.00 | 0.02 | M15 > 24 |",
  "| 🟢 **BUY** | 21.00 → 20.00 | 23.00 · 24.00 | 0.02 | M15 < 20 |",
  "| ⚪ **WAIT** | Biên 21–23 | — | Đứng ngoài | Thiếu M5 xác nhận |",
].join("\n");

describe("analysis widgets in completed chat answers", () => {
  it("preserves levels, precision, risk header and the wait condition", () => {
    const html = render(plan);
    assert.match(html, /data-kind="plan"/);
    for (const value of ["23.00 → 24.00", "21.00 · 20.00", "Lot (1% Risk)", "M15 &lt; 20", "Biên 21–23", "Thiếu M5 xác nhận"]) {
      assert.ok(html.includes(value), value);
    }
  });

  it("keeps unavailable frames explicit and does not infer a direction", () => {
    const html = render("| Khung | Xu hướng | S / R Chính | Tín Hiệu PA |\n|---|---|---|---|\n| H4 | ↘ | 20 / 24 | Giảm |\n| M5 | — | Chưa lấy dữ liệu | Chưa có xác nhận |");
    assert.match(html, /data-kind="frames"/);
    assert.match(html, /Chưa lấy dữ liệu/);
    assert.match(html, /Chưa có xác nhận/);
    assert.doesNotMatch(html, /text-bull/);
  });

  it("keeps ordinary, partial, ambiguous or rich tables in Markdown", () => {
    for (const md of [
      plan.split("\n").slice(0, -1).join("\n"),
      plan.replace("SELL", "BUY"),
      plan.replace("Hủy Kèo", "Notes"),
      plan.replace("Đứng ngoài", "[Source](https://example.com)"),
      plan.replace("M15 > 24", ""),
    ]) {
      const html = render(md);
      assert.match(html, /<table/);
      assert.doesNotMatch(html, /data-slot="analysis-widget"/);
    }
    assert.match(render(plan, false), /<table/);
  });
});

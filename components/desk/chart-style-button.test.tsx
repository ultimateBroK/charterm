import { describe, expect, it } from "bun:test";
import { renderToString } from "react-dom/server";
import { I18nProvider } from "@/lib/i18n";
import { SERIES_STYLES } from "@auroragl/core";
import { ChartStyleButton, renderSeriesStyleIcon } from "./chart-style-button";

describe("ChartStyleButton & Series Style Icons", () => {
  it("renders SSR icons for all 13 chart series styles", () => {
    for (const item of SERIES_STYLES) {
      const html = renderToString(<>{renderSeriesStyleIcon(item.id)}</>);
      expect(html).toContain("<svg");
    }
  });

  it("renders toolbar and menu triggers cleanly in VI and EN", () => {
    const viHtml = renderToString(
      <I18nProvider locale="vi">
        <ChartStyleButton
          seriesStyle="hollow_candles"
          onSeriesStyleChange={() => {}}
        />
      </I18nProvider>,
    );
    expect(viHtml).toContain("chart-style-trigger");

    const enMenuHtml = renderToString(
      <I18nProvider locale="en">
        <ChartStyleButton
          seriesStyle="heikin_ashi"
          onSeriesStyleChange={() => {}}
          placement="menu"
        />
      </I18nProvider>,
    );
    expect(enMenuHtml).toContain("Heikin Ashi");
  });
});

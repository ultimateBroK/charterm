import { describe, expect, it } from "bun:test";
import { renderToString } from "react-dom/server";
import { createMemoryStorageAdapter, getAuroraTheme } from "@auroragl/core";
import { AuroraChart } from "@auroragl/react";
import { createSmcLayerPlugin } from "@auroragl/smc";
import { AuroraToolbar } from "@auroragl/ui";

describe("Standalone @auroragl/react + @auroragl/ui + @auroragl/smc integration", () => {
  it("renders <AuroraChart /> with <AuroraToolbar /> and SMC plugin in SSR with zero host dependencies", () => {
    const html = renderToString(
      <AuroraChart
        candles={[
          { time: 1_700_000_000, open: 100, high: 105, low: 98, close: 104 },
          { time: 1_700_003_600, open: 104, high: 108, low: 102, close: 107 },
        ]}
        theme={getAuroraTheme(true)}
        storage={createMemoryStorageAdapter()}
        layers={[createSmcLayerPlugin()]}
        drawingToolbarOpen={true}
        renderToolbar={(slotProps) => <AuroraToolbar {...slotProps} />}
      />,
    );

    expect(html).toContain('data-aurora-theme="dark"');
    expect(html).toContain('data-slot="aurora-ui-toolbar"');
    expect(html).toContain("OHLC");
    expect(html).toContain("Trendline");
  });
});

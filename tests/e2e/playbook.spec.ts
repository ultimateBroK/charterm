import { expect, test } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

for (const width of [1440, 390]) {
  test(`Playbook ${width}px keeps analysis read-only and isolates signal history`, async ({ page }) => {
    await page.setViewportSize({ width, height: 880 });
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    const api = await installMockApi(page);
    try {
      const requests: URL[] = [];
      await page.route("**/api/desk/price-action-*", async (route) => {
        const url = new URL(route.request().url());
        requests.push(url);
        const symbol = url.searchParams.get("symbol");
        const timeframe = url.searchParams.get("tf");
        const source = url.searchParams.get("source");
        const data = url.pathname.endsWith("backtest")
          ? { symbol, totalCandles: 200, totalTrades: 5, winRate: 60, expectancyR: 0.4,
              profitFactor: 1.6, maxDrawdownPct: 2, totalPnlR: 2 }
          : { symbol, timeframe, stance: "buy", setup: "trend_pullback", setupNameEn: "Trend Pullback",
              setupNameVi: "Hồi quy", confirmedBarTime: api.candles.at(-1)!.time * 1000,
              executable: true, entryPrice: 3400, stopLoss: 3390, takeProfit1: 3420,
              takeProfit2: 3430, rrRatio: 2, scorecard: { totalScore: 8, maxPossibleScore: 9,
              grade: "A", items: [] } };
        await route.fulfill({ json: { success: true, source, data } });
      });
      await page.goto("/playbook");
      const main = page.locator('[data-slot="playbook"]');
      await expect(main.locator("canvas").first()).toBeVisible();
      await expect(main.getByText("8/9", { exact: true }).first()).toBeVisible();
      expect(requests[0]?.searchParams.get("persist")).toBe("false");
      expect(await main.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      expect(api.requests.filter((r) => r.includes("/api/desk/signals?"))).toHaveLength(1);
      await main.getByRole("button", { name: /Run Probe|Chạy thử/i }).click();
      await expect(main.getByText("60.0%")).toBeVisible();
      expect(requests.at(-1)?.searchParams.get("bars")).toBe("200");
      await main.locator('[data-signal-id="sig_e2e_1"]').click();
      await expect(main.getByText(/Missing confirmation candle|Thiếu nến xác nhận/)).toBeVisible();
      await main.getByRole("button", { name: /Back to Live|Về Live/i }).click();
      await expect(main.locator("canvas").first()).toBeVisible();
      await main.getByRole("button", { name: "Propr", exact: true }).click();
      // The fixture keeps returning Gate even when Propr was requested.
      await expect(main.getByRole("alert")).toContainText("Candle source");
      await expect(main.getByText("60.0%")).toHaveCount(0);
      if (width === 1440) {
        await page.keyboard.press("Control+3");
        await expect(page).toHaveURL(/\/macro/);
        await page.keyboard.press("Control+2");
        await expect(page).toHaveURL(/\/playbook/);
      }
      expect(errors).toEqual([]);
    } finally {
      await api.close();
    }
  });
}

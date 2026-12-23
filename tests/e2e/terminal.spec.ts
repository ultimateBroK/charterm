import { expect, test } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

test("terminal renders candles, switches timeframe, and emits zero console errors", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("pageerror", (e) => consoleErrors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  const api = await installMockApi(page);
  const t0 = Date.now();
  await page.goto("/");
  await expect(page.locator("canvas").first()).toBeVisible();
  const renderMs = Date.now() - t0;
  test.info().annotations.push({ type: "timeToFirstCanvasMs", description: String(renderMs) });

  const initialSeriesReq = api.requests.find((r) => r.includes("/api/desk/series"));
  expect(initialSeriesReq).toBeTruthy();
  expect(initialSeriesReq).toContain("symbol=XAUUSD");
  expect(initialSeriesReq).toContain("source=");

  await page.goto("/?symbol=EURUSD&tf=m15");
  await expect(page.locator("canvas").first()).toBeVisible();
  await expect
    .poll(() =>
      api.requests.some(
        (r) =>
          r.includes("/api/desk/series") &&
          r.includes("symbol=EURUSD") &&
          r.includes("timeframe=m15"),
      ),
    )
    .toBe(true);

  expect(api.unmocked).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

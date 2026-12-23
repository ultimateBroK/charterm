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
  expect(api.requests.some((r) => r.includes("/api/desk/signals"))).toBe(false);

  // Switch to Signals tab lazily, verify row, and open detail drawer
  const signalsTab = page.getByRole("tab", { name: /Signals|Tín Hiệu/i });
  await signalsTab.click();
  await expect
    .poll(() => api.requests.some((r) => r.includes("/api/desk/signals")))
    .toBe(true);
  const signalRow = page.locator('[data-slot="signal-row"][data-signal-id="sig_e2e_1"]');
  await expect(signalRow).toBeVisible();
  await expect(signalRow).toContainText("XAUUSD");
  await expect(signalRow).toContainText("9/9");
  await expect(signalRow).toContainText(/shadow/i);
  await expect(signalRow).toContainText(/Simulated|Mô phỏng/i);

  await signalRow.click();
  await expect
    .poll(() => api.requests.some((r) => r.includes("/api/desk/signals/sig_e2e_1")))
    .toBe(true);
  const drawer = page.getByRole("dialog");
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText("HTF Bias")).toBeVisible();
  await expect(drawer.getByText("Outside NY AM").first()).toBeVisible();
  await expect(drawer.getByText("displacement_close")).toBeVisible();
  await expect(drawer.getByText("3414.5")).toBeVisible();
  await expect(drawer.getByText("58%")).toBeVisible();
  await expect(drawer.getByText(/No confirmation snapshot stored|Chưa lưu ảnh chụp nến xác nhận/i)).toBeVisible();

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

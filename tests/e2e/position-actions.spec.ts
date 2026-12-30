import { expect, test } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

test("Propr actions preserve TP, reduce only the selected size and keep history readable", async ({ page }) => {
  await installMockApi(page);
  await page.setViewportSize({ width: 1880, height: 960 });
  await page.addInitScript(() => {
    localStorage.setItem("charterm:locale", "en");
    localStorage.setItem("charterm:dock-positions-view", "table");
  });
  const account = {
    accountId: "test-account", kind: "challenge", status: "active", label: "Test",
    phaseName: "Trial", currency: "USDC", initialBalance: 5000, phaseStartingBalance: 5000,
    balance: 5021, highWaterMark: 5021, crossPositionMargin: 0, crossOrderMargin: 0,
    isolatedPositionMargin: 891, isolatedOrderMargin: 0, drawdownType: "static",
    maxDrawdownPercent: 6, maxDailyLossPercent: 3, profitTargetPercent: 10,
  };
  const position = {
    positionId: "test-position", accountId: account.accountId, exchange: "hyperliquid",
    productType: "perp", status: "open", asset: "xyz:GOLD", base: "GOLD", quote: "USDC",
    positionSide: "short", leverage: "8", marginMode: "isolated", quantity: "2",
    entryPrice: "3565.90", markPrice: "3551.85", unrealizedPnl: "28.10", realizedPnl: "0",
    cumulativeTradingFees: "1.50", cumulativeFunding: "-0.25", tradingFeeRate: "0.00015",
    marginUsed: "891.59", notionalValue: "7103.70", createdAt: "2026-12-29T14:09:46Z",
  };
  const closedPositions = Array.from({ length: 36 }, (_, i) => ({
    ...position, positionId: `closed-${i}`, status: "closed", realizedPnl: "53.16",
    closedAt: "2026-12-29T22:57:22Z", closeReason: "user_requested",
  }));
  const openOrders: Record<string, unknown>[] = [];
  await page.route("**/api/propr/account*", (route) => route.fulfill({ json: {
    ok: true, configured: true, env: "live", fetchedAt: Date.now(), accounts: [account],
    selectedAccount: account, selectedAccountId: account.accountId, dailyMetrics: null,
    marks: { "xyz:GOLD": 3551.85 }, openPositions: [position], closedPositions, openOrders, trades: [],
  } }));
  await page.route("**/api/propr/stream*", (route) =>
    route.fulfill({ contentType: "text/event-stream", body: ": ready\n\n" }));
  let feeAvailable = true;
  await page.route("**/api/propr/margin-config?*", (route) => route.fulfill({ json: {
    ok: true, tradingMeta: {
      takerFeeRate: feeAvailable ? 0.0005 : 0.00045, makerFeeRate: 0.00015, takerFeeRateEstimated: !feeAvailable,
    },
  } }));
  const writes: { method: string; body: Record<string, unknown> }[] = [];
  await page.route("**/api/propr/orders", (route) => {
    writes.push({ method: route.request().method(), body: route.request().postDataJSON() });
    return route.fulfill({ json: { ok: true, orders: [] } });
  });
  await page.goto("/");
  const dock = page.locator('[data-slot="terminal-bottom-dock"]');
  const be = dock.getByRole("button", { name: "Break-even" });
  await expect(be).toBeEnabled();
  const start = await be.boundingBox();
  await be.hover();
  await expect(page.locator('[data-slot="tooltip-content"]')).toContainText("Break-even");
  expect(await be.boundingBox()).toEqual(start);
  await be.click();
  const dialog = page.locator('[data-slot="dialog-content"]');
  await expect(dialog).toContainText("3,563.24");
  await expect(dialog).toContainText("Est. net +$0.01");
  await expect(dialog).toContainText("0.05%");
  expect(writes).toHaveLength(0);
  await dialog.getByText("Confirm").click();
  await expect(dialog).toBeHidden();
  expect(writes[0]).toMatchObject({ method: "PUT", body: { positionId: position.positionId, slPrice: 3563.24 } });
  expect(writes[0].body).not.toHaveProperty("conditionalLegs");
  expect(writes[0].body).not.toHaveProperty("tpPrice");
  expect(writes[0].body.autoBreakEven).toEqual({ entry: 3565.9, funding: -0.25, rate: 0.0005, watchOnly: false });
  await dock.getByRole("button", { name: "Targets", exact: true }).click();
  await dialog.getByRole("button", { name: "BE", exact: true }).click();
  await expect(dialog.getByRole("textbox", { name: "Trigger" }).last()).toHaveValue("3563.24");
  await expect(dialog.locator('[data-slot="sl-est-pnl"]')).toContainText("Net +$0.01");
  await dialog.getByText("Cancel").click();
  await expect(dialog).toBeHidden();
  feeAvailable = false;
  await be.click();
  await expect(dialog).toContainText("Fee data unavailable");
  await expect(dialog.getByRole("button", { name: "Confirm" })).toBeDisabled();
  await dialog.getByText("Cancel").click();
  await expect(dialog).toBeHidden();
  await dock.getByRole("button", { name: "Partial close" }).click();
  await dialog.getByText("25%").click();
  await expect(dialog).toContainText("1.5 GOLD");
  await dialog.getByText("Confirm").click();
  await expect(dialog).toBeHidden();
  expect(writes[1]).toMatchObject({ method: "POST", body: {
    positionId: position.positionId, side: "buy", quantity: 0.5, reduceOnly: true, closePosition: false,
  } });
  await dock.getByRole("button", { name: "Close position", exact: true }).click();
  await dialog.getByText("Cancel").click();
  expect(writes).toHaveLength(2);
  await dock.getByRole("tab", { name: /^History/ }).click();
  await expect(dock.getByText("Manual", { exact: true }).first()).toBeVisible();
  const list = dock.locator('[data-slot="trading-table-container"] [role="region"]');
  await expect(list).toBeVisible();
  expect(await list.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await page.setViewportSize({ width: 1280, height: 960 });
  await expect(dock.locator('[data-slot="compact-row"]').first()).toBeVisible();
  await dock.getByRole("button", { name: "Expand row details" }).first().click();
  await expect(dock.getByText("Manual", { exact: true }).first()).toBeVisible();
  expect(await list.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);

  // Live API can omit the public fee schedule while the pending SL has its own rate.
  openOrders.push({
    positionId: position.positionId, accountId: account.accountId, asset: position.asset,
    type: "stop_market", side: "buy", status: "pending", reduceOnly: true, tradingFeeRate: "0.0002",
    orderId: "test-stop", quantity: "2", triggerPrice: "3574.81", positionSide: "short",
  });
  await page.setViewportSize({ width: 1880, height: 960 });
  await page.reload();
  await dock.getByRole("tab", { name: /^Positions/ }).click();
  await be.click();
  await expect(dialog).toContainText("0.02%");
  await expect(dialog).toContainText("3,564.31");
  await dialog.getByText("Cancel").click();
  await dock.getByRole("button", { name: "Targets", exact: true }).click();
  await dialog.getByRole("button", { name: "BE", exact: true }).click();
  await dialog.getByText("Save changes").click();
  await expect(dialog).toBeHidden();
  expect(writes[2].body).toMatchObject({
    conditionalLegs: [{ kind: "sl", triggerPrice: 3564.31 }],
    autoBreakEven: { entry: 3565.9, funding: -0.25, rate: 0.0002, watchOnly: false },
  });
});

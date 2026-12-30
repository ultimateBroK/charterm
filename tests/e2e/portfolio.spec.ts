import { expect, test } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

const BASE_ACCOUNT = {
  login: 778899,
  name: "E2E Risk Guard Account",
  broker: "Custom Prop Desk",
  server: "E2E-Demo",
  currency: "USD",
  leverage: 100,
  balance: 100_000,
  equity: 100_000,
  margin: 0,
  freeMargin: 100_000,
  marginLevel: 0,
  floatingProfit: 0,
  initialBalance: 100_000,
  dailyStartingEquity: 100_000,
  isLive: true,
  lastUpdated: new Date().toISOString(),
};

const RISK_GUARD_CONFIG = {
  preset: "custom",
  firm: "custom",
  phase: "phase1",
  presetName: "E2E Custom 4/8",
  initialBalance: 100_000,
  maxDailyLossPercent: 4,
  maxTotalLossPercent: 8,
  profitTargetPercent: 10,
  minTradingDays: 4,
  oneRAmount: 500,
  drawdownType: "static",
};

test("portfolio hub loads account, backtest/journal, shadow, and risk guard states without error", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  const api = await installMockApi(page);

  await page.goto("/portfolio");
  await expect(
    page.getByRole("heading", { name: /Live Guard & Form|Session Edge/i }).first(),
  ).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Something went wrong");

  await page.goto("/portfolio?tab=backtest");
  await expect(page.getByText(/ENTRY → EXIT|TIME \(UTC\+7\)|By day/i).first()).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Something went wrong");

  await page.goto("/portfolio?tab=shadow");
  await expect(
    page
      .getByRole("heading", { name: /Actual vs Shadow|Per-Trade Shadow Divergence/i })
      .first(),
  ).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Something went wrong");

  expect(api.requests.filter((request) => /^GET \/api\/mt5\/(account|events|price)/.test(request))).toEqual([]);

  // Risk Guard tab: verify numeric limits from fixture and warning/breach state transitions
  api.setMt5Account(BASE_ACCOUNT);
  api.setRiskGuardConfig(RISK_GUARD_CONFIG);
  const rulesRiskGuardRes = page.waitForResponse(
    (res) => res.url().includes("/api/mt5/risk-guard") && res.url().includes("778899"),
  );
  await page.goto("/portfolio?tab=rules");
  await rulesRiskGuardRes;

  const riskGuardPanel = page
    .locator('[data-slot="frame-panel"]')
    .filter({ hasText: /Daily DD Buffer|Đệm lỗ ngày/i })
    .first();
  await expect(riskGuardPanel).toBeVisible();

  const statusBadge = riskGuardPanel.locator("h3 + [data-slot='badge']");
  const dailyCell = riskGuardPanel
    .locator("div")
    .filter({ hasText: /Daily DD Buffer|Đệm lỗ ngày/i })
    .filter({ hasText: /Breach at:|Ngưỡng rớt:/i })
    .last();
  const maxCell = riskGuardPanel
    .locator("div")
    .filter({ hasText: /Max DD Buffer|Đệm lỗ tối đa/i })
    .filter({ hasText: /Hard stop:|Ngưỡng vi phạm:/i })
    .last();

  const dailyBufferValue = dailyCell.locator(".text-xl .sr-only").first();
  const maxBufferValue = maxCell.locator(".text-xl .sr-only").first();

  await expect(dailyCell).toContainText(/-4%/);
  await expect(dailyCell).toContainText(/\$96[,.]000/);
  await expect(dailyBufferValue).toHaveText(/^\$4[,.]000(\.00)?$/);
  await expect(dailyCell).toContainText("8.0R");
  await expect(maxCell).toContainText(/-8%/);
  await expect(maxCell).toContainText(/\$92[,.]000/);
  await expect(maxBufferValue).toHaveText(/^\$8[,.]000(\.00)?$/);
  await expect(statusBadge).toHaveAttribute("data-variant", "success");
  await expect(statusBadge).toHaveText(/^(AN TOÀN|SAFE)$/i);

  const refreshBtn = page.getByRole("button", { name: /Làm mới|Refresh/i }).first();

  // Drop equity to $97,800 -> $1,800 / $4,000 daily buffer left (45% <= 60%) -> WARNING
  api.setMt5Account({ ...BASE_ACCOUNT, balance: 97_800, equity: 97_800, freeMargin: 97_800 });
  const warnRes = page.waitForResponse((res) => res.url().includes("/api/mt5/account"));
  await refreshBtn.click();
  await warnRes;
  await expect(statusBadge).toHaveAttribute("data-variant", "warning");
  await expect(statusBadge).toHaveText(/^(CẢNH BÁO|WARNING)$/i);
  await expect(statusBadge).not.toHaveText(/AN TOÀN|SAFE/i);
  await expect(dailyBufferValue).toHaveText(/^\$1[,.]800(\.00)?$/);
  await expect(dailyCell).toContainText("3.6R");
  await expect(maxBufferValue).toHaveText(/^\$5[,.]800(\.00)?$/);

  // Drop equity to $95,500 -> below $96,000 daily breach floor -> BREACHED
  api.setMt5Account({ ...BASE_ACCOUNT, balance: 95_500, equity: 95_500, freeMargin: 95_500 });
  const breachRes = page.waitForResponse((res) => res.url().includes("/api/mt5/account"));
  await refreshBtn.click();
  await breachRes;
  await expect(statusBadge).toHaveAttribute("data-variant", "destructive");
  await expect(statusBadge).toHaveText(/^(VI PHẠM|BREACHED)$/i);
  await expect(statusBadge).not.toHaveText(/CẢNH BÁO|WARNING/i);
  await expect(statusBadge).not.toHaveText(/AN TOÀN|SAFE/i);
  await expect(dailyBufferValue).toHaveText(/^\$0(\.00)?$/);
  await expect(dailyCell).toContainText("0.0R");
  await expect(maxBufferValue).toHaveText(/^\$3[,.]500(\.00)?$/);
  await expect(page.locator("body")).not.toContainText("Something went wrong");

  expect(api.unmocked).toEqual([]);
  expect(errors).toEqual([]);
  api.close();
});

test("narrow Portfolio keeps navigation, position details and journal filters accessible at large text", async ({ page }) => {
  const api = await installMockApi(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {
    localStorage.setItem("charterm:settings", JSON.stringify({ textScale: "large", locale: "vi" }));
    localStorage.setItem("charterm:locale", "vi");
  });

  try {
    await page.goto("/portfolio");
    const view = page.getByRole("combobox", { name: "Mục MT5" });
    await expect(view).toHaveValue("overview");
    const hubLink = (tab: string) =>
      page.locator(`header a[href="/portfolio${tab ? "?tab=" + tab : ""}"]:visible`).last();
    for (const tab of ["", "backtest", "shadow", "gate"]) {
      await expect(hubLink(tab)).toBeInViewport({ ratio: 1 });
    }

    await expect(page.getByRole("button", { name: "MT5 OFF" })).toBeVisible();
    await view.selectOption("positions");
    await expect(page).toHaveURL(/subtab=positions/);
    const list = page.locator('main [data-slot="trading-table-container"]');
    const expand = list.getByRole("button", { name: "Mở rộng chi tiết" });
    await expect(expand).toHaveCount(2);
    await list.getByRole("button", { name: /Lợi Nhuận Tạm Tính/i }).click();
    await expect(list.locator('[data-slot="compact-row"]').first()).toContainText("XAUUSD");
    await expand.first().focus();
    await page.keyboard.press("Enter");
    await expect(list.getByRole("button", { name: "Thu gọn chi tiết" })).toHaveAttribute("aria-expanded", "true");
    await expect(list.locator("dl:visible")).toHaveCount(1);
    expect(await list.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);

    await view.selectOption("analytics");
    const lens = page.getByRole("combobox", { name: "Phân tích", exact: true });
    await lens.selectOption("radars");
    await expect(page).toHaveURL(/lens=radars/);
    await page.reload();
    await expect(lens).toHaveValue("radars");

    await hubLink("backtest").click();
    await page.getByRole("button", { name: "Bộ lọc" }).click();
    const period = page.getByRole("combobox", { name: "Thời gian" });
    await expect(period).toBeInViewport({ ratio: 1 });
    await period.click();
    await page.getByRole("option", { name: "7 ngày" }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: /7 ngày/ })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

    await hubLink("shadow").click();
    await page.getByRole("button", { name: /Mẫu đối soát/ }).click();
    await expect(page.getByRole("button", { name: /Vi phạm \(/ })).toBeInViewport({ ratio: 1 });
    await hubLink("gate").click();
    await expect(page.getByRole("tab", { name: /Earn & Spot/ })).toBeInViewport({ ratio: 1 });
  } finally {
    api.close();
  }
});

test("the daily trade dialog fits a narrow phone and opens by keyboard", async ({ page }) => {
  const api = await installMockApi(page, { mt5Enabled: true });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {
    localStorage.setItem("charterm:settings", JSON.stringify({ textScale: "large", locale: "vi" }));
    localStorage.setItem("charterm:locale", "vi");
  });
  const { MOCK_DEMO_HISTORY } = await import("../../lib/mt5/mock-data");
  const now = new Date();
  const timestamp = Date.UTC(now.getFullYear(), now.getMonth(), 12, 8);
  await page.route("**/api/mt5/account*", (route) => route.fulfill({
    json: {
      success: true, ok: true, connected: true, configured: true, source: "mt5-mcp",
      account: BASE_ACCOUNT, positions: [],
      history: [{
        ...MOCK_DEMO_HISTORY[0],
        openTime: new Date(timestamp).toISOString(),
        closeTime: new Date(timestamp + 60_000).toISOString(),
      }],
    },
  }));

  try {
    await page.goto("/portfolio?subtab=analytics&lens=calendar");
    const day = page.getByRole("button", { name: /^\d{4}-\d{2}-12,/ });
    await expect(day).toBeEnabled();
    await day.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("EURUSD");
    await expect(dialog).toContainText("#1049102");
    const overflow = await dialog.evaluate((node) =>
      [node, ...node.querySelectorAll("*")].filter((item) =>
        item.textContent?.trim() && item.clientWidth > 10 && item.scrollWidth > item.clientWidth + 2
      ).map((item) => item.textContent?.slice(0, 60)),
    );
    expect(overflow).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  } finally {
    api.close();
  }
});

test("offline hub navigation does not restart streams or poll unconfigured accounts", async ({ page }) => {
  const api = await installMockApi(page, { mt5Enabled: true });
  const count = (path: string) => api.requests.filter((r) => r.startsWith(`GET ${path}`)).length;
  await page.goto("/");
  await expect.poll(() => count("/api/desk/candle-stream")).toBe(1);
  await expect.poll(() => count("/api/propr/account")).toBe(1);
  expect(count("/api/mt5/account")).toBe(1);

  await page.keyboard.press("Control+3");
  await expect(page).toHaveURL(/\/portfolio$/);
  await expect.poll(() => count("/api/mt5/account?mcpEndpoint=")).toBe(1);
  // Cross two default 2s portfolio ticks and the connection hub's 5s Propr floor.
  await page.waitForTimeout(6_500);
  expect(count("/api/mt5/account")).toBe(2);
  expect(count("/api/propr/account")).toBe(1);
  expect(count("/api/mt5/risk-guard")).toBe(0);
  expect(count("/api/desk/candle-stream")).toBe(1);

  await page.keyboard.press("Control+4");
  await expect(page.locator("textarea").first()).toBeVisible();
  await page.keyboard.press("Control+5");
  await expect(page.locator('a[href^="/blog/"]').first()).toBeVisible();
  expect(count("/api/mt5/account")).toBe(2);
  expect(count("/api/propr/account")).toBe(1);
  expect(api.getChatStats().requests).toBe(0);
  expect(count("/api/storage?key=charterm%3Athreads")).toBe(1);
});

test("a configured Propr fallback shares one snapshot with the terminal and risk guard", async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 950 });
  const api = await installMockApi(page);
  const account = {
    accountId: "e2e-account", kind: "challenge", status: "active", label: "E2E Funded",
    phaseName: "Trial", currency: "USDC", initialBalance: 5000, phaseStartingBalance: 5000,
    balance: 5021, highWaterMark: 5021, crossPositionMargin: 0, crossOrderMargin: 0,
    isolatedPositionMargin: 0, isolatedOrderMargin: 0, drawdownType: "static",
    maxDrawdownPercent: 6, maxDailyLossPercent: 3, profitTargetPercent: 10,
  };
  let snapshots = 0;
  await page.route("**/api/propr/account*", (route) => {
    snapshots++;
    return route.fulfill({ json: {
      ok: true, configured: true, env: "live", fetchedAt: Date.now(), accounts: [account],
      selectedAccount: account, selectedAccountId: account.accountId, dailyMetrics: null,
      marks: {}, openPositions: [], closedPositions: [], openOrders: [], trades: [],
    } });
  });
  await page.route("**/api/propr/stream*", (route) =>
    route.fulfill({ contentType: "text/event-stream", body: ": ready\n\n" }));
  await page.goto("/");
  await expect(page.getByTestId("cockpit-tab-propr").first()).toBeVisible();
  expect(snapshots).toBe(1);
  expect(api.requests.filter((r) => r.startsWith("GET /api/mt5/account"))).toHaveLength(0);
});

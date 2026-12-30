import { test, expect, type Page } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

async function mockGoldDemo(page: Page, withBreakEvenMark = false) {
  const at = Date.now();
  const account = {
    initial: 1000000,
    next: 1,
    revision: 0,
    leverage: 500,
    positions: [] as object[],
    pending: [] as object[],
    history: [] as object[],
  };
  const commands: string[] = [];
  const modifications: { id: number; sl: number; tp: number }[] = [];
  const market = { open: true };
  await page.route("**/api/gate/demo?*", async (route) => {
    const r = route.request();
    expect(r.headers()["x-demo-id"]).toMatch(/^[a-f0-9]{32}$/);
    if (r.method() === "POST") {
      const body = r.postDataJSON();
      expect(body.revision).toBe(account.revision++);
      commands.push(body.action);
      if (body.action === "place") {
        const order = { ...body.ticket, id: account.next++, placed: at };
        if (order.limit) account.pending.push(order);
        else
          account.positions.push({
            ...order,
            entry: 300010,
            opened: at,
            fee: 6,
            swap: 0,
          });
      } else if (body.action === "modify") {
        modifications.push(body);
        Object.assign(account.positions[0], { sl: body.sl, tp: body.tp });
      } else if (body.action === "close") {
        account.history.push({
          ...account.positions[0],
          exit: 300000,
          gross: -10,
          closed: at,
          reason: "manual",
        });
        account.positions = [];
      } else if (body.action === "cancel") account.pending = [];
    }
    return route.fulfill({
      json: {
        account,
        marks: withBreakEvenMark ? { 1: { exit: 300000, gross: 300, live: market.open } } : undefined,
        spec: {
          symbol: "XAUUSD",
          leverage: 500,
          leverages: [100, 500],
          min: 1,
          max: 1000,
          step: 1,
          distance: 50,
          fee: 6000000,
          long: -61510000,
          short: 27120000,
          triple: 3,
          offset: 2,
          fetched: at,
        },
        quote: {
          symbol: "XAUUSD",
          bid: 300000,
          ask: 300010,
          open: market.open,
          mode: "4",
          at,
        },
        live: market.open,
        now: at,
        totals: {
          balance: 1000000,
          equity: 1000000,
          used: 0,
          free: 1000000,
          floating: 0,
          realized: 0,
        },
      },
    });
  });
  return { commands, market, account, modifications };
}

test("demo reuses Terminal, routes orders to the simulator only and respects closed sessions", async ({
  page,
}) => {
  await installMockApi(page);
  await page.setViewportSize({ width: 1500, height: 920 });
  await page.addInitScript(() => localStorage.setItem("charterm:locale", "vi"));
  const writes: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET" && /\/api\/(mt5|gate|propr)\//.test(r.url()))
      writes.push(new URL(r.url()).pathname);
  });
  const { commands, market } = await mockGoldDemo(page);
  await page.goto("/?symbol=XAUUSD&tf=m15");
  await page.getByRole("switch", { name: "Demo Trading" }).click();
  await expect(page).toHaveURL(/\/demo\?.*tf=m15/);
  const orderTab = page
    .getByTestId("cockpit-tab-propr")
    .filter({ visible: true });
  await orderTab.click();
  const button = (name: RegExp) =>
    page.getByRole("button", { name }).filter({ visible: true }).first();
  await expect(
    page
      .locator("span")
      .filter({ hasText: /^Commission$/ })
      .first(),
  ).toBeVisible();
  await button(/Mua XAUUSD Demo/).click();
  await expect(
    page
      .locator('[data-slot="toast"]')
      .filter({ hasText: /Khớp lệnh Market/ })
      .first(),
  ).toBeVisible();
  await page.reload();
  await button(/^Đóng$/).click();
  await expect.poll(() => commands).toEqual(["place", "close"]);
  if ((await orderTab.getAttribute("aria-selected")) !== "true")
    await orderTab.click();
  await page
    .getByRole("tab", { name: /^Giới hạn$/ })
    .filter({ visible: true })
    .first()
    .click();
  await page.getByLabel("Giá giới hạn").filter({ visible: true }).fill("2998");
  await button(/Mua XAUUSD Limit Demo/).click();
  await page
    .getByText("Lệnh chờ", { exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await button(/Hủy/).click();
  await expect
    .poll(() => commands)
    .toEqual(["place", "close", "place", "cancel"]);
  market.open = false;
  await expect(button(/Mua XAUUSD Limit Demo/)).toBeDisabled();
  await expect(page.getByText(/FTMO/).filter({ visible: true })).toHaveCount(0);
  await page.getByRole("switch", { name: "Thoát Demo Trading" }).click();
  await expect(page).toHaveURL(/\/?\?.*tf=m15/);
  expect(writes).toEqual(Array(4).fill("/api/gate/demo"));
});

test("Gate demo picker uses the CFD catalog and allows editing stop orders", async ({
  page,
}) => {
  await installMockApi(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => localStorage.setItem("charterm:locale", "vi"));
  const symbols = ["BTCUSD", "AAPL"].map((symbol, i) => ({
    symbol,
    providerSymbol: symbol,
    source: "gate",
    marketType: "tradfi",
    assetClass: i ? "equity" : "crypto",
    decimals: i + 1,
    label: i ? "Apple" : "Bitcoin",
  }));
  await page.route("**/api/gate/market?catalog=true", (route) =>
    route.fulfill({ json: { symbols } }),
  );
  const account = {
    initial: 1000000,
    next: 1,
    revision: 0,
    leverage: 0,
    positions: [],
    history: [],
    pending: [] as Record<string, unknown>[],
  };
  const urls: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/desk/series?")) urls.push(r.url());
  });
  await page.route("**/api/gate/demo?*", async (route) => {
    const req = route.request(),
      symbol = new URL(req.url()).searchParams.get("symbol")!;
    const stock = symbol === "AAPL";
    const at = Date.now();
    if (req.method() === "POST") {
      const c = req.postDataJSON();
      expect(c.revision).toBe(account.revision++);
      if (c.action === "place")
        account.pending.push({
          ...c.ticket,
          id: account.next++,
          digits: 1,
          placed: at,
        });
      if (c.action === "modify")
        Object.assign(account.pending[0], {
          limit: c.limit,
          sl: c.sl,
          tp: c.tp,
        });
      if (c.action === "cancel") account.pending = [];
    }
    return route.fulfill({
      json: {
        account,
        marks: {},
        spec: {
          symbol,
          digits: stock ? 2 : 1,
          contract: 1,
          currency: "USD",
          percentage: true,
          fx: 1e8,
          leverage: 5,
          leverages: [5],
          fee: stock ? 20000 : 6000000,
          minimumFee: stock ? 20 : 0,
          long: -5500000,
          short: -1000000,
          triple: 5,
          offset: 2,
          min: stock ? 10 : 1,
          max: 1000,
          step: stock ? 10 : 1,
          distance: 50,
          fetched: at,
        },
        quote: {
          symbol,
          at,
          open: true,
          mode: "4",
          bid: stock ? 34564 : 501344,
          ask: stock ? 34582 : 501445,
        },
        live: true,
        now: at,
        totals: {
          balance: 1000000,
          equity: 1000000,
          used: 0,
          free: 1000000,
          realized: 0,
          floating: 0,
        },
      },
    });
  });
  await page.goto("/demo?symbol=BTCUSD&tf=m15");
  const btn = (name: string) =>
    page
      .getByRole("button", { name, exact: true })
      .filter({ visible: true })
      .first();
  const tab = (name: string) =>
    page
      .getByRole("tab", { name, exact: true })
      .filter({ visible: true })
      .first();
  await page.getByTestId("cockpit-tab-propr").filter({ visible: true }).click();
  await tab("Stop").click();
  await page
    .getByLabel("Giá kích hoạt")
    .filter({ visible: true })
    .fill("80000");
  await page
    .getByPlaceholder("Giá SL", { exact: true })
    .filter({ visible: true })
    .fill("78000");
  await page
    .getByPlaceholder("Giá TP", { exact: true })
    .filter({ visible: true })
    .fill("82000");
  await tab("Điểm").click();
  await expect(
    page.getByPlaceholder("Điểm").filter({ visible: true }).first(),
  ).toHaveValue("20000");
  await tab("Giá").click();
  await expect(
    page.getByPlaceholder("Giá TP", { exact: true }).filter({ visible: true }),
  ).toHaveValue("82000.0");
  await btn("Mua BTCUSD Stop Demo").click();
  await expect.poll(() => account.pending.length).toBe(1);
  expect(account.pending[0]).toMatchObject({
    symbol: "BTCUSD",
    stop: true,
    limit: 800000,
  });
  await page
    .getByText("Lệnh chờ", { exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await btn("Sửa").click();
  const editor = page.getByRole("dialog", { name: "Sửa lệnh" });
  await editor.getByRole("textbox", { name: /^Cắt lỗ/ }).fill("79000");
  await editor.getByRole("textbox", { name: /^Chốt lời/ }).fill("81000");
  await btn("Lưu thay đổi").click();
  await expect.poll(() => account.pending[0].sl).toBe(790000);
  await btn("Đổi cặp giao dịch").click();
  await page.getByLabel("Tìm mã tài sản").fill("AAPL");
  await btn("AAPL Apple").click();
  await expect(page).toHaveURL(/symbol=AAPL/);
  await expect(btn("Mua AAPL Demo")).toBeVisible();
  await expect(
    page.locator("#demo-lots").filter({ visible: true }),
  ).toHaveValue("0.10");
  await expect(page.getByText("$0.20", { exact: true }).first()).toBeVisible();
  await btn("Hủy lệnh").click();
  await expect.poll(() => account.pending.length).toBe(0);
  expect(urls.some((url) => url.includes("symbol=AAPL"))).toBe(true);
  expect(urls.every((url) => url.includes("source=gate-tradfi"))).toBe(true);
});

for (const mode of ["deck", "table"]) {
  test(`positions dock stays stationary through Buy and Close in ${mode}`, async ({ page }) => {
    await installMockApi(page);
    const { commands } = await mockGoldDemo(page);
    await page.setViewportSize({ width: 1880, height: 960 });
    await page.addInitScript((view) => {
      localStorage.setItem("charterm:locale", "en");
      localStorage.setItem("charterm:dock-positions-view", view);
      localStorage.setItem(
        "react-resizable-panels:desk-terminal-layout:v7:chart:bottom:desk",
        JSON.stringify({ chart: 78, bottom: 22 }),
      );
    }, mode);
    await page.goto("/demo?symbol=XAUUSD&tf=m15");
    await page.getByTestId("cockpit-tab-propr").filter({ visible: true }).click();
    const dock = page.locator('[data-slot="terminal-bottom-dock"]');
    await expect(dock.locator(`[data-view-mode="${mode}"]`)).toBeVisible();
    const buy = page.getByRole("button", { name: "Buy XAUUSD Demo" }).first();
    const close = dock.getByRole("button", { name: "Close", exact: true }).first();
    await expect(buy).toBeEnabled();
    await page.evaluate(async () => { await document.fonts.ready; });
    // A pair of screenshots alone misses a jump that settles back to the same size.
    const tracker = await dock.evaluateHandle((el) => {
      const start = el.getBoundingClientRect();
      let maxShift = 0;
      let frame = 0;
      const measure = () => {
        const { top, height } = el.getBoundingClientRect();
        maxShift = Math.max(maxShift, Math.abs(top - start.top), Math.abs(height - start.height));
        frame = requestAnimationFrame(measure);
      };
      measure();
      return () => {
        cancelAnimationFrame(frame);
        return maxShift;
      };
    });
    await buy.click();
    await expect(close).toBeVisible();
    // Include the entire 240 ms resize transition on both sides of the trade.
    await page.waitForTimeout(400);
    if (mode === "deck") {
      const region = dock.locator('[data-slot="positions-execution-deck"] [role="region"]');
      expect(await region.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    }
    await dock.getByRole("tab", { name: /^History/ }).click();
    await dock.getByRole("tab", { name: /^Positions/ }).click();
    await close.click();
    await expect(close).toHaveCount(0);
    await page.waitForTimeout(400);
    expect(commands).toEqual(["place", "close"]);
    expect(await tracker.evaluate((stop) => stop())).toBeLessThanOrEqual(1);
  });
}

test("Gate Demo BE matches the editor and preserves TP after commission and swap", async ({ page }) => {
  await installMockApi(page);
  await page.setViewportSize({ width: 1880, height: 960 });
  await page.addInitScript(() => {
    localStorage.setItem("charterm:locale", "en");
    localStorage.setItem("charterm:dock-positions-view", "table");
  });
  const { account, modifications } = await mockGoldDemo(page, true);
  account.positions.push({
    id: 1, symbol: "XAUUSD", digits: 2, side: "buy", entry: 299700, size: 1, fee: 6, swap: -12,
    opened: Date.now() - 60_000, tp: 301000, sl: null, limit: null,
  });
  await page.goto("/demo?symbol=XAUUSD");
  const dock = page.locator('[data-slot="terminal-bottom-dock"]');
  await dock.getByRole("button", { name: "TP/SL" }).click();
  const dialog = page.getByRole("dialog", { name: "TP / SL #1" });
  await dialog.getByRole("button", { name: "BE", exact: true }).click();
  await expect(dialog.getByPlaceholder("Enter stop loss price")).toHaveValue("2997.18");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  const be = dock.getByRole("button", { name: "Break-even" });
  await be.click();
  await expect.poll(() => modifications[0]).toMatchObject({ id: 1, sl: 299718, tp: 301000 });
  await expect(be).toBeDisabled();
});

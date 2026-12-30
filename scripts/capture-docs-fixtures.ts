// Run against the local Rsbuild preview. All account and market data are synthetic.
import { chromium, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { installMockApi } from "../tests/e2e/fixtures/mock-api";
import { assertNonBlankPng, ERROR_MARKERS } from "./capture-docs-screenshots";

const origin = "http://127.0.0.1:4173";
const out = "docs/assets/raw";
const now = Date.now();
const market = "/?symbol=XAUUSD&tf=m15";
const views = [
  ["terminal-dark", market], ["terminal-light", market], ["terminal-command-palette", market],
  ["demo", "/demo?symbol=XAUUSD&tf=m15"], ["macro", "/macro"], ["portfolio", "/portfolio"],
  ["shadow-audit", "/portfolio?tab=shadow"], ["gate-finance", "/portfolio?tab=gate"], ["copilot", "/chat"],
  ["mobile-terminal", market], ["mobile-macro", "/macro"], ["mobile-portfolio", "/portfolio"],
  ["mobile-shadow-audit", "/portfolio?tab=shadow"],
] as const;

async function fixtures(page: Page) {
  const api = await installMockApi(page);
  // A fixed seed keeps all themes, viewports and quotes on the same price path.
  let seed = 42;
  const sample = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  let close = 2980;
  const last = Math.floor(now / 900000) * 900;
  api.candles.splice(0, api.candles.length, ...Array.from({ length: 400 }, (_, i) => {
    const open = close;
    close += (sample() - 0.48) * 3 + Math.sin(i / 8) * 0.5;
    return {
      time: last - (399 - i) * 900, open, close, high: Math.max(open, close) + sample(),
      low: Math.min(open, close) - sample(), volume: Math.round(200 + sample() * 500),
    };
  }));
  const bid = Math.round(close * 100);
  await page.route("**/api/gate/demo?*", (route) => route.fulfill({ json: {
    account: { initial: 1000000, next: 1, revision: 0, leverage: 100, positions: [], pending: [], history: [] },
    spec: { symbol: "XAUUSD", leverage: 100, leverages: [100, 500], min: 1, max: 1000, step: 1,
      distance: 50, fee: 6000000, long: -61510000, short: 27120000, triple: 3, offset: 2, fetched: now },
    quote: { symbol: "XAUUSD", bid, ask: bid + 10, open: true, mode: "4", at: now },
    live: true, now, totals: { balance: 1000000, equity: 1000000, used: 0, free: 1000000, floating: 0, realized: 0 },
  } }));
  await page.route("**/api/gate/account?*", (route) => route.fulfill({ json: {
    ok: true, configured: true, config: { configured: true, source: "env", hasSecret: true },
    history: Array.from({ length: 31 }, (_, i) => ({
      recordedAt: now - (30 - i) * 86400000, totalUsdt: 12000 + 10 * i + Math.sin(i * 0.7) * 35,
    })),
    snapshot: {
      accountUid: 100001, fetchedAt: now, stale: false, unifiedMode: "classic", modules: {},
      stockPositions: [], stockOpenOrders: [], stockOrderHistory: [], stockTransactions: [],
      earnLends: [], earnInterestRecords: [], earnLendRecords: [], spotBalances: [], spotOpenOrdersCount: 0,
      smallBalances: [], deposits: [], withdrawals: [],
      metrics: {
        totalNavUsdt: 12329.28, totalNavBtc: 0.12, unrealizedPnlUsdt: 42, todayPnlUsdt: 15,
        stocksEquityUsdt: 0, stocksCashUsdt: 0, stocksMarketValueUsdt: 0, stocksCostBasisUsdt: 0,
        stocksRoiPct: 0, totalDividendsUsdt: 0, totalStockFeesUsdt: 0, totalStockDepositedUsdt: 0,
        earnTotalUsdt: 0, spotTotalUsdt: 12329.28, futuresTotalUsdt: 0,
        walletAllocations: [], holdingAllocations: [], dividendCurve: [],
      },
    },
  } }));
}

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
try {
  for (const [name, url] of views) {
    const mobile = name.startsWith("mobile");
    const theme = name.endsWith("light") ? "light" : "dark";
    const page = await browser.newPage({
      serviceWorkers: "block", colorScheme: theme, deviceScaleFactor: 2,
      viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    });
    await page.context().route("**/*", (route) =>
      new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await page.addInitScript((color) => {
      localStorage.setItem("charterm-theme", color);
      localStorage.setItem("charterm:locale", "en");
    }, theme);
    await fixtures(page);
    const response = await page.goto(origin + url);
    if (!response?.ok()) throw new Error(`${url}: ${response?.status()}`);
    if (url.includes("symbol=")) await page.locator("canvas:visible").first().waitFor();
    if (name === "demo") await page.getByTestId("cockpit-tab-propr").filter({ visible: true }).first().click();
    if (name.endsWith("palette")) await page.keyboard.press("Control+k");
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1400);
    const body = await page.locator("body").innerText();
    if (body.length < 40 || ERROR_MARKERS.some((marker) => body.includes(marker))) throw new Error(body);
    const path = `${out}/${name}.png`;
    await page.screenshot({ path, animations: "disabled" });
    await assertNonBlankPng(path, { chartOnly: url.includes("symbol=") && !name.endsWith("palette") });
    console.log(name, body.slice(0, 95).replaceAll("\n", " "));
    await page.close();
  }
} finally {
  await browser.close();
}

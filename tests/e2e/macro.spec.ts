import { expect, test } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

test("macro hub loads sessions UTC+7 and stale calendar fallback", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  const api = await installMockApi(page, { calendarStale: true });
  await page.goto("/macro");
  await expect(page.locator("body")).toContainText(/UTC\+7|London|New York/i);
  await expect(page.locator("body")).not.toContainText("Something went wrong");

  await page.goto("/macro?tab=calendar");
  await expect(page.locator("body")).toContainText(/US CPI YoY/i);
  await expect(page.locator("body")).toContainText(
    /Source offline|showing last successful fetch|Nguồn ngoại tuyến/i,
  );
  await expect(page.locator("body")).not.toContainText("Something went wrong");

  expect(api.unmocked).toEqual([]);
  expect(errors).toEqual([]);
  api.close();
});

test.describe("Macro on a narrow touch screen", () => {
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true });

  test("keeps all views reachable with large text, including the schedule and filters", async ({
    page,
  }) => {
    const api = await installMockApi(page);
    await page.addInitScript(() => {
      localStorage.setItem(
        "charterm:settings",
        JSON.stringify({ textScale: "large", locale: "vi" }),
      );
      localStorage.setItem("charterm:locale", "vi");
    });
    await page.goto("/macro");
    const links = page.getByRole("navigation", { name: "Mục con trong phân hệ" }).getByRole("link");
    await expect(links).toHaveCount(3);
    for (const link of await links.all()) {
      await expect(link).toBeInViewport({ ratio: 0.99 });
    }
    await page.getByRole("tab", { name: /Bản đồ/ }).tap();
    const pin = page.locator("[data-timeline-news-pill]:visible").first();
    await pin.tap();
    await expect(page.locator('[data-slot="popover-content"]')).toContainText("US CPI YoY");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Lịch 7 ngày" }).tap();
    const schedule = page.getByRole("dialog");
    await expect(schedule.getByRole("button", { name: "UTC+7" })).toBeVisible();
    await schedule.getByRole("button", { name: "UTC", exact: true }).tap();
    await expect(schedule.getByRole("button", { name: "UTC", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.keyboard.press("Escape");
    await links.nth(1).tap();
    await expect(page.getByRole("button", { name: /US CPI YoY/ })).toBeVisible();
    await page.getByRole("button", { name: "Bộ lọc lịch" }).tap();
    const low = page.locator('[data-slot="popover-content"]').getByRole("button", { name: "Thấp" });
    await low.tap();
    await expect(low).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    expect(api.unmocked).toEqual([]);
    api.close();
  });
});

test("the matrix skips diagonal cells and shows the next relevant release", async ({ page }) => {
  const api = await installMockApi(page);
  const now = Date.parse("2026-12-15T12:24:36Z");
  await page.clock.setFixedTime(now);
  await page.route("**/api/desk/calendar?*", (route) =>
    route.fulfill({
      json: {
        source: "biquote",
        scope: "today",
        events: [
          {
            currency: "USD",
            title: "Earlier release",
            impact: "high",
            at: new Date(now - 3600000).toISOString(),
          },
          {
            currency: "USD",
            title: "Later release",
            impact: "high",
            at: new Date(now + 7200000).toISOString(),
          },
          {
            currency: "JPY",
            title: "Unrelated release",
            impact: "high",
            at: new Date(now + 60000).toISOString(),
          },
          {
            currency: "USD",
            title: "First release",
            impact: "high",
            at: new Date(now + 3600000).toISOString(),
          },
        ],
      },
    }),
  );
  await page.route("**/api/desk/correlation?*", (route) =>
    route.fulfill({
      json: {
        symbols: ["EURUSD", "GBPUSD", "USDJPY"],
        timeframe: "h1",
        pairs: [
          { a: "EURUSD", b: "GBPUSD", pearson: 0.85, samples: 60 },
          { a: "EURUSD", b: "USDJPY", pearson: -0.25, samples: 60 },
          { a: "GBPUSD", b: "USDJPY", pearson: 0.4, samples: 60 },
        ],
        matrix: [
          [1, 0.85, -0.25],
          [0.85, 1, 0.4],
          [-0.25, 0.4, 1],
        ],
      },
    }),
  );
  await page.goto("/macro?tab=correlation");
  const panel = page.locator('[data-slot="forex-correlation"]');
  await expect(panel).toContainText("First release");
  await expect(panel).not.toContainText("Earlier release");
  const cell = page.getByRole("gridcell", { name: /EURUSD \/ GBPUSD/ });
  await cell.focus();
  await cell.press("ArrowDown");
  const other = page.getByRole("gridcell", { name: /USDJPY \/ GBPUSD/ });
  await expect(other).toBeFocused();
  await other.press("Enter");
  await expect(other).toHaveAttribute("aria-selected", "true");
  await expect(panel).toContainText("Unrelated release");
  await page.setViewportSize({ width: 320, height: 640 });
  await page.getByRole("button", { name: /View matrix|Xem ma trận/i }).click();
  await expect(other).toBeVisible();
  await other.focus();
  await other.press("ArrowUp");
  await expect(cell).toBeFocused();
  expect(api.unmocked).toEqual([]);
  api.close();
});

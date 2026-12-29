import { expect, test } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

test.use({ viewport: { width: 390, height: 844 } });

test("mobile terminal toggles cockpit drawer with Escape and avoids horizontal overflow", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  const api = await installMockApi(page);
  await page.goto("/");
  await expect(page.locator("canvas").first()).toBeVisible();

  const initialOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(initialOverflow).toBeLessThanOrEqual(2);

  const mobileNav = page.locator('[data-shell-chrome="mobile-nav"]');
  await expect(mobileNav).toBeVisible();
  await expect(mobileNav.locator("a").first()).toBeVisible();

  const cockpitTrigger = page.getByRole("button", {
    name: /Mở Thanh Ngữ Cảnh & Khiên Quỹ|Open Trading Cockpit/i,
  });
  await expect(cockpitTrigger).toBeVisible();
  await cockpitTrigger.click();

  const drawer = page.getByRole("dialog", {
    name: /Thanh Ngữ Cảnh Giao Dịch|Trading Cockpit/i,
  });
  await expect(drawer).toBeVisible();
  const openOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(openOverflow).toBeLessThanOrEqual(2);

  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();

  const closedOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(closedOverflow).toBeLessThanOrEqual(2);

  expect(api.unmocked).toEqual([]);
  expect(errors).toEqual([]);
  api.close();
});

test.describe("Terminal on touch screens", () => {
  test.use({ hasTouch: true });

  test("chart tools stay on one row and the timeframe menu stays in view", async ({ page }) => {
    await installMockApi(page);
    await page.addInitScript(() => {
      localStorage.setItem("charterm:settings", JSON.stringify({ textScale: "large" }));
    });
    await page.goto("/");
    await expect(page.locator("canvas").first()).toBeVisible();
    const identity = page.locator('[data-slot="chart-island-identity"]');
    const tools = page.getByRole("button", { name: /^(Chart tools|Công cụ biểu đồ)$/i });
    const more = page.getByRole("button", { name: "Timeframe menu" });
    for (const width of [320, 375, 390, 430]) {
      await page.setViewportSize({ width, height: 720 });
      // The mobile shell exposes the current hub in bottom navigation.
      const title = page.locator('[data-shell-chrome="mobile-nav"]').getByText("Terminal", { exact: true });
      await expect(title).toBeVisible();
      expect(await title.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      await expect(more).toBeInViewport({ ratio: 1 });
      await expect.poll(async () => {
        const left = await identity.boundingBox();
        const right = await tools.boundingBox();
        return left && right && right.y < left.y + left.height && right.x >= left.x + left.width;
      }).toBe(true);
    }
  });

  test("account figures and signal actions fit a 320px phone", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await installMockApi(page);
    await page.goto("/");
    await page.getByRole("button", { name: /Mở Thanh Ngữ Cảnh|Open Trading Cockpit/i }).click();
    const equity = page.locator('[data-slot="account-equity"]:visible');
    const pnl = page.locator('[data-slot="account-floating-pnl"]:visible');
    await expect(equity).toBeInViewport();
    await expect(pnl).toBeInViewport();
    const amount = await equity.boundingBox();
    const change = await pnl.boundingBox();
    expect(amount!.y + amount!.height).toBeLessThanOrEqual(change!.y);
    await page.keyboard.press("Escape");
    await expect(equity).toBeHidden();

    await page.getByRole("tab", { name: /Signals|Tín hiệu/i }).click();
    const row = page.locator('[data-slot="signal-row"]').first();
    await expect(row.getByText("9/9")).toBeInViewport({ ratio: 1 });
    await expect(row.getByText(/Mô phỏng|Simulated/i)).toBeInViewport();
    await expect(page.getByRole("region", { name: /Bảng theo dõi tín hiệu|Signal monitor table/i }))
      .toBeVisible();
    expect(await row.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);

    await page.getByRole("button", { name: /Tìm tín hiệu|Search signals/i }).click();
    const search = page.getByRole("textbox", { name: /Tìm tín hiệu|Search signals/i });
    await search.fill("EURUSD");
    await expect(row).toBeHidden();
    await search.fill("XAUUSD");
    await expect(row).toBeVisible();
    await page.getByRole("button", { name: /Đóng tìm kiếm|Close search/i }).click();
    await row.locator('[data-slot="signal-open-detail"]').click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });
});
